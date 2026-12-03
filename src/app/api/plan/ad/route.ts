import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { briefFor, jobAd, roleGames } from "@/lib/plan/logic";
import { siteText } from "@/lib/plan/prefill";
import { allow, verifyLead } from "@/lib/plan/guard";
import type { Company, Role } from "@/lib/plan/model";

/**
 * Writes the role's job ad (Andre 2026-12-03): the template ad was too sparse
 * to sell anything. Claude writes a proper advert from everything they've told
 * us, plus a short studio bio drafted from their own website. It can also
 * revise the ad to fix one gap the grader found, using what they type.
 * Never invents facts: anything not given is left out, not made up.
 */
const Out = z.object({
  bio: z.string().describe("3 or 4 sentences selling the studio, only from facts in the website text or profile. Empty if there's nothing to go on."),
  ad: z.string().describe("The full job ad, in the format described"),
});

const RULES = `You write job ads for mobile game studios and app companies, for MakersForge, a specialist recruiter. An ad is an advert: it has to sell the studio and the role to the best people, who are not looking, and make it easy for the right ones to say yes.

Format (plain text, headings in **double asterisks** on their own line, bullets with "- "):
Line 1: the job title, with the level.
Line 2: where: the working pattern and place, specific (e.g. "Hybrid, Leamington Spa. Open to people based anywhere in the UK." or "Remote, within UK and EU time zones."). Add "Visa sponsorship available." if they sponsor.
Line 3: the salary range, if they show salary.
Line 4: contract and hours (e.g. "Permanent, full-time").
Then an opening paragraph of 2 or 3 sentences that sells: who they are, what they've done, and why this role matters right now. Make it specific to this studio and this game, never generic.
**Why we're hiring**: the outcome this hire exists for, and what success looks like in the first 6 to 12 months.
**Where we are now**: the studio's stage, scale and the game(s) this role works on, with each game's stage (live, soft launch, in development). A game with no real name, or one in development or soft launch that they haven't named, is "an unannounced [genre] game": say so plainly.
**What you'll do**: 4 or 5 bullets, concrete, drawn from the outcome and the core skill.
**The team**: who they report to, team size, who they'll work with.
**What you'll need**: the must-haves, 5 or 6 at most, from their offer criteria and the brief.
**Nice to have**: 1 or 2.
**What you get**: salary (if shown) and their benefits.
**How we hire**: each stage, its length and what it covers, the decision within the given number of days of the FIRST INTERVIEW (never "of applying"), and that you reply to everyone.
**How to apply**: one or two sentences, specific to the role (e.g. "Send your CV and a few lines on a game you've scaled from soft launch.").

Rules:
- 400 to 650 words. Warm, confident, plain UK English. Second person ("you'll").
- Never invent facts: no player numbers, awards, funding, office perks or people's names that aren't in the inputs. If something useful is missing, leave it out rather than making it up.
- Full stops and commas only: no semicolons, no dashes of any kind as punctuation, no exclamation marks, no emojis.
- No buzzwords (rockstar, ninja, fast-paced, family, passionate about).`;

export async function POST(req: Request) {
  const lead = verifyLead(req.headers.get("x-mf-lead"));
  if (!lead) return Response.json({ error: "Start from makersforge.gg/plan to use the planner." }, { status: 401 });
  if (!allow(`ad:${lead}`, 15, 10 * 60_000, 80)) return Response.json({ error: "That's a lot of rewrites in a short time. Give it a few minutes." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { company?: Company; role?: Role; fix?: { label: string; fix: string; answer: string }; current?: string } | null;
  const c = body?.company;
  const r = body?.role;
  if (!c || !r) return Response.json({ error: "Missing state" }, { status: 400 });
  const b = briefFor(r, c);
  if (b.kind !== "hire") return Response.json({ error: "The brief isn't complete yet." }, { status: 400 });
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ ad: jobAd(r, c), bio: c.bio || "" });

  const site = !c.bio && c.domain ? await siteText(c.domain) : "";
  const games = roleGames(r, c).map((g) => ({ name: g.name || "(no name given)", genre: g.genre, makesMoneyFrom: g.model, stage: g.stage || "unknown" }));
  const facts = {
    studio: {
      name: c.name, about: c.about, bio: c.bio || undefined, hq: c.hq, workingPattern: c.remote, hiresIn: c.locations, sponsorsVisas: c.visa,
      size: c.size, stage: c.stage, allGames: (c.titles || []).map((g) => `${g.name || "unnamed"} (${g.genre}, ${g.stage || "stage unknown"})`),
      whoRunsHiring: c.taSetup, interviewers: c.interviewers, showsSalary: c.showSalary !== false, benefits: c.benefits, currency: c.currency,
    },
    role: {
      title: b.title, level: b.level, type: b.type, hours: b.hours, length: b.length, focus: b.focus, outcome: b.outcome, mustHaves: b.musts,
      whatNeedsDoing: r.task, offerCriteria: r.criteria, gamesThisRoleWorksOn: games,
      salary: r.salaryMax ? { min: r.salaryMin, max: r.salaryMax } : null,
      interviewStages: r.stages.map((s) => ({ name: s.name, minutes: s.minutes, who: s.who, covers: s.tests })), decisionWithinDays: r.daysTarget,
      reportsTo: c.runner === "founder" ? "a founder" : "the hiring manager",
    },
  };
  const ask = body.fix && body.current
    ? `Here is the current ad:\n\n${body.current}\n\nA reviewer flagged this gap: "${body.fix.label}". Advice: ${body.fix.fix}\nThe studio's answer: "${body.fix.answer || "(none, use your judgement from the facts)"}"\n\nRewrite the ad to close that gap using their answer. Change nothing else unless it must change to stay consistent. Return the bio unchanged: ${JSON.stringify(c.bio || "")}`
    : `Facts:\n${JSON.stringify(facts)}\n${site ? `\nTheir website (for the bio and the opening paragraph only, use facts from it, never invent):\n${site}` : ""}\n\nWrite the studio bio${c.bio ? " (return the existing one unchanged)" : ""} and the job ad.`;

  try {
    const client = new Anthropic();
    const res = await client.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      output_config: { effort: "medium", format: zodOutputFormat(Out) },
      system: [{ type: "text", text: RULES, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: ask }],
    });
    const out = res.parsed_output;
    if (res.stop_reason === "refusal" || !out) throw new Error("no output");
    // House style, whatever the model does: no long dashes as punctuation (bullets keep their "- ").
    const tidy = (t: string) => t.replace(/ [—–] /g, ", ").replace(/[—–]/g, " to ");
    return Response.json({ ad: tidy(out.ad).trim(), bio: tidy(c.bio || out.bio).trim() });
  } catch (err) {
    console.error("plan-ad", err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err);
    return Response.json({ error: "Couldn't write the ad just now. Try again in a moment." }, { status: 502 });
  }
}
