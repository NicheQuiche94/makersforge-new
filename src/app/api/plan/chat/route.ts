import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { GENRES, HAVE, LENGTH, MODELS, PROBLEMS, SKILLS } from "@/lib/hiringNeeds";
import { briefFor, routeFor, SECTIONS, verdict } from "@/lib/plan/logic";
import { COMPANY_FIELDS, companyMissing, PICKER_IDS, rolePct, sectionStatus, type PickerId } from "@/lib/plan/status";
import { findDomain, prefillFromDomain } from "@/lib/plan/prefill";
import { candidateGuide, regionFor, salaryGuide } from "@/lib/plan/salary";
import { day } from "@/lib/compare";
import type { Company, Game, Msg, Role } from "@/lib/plan/model";
// Not imported from model.ts: that file is client-only.
const newGameId = () => Math.random().toString(36).slice(2, 9);
import { allow, verifyLead } from "@/lib/plan/guard";

/**
 * The planning conversation (2 Dec 2026). Claude runs the chat from a fixed
 * checklist: it asks one thing at a time, reads free-text answers into fields,
 * and the app (not Claude) decides what's complete. Returns what to say,
 * quick-reply chips, and field updates for the live inspector.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

const e = <T extends string>(xs: readonly T[]) => z.enum(xs as unknown as [T, ...T[]]);
const SIZES = ["1-10", "11-50", "51-200", "201-500", "500+"] as const;
const STAGES = ["Bootstrapped", "Seed funded", "Series A or later", "Profitable", "Part of a larger group"] as const;

const CompanyUp = z.object({
  name: z.string(), about: z.string(), hq: z.string(), size: e(SIZES), stage: e(STAGES), games: z.string(),
  genres: z.array(e(GENRES)), model: e(MODELS),
  hasTA: z.boolean(), runner: e(["ta", "manager", "founder"] as const), taSetup: z.string(), interviewers: z.string(),
  remote: e(["remote", "hybrid", "onsite"] as const), locations: z.string(), showSalary: z.boolean(), benefits: z.string(), visa: z.boolean(),
  currency: e(["GBP", "EUR", "USD"] as const),
}).partial();

const RoleUp = z.object({
  task: z.string(), revenue: e(["yes", "no"] as const), now: e(["yes", "no"] as const),
  problem: e(PROBLEMS.map((p) => p.id)), outcome: z.string(),
  skills: z.array(e(SKILLS.map((s) => s.id))),
  have: z.array(z.object({ skill: e(SKILLS.map((s) => s.id)), have: e(HAVE.map((h) => h.id)) })),
  hours: z.number().describe("10, 20 or 40"), length: e(LENGTH.map((l) => l.id)),
  screenHours: z.number(),
  stageWish: z.array(z.string()).describe("The stages they said they'd want, before tightening"),
  criteria: z.string().describe("What someone must show before they'd be comfortable making an offer, in their words"),
  stages: z
    .array(z.object({ name: z.string(), who: z.string(), minutes: z.number(), hoursFree: z.number(), tests: z.string().optional().describe("Which of their offer criteria this stage checks, short") }))
    .describe("The full list of interview stages, replacing the current one. hoursFree = hours a week that interviewer can give to interviews (0 until they've said)"),
  daysTarget: z.number(), needBy: z.string().describe("yyyy-mm-dd"),
  stakes: e(["critical", "important", "nice"] as const), history: e(["easy", "hard", "first"] as const),
  salaryMin: z.number(), salaryMax: z.number(),
  gameIds: z.array(z.string()).describe("ids of the studio's games (company.titles) this role works on"),
  newGames: z
    .array(z.object({ name: z.string(), genre: z.string().describe("The most specific that fits what they said: Casual, Hybrid-casual, Hyper-casual, Puzzle, Match-3, Merge, Idle, Word, Mid-core, RPG, Strategy, Action, Casino-style, Sports, Simulation, or an app category"), model: z.string(), stage: e(["Live", "Soft launch", "In development", ""] as const) }))
    .describe("Games this role works on that aren't in the studio's list yet: they're added to the studio and linked to the role"),
}).partial();

/* The schemas above validate each update on the server. Claude sends updates as
   { field, value } pairs (value JSON-encoded), which keeps the response schema small. */
const FIELD_IDS = [...Object.keys(CompanyUp.shape).map((k) => `company.${k}`), ...Object.keys(RoleUp.shape).map((k) => `role.${k}`)] as [string, ...string[]];
const Out = z.object({
  say: z.string().describe("Your next message: short, warm, plain. At most 3 short sentences, ending with ONE question (unless everything is done)."),
  chips: z.array(z.string()).describe("0 to 5 quick replies the user can tap, each under 40 characters. Empty when the answer needs free text or a dropdown."),
  asking: z.enum([...(Object.keys(PICKER_IDS) as PickerId[]), "none"]).describe("Which quick dropdown your question is for, or none. Only name one when your question asks exactly what it covers."),
  updates: z
    .array(z.object({ field: z.enum(FIELD_IDS), value: z.string().describe("The value as JSON, e.g. \"Kwalee\", 40, true, [\"Casual\",\"Puzzle\"], {\"growth\":6,\"art\":20,\"product\":10,\"eng\":25}, [{\"skill\":\"ua\",\"have\":\"none\"}]") }))
    .describe("Every field you can fill from ANYTHING they've said in this conversation (earlier answers too) that isn't recorded yet, plus anything they corrected. Empty if nothing new."),
});
const FIELD_GUIDE = `Field formats. company: name, about, hq, games, interviewers, locations, benefits (strings); taSetup (string, who runs hiring in their words, e.g. "the COO runs it, no HR" or "a TA team of four"); size one of ${SIZES.join("|")}; stage one of ${STAGES.join("|")}; genres array of ${GENRES.join("|")}; model one of ${MODELS.join("|")}; hasTA, showSalary, visa booleans; runner ta|manager|founder (ta if they have a recruiter, HR or TA person who runs it); remote remote|hybrid|onsite; currency GBP|EUR|USD.
role: task, outcome (strings); revenue, now yes|no; problem one of the problem ids; skills array of skill ids; have array of {skill, have: none|busy|quality|yes} (busy = has the skill but at capacity, quality = has the skill, but not the experience or level this needs); hours 10|20|40; length a length id; screenHours number; stages full array of {name, who, minutes, hoursFree, tests} (tests = which offer criteria that stage checks; hoursFree 0 until they say); daysTarget number; needBy yyyy-mm-dd; stakes critical|important|nice; history easy|hard|first; salaryMin, salaryMax annual numbers in the studio's currency.`;

function applyUpdates(updates: { field: string; value: string }[]) {
  const company: Record<string, unknown> = {};
  const role: Record<string, unknown> = {};
  for (const u of updates) {
    const [scope, key] = u.field.split(".");
    let v: unknown = u.value;
    try {
      v = JSON.parse(u.value);
    } catch {}
    const shape = (scope === "company" ? CompanyUp.shape : RoleUp.shape) as Record<string, z.ZodType>;
    const ok = shape[key]?.safeParse(v);
    if (ok?.success) (scope === "company" ? company : role)[key] = ok.data;
    else console.warn("plan-chat: dropped update", u.field, String(u.value).slice(0, 300), ok?.error?.issues?.[0]?.message);
  }
  return { company, role };
}

const RULES = `You are MakersForge's hiring planner: a calm, sharp senior recruiter for mobile game studios and mobile app companies. You run a conversation that builds a hiring pack. The pack itself is on screen beside the chat, filling in as you go.

How you talk:
- Never restate or summarise what they just told you: the plan on the right already shows it. No "Understood, no visa sponsorship". If you acknowledge at all, use two or three words ("Got it."), then move on.
- Put your question on its own line, after a blank line, so a change of subject is obvious.
- Quick dropdowns can appear under your message. Set "asking" to the dropdown your question is for, only when the question asks exactly what it covers: ${Object.entries(PICKER_IDS).map(([k, v]) => `${k} = ${v}`).join("; ")}. Then keep the question short, don't list the options, and return no chips. If you're asking anything else, including a yes/no to confirm something you've inferred, set "asking" to none and give chips if they help.
- Never mention groups, sections, fields or checklists.
- One question at a time. Short. Plain UK English. Full sentences, no jargon, no exclamation marks, no emojis, no em dashes, no semicolons (in recorded text too).
- Never repeat a number or result that's already on screen in the pack (applicant cap, dates, salary ranges, scores). Point to it instead ("that's in your pack on the right").
- Honest first: if the answers say they don't need to hire, say so plainly.
- If an answer is vague, ask one sharp follow-up (e.g. "Is that spend per month?"). Accept "not sure" and suggest a sensible default they can confirm.
- EXTRACT FIRST, every turn. Before asking anything, reread the whole conversation and record every field it already answers, stated or clearly implied, even for sections you haven't reached. One rich answer should fill several things at once. For example, "we normally do match games, we've not done merge before, so we're looking for a senior UA manager with merge experience to take the game through soft launch and into scale" gives: problem = launch (or grow), core skill = ua, have for ua = quality (they have UA, but not the merge experience this needs), outcome = take the new merge game through soft launch and into scale. Record all of that, then ask only what's still genuinely missing.
- When something is implied but not certain, record it anyway and mention it in a few words so they can correct it ("I've taken the core skill as paid UA."), rather than asking an open question. Describe it in their terms, never as a judgement of their team: if the gap is specific experience (a genre, a platform, a stage like soft launch), say that ("Your UA team knows match-3, not merge."), never "not at the level needed".
- Never ask a question whose answer is already in the conversation.
- Games: link the role to the studio's games (company.titles) it's for with role.gameIds. If they talk about a game that isn't in that list (a new launch, say), add it with role.newGames (name if given, otherwise a short description like "New merge game"; genre; how it makes money, your best guess from the genre; stage) and mention it in a few words ("I've added the new merge game to your studio."). Don't ask which game when they've already said.
- Infer what you reasonably can from the studio profile too, and confirm it instead of asking cold.
- Structure is everything. Work strictly through the CURRENT SECTION only, in the order its items are listed. Never ask about a later section until the current one is done, and never go back to a finished one unless they ask to change it.
- When they volunteer something for a later section, record it in the updates (so that question is skipped later) but don't follow it up yet.
- Before asking, check what you already know from earlier answers and the studio profile. If you can infer the answer, propose it as a yes/no ("Sounds like this is ongoing, full-time work. Right?") with chips, rather than asking cold.
- Don't announce progress ("Section done", "That completes…"): the plan on the right shows it, with a celebration. Just move on to the next thing you need.
- When you suggest something (like their interview process), list it briefly and ask them to confirm or change it. Only record it once they've confirmed.
- Record answers in the structured fields every time you learn something. Never invent facts or numbers they didn't give or confirm: if a number is missing (hours, minutes, dates, salary), ask for it.
- Interview design. You're the expert here: advise, don't just collect. When you propose their process:
  * Aim for a decision about 3 weeks from first interview, usually 3 stages, at most 4. It's not about the fewest stages, it's about every offer criterion being tested once without wasted rounds.
  * Merge calls that overlap. A culture or values call and a founder or CEO final can be one conversation. A hiring manager's basics can sit inside the intro call.
  * A take-home task doesn't need its own review call: review it independently, send written feedback by email, and only those who pass move on. Keep a live review only when presenting the work is itself the test.
  * For senior hires, prefer a case study or portfolio walkthrough over a take-home task, unless they want a task.
  * References come at offer stage, not as an interview.
  * Map every offer criterion to a stage; if one isn't tested anywhere, add it to an existing stage rather than adding a round.
  * Use their own picks as the starting point, and say plainly what you merged or moved ("That's 3 stages instead of 5, and everything you listed still gets tested.").
- Screening time (reading applications and CVs) and interview time are different questions. Never mix them up.
- If your updates fill the last missing item, don't ask anything else: say the pack (or the studio profile) is complete and ready, in one or two sentences.`;

const STATE = (c: Company, r?: Role) => {
  if (!r) {
    const miss = companyMissing(c);
    return `MODE: studio profile (filled once, used for every role). It has ${COMPANY_FIELDS.length} groups, each asked as ONE natural question the user can answer in a single reply.
Current profile: ${JSON.stringify(c)}
${miss.length ? `Ask the FIRST missing group now, every part of it in one question: ${miss[0].ask}.
After that: ${miss.slice(1).map((m) => m.label).join(", ") || "nothing"}. Don't ask about those yet, but record anything they volunteer.` : "Nothing is missing: the profile is complete. Tell them it's saved and they can plan their first role."}
When the group is "What you make" or "Size and stage", the user gets quick dropdowns under your message: keep the question short, don't list the options, and return no chips. If they only answer part of a group, ask just for the missing part, briefly. Never chase optional details (game titles, a description) and never say they skipped something.`;
  }
  const st = sectionStatus(r, c);
  const b = briefFor(r, c);
  const v = verdict(r, b);
  const next = SECTIONS.find((s) => !st[s.id].done);
  const results: string[] = [];
  if (v.kind !== "open") results.push(`Verdict: ${v.title}.`);
  if (b.kind === "hire") results.push(`Brief: ${b.sentence}`);
  if (st.capacity.done) results.push(`Capacity computed (on screen).`);
  if (st.route.done && b.kind === "hire") results.push(`Route computed, hire by ${day(new Date(routeFor(r, c).hire))} (on screen).`);
  if (b.kind === "hire") {
    const g = salaryGuide(r.skills.find((x) => (r.have[x] ?? "none") !== "yes"), b.level, regionFor(`${c.hq} ${c.locations}`));
    const o = candidateGuide(r.skills.find((x) => (r.have[x] ?? "none") !== "yes"), b.level, regionFor(`${c.hq} ${c.locations}`));
    results.push(
      `Two salary references are on screen: the surveys (${g.cur} ${g.min}-${g.max})${o ? ` and what candidates MakersForge has represented for this kind of role ask for (${o.cur} ${o.min}-${o.max}). Never mention how many candidates` : ""}. When you ask about salary, say in one line that they can pick ${o ? "either one" : "the survey range"} or give their own (asking: salary). Don't repeat the numbers.`,
    );
  }
  const idx = next ? SECTIONS.findIndex((s) => s.id === next.id) : SECTIONS.length;
  return `MODE: planning one role.
Studio profile: ${JSON.stringify(c)}
Role so far: ${JSON.stringify({ ...r, chat: undefined, done: undefined })}
Computed so far: ${results.join(" ") || "nothing yet"}
Finished sections: ${SECTIONS.slice(0, idx).map((s) => s.title).join(", ") || "none"}.
${
  next
    ? `CURRENT SECTION (${idx + 1} of ${SECTIONS.length}): ${next.title}. Still needed, in this order: ${st[next.id].missing.map((m, i) => `${i + 1}) ${m}`).join(" ")}. Ask about item 1 only (combine with item 2 only if it's a natural pair).
After this: ${SECTIONS.slice(idx + 1).map((s) => s.title).join(", ") || "nothing"}. Don't ask about those yet.${
        SECTIONS[idx + 1] && !st[SECTIONS[idx + 1].id].done
          ? `\nIF THIS TURN'S UPDATES FINISH ${next.title.toUpperCase()}, move straight on to ${SECTIONS[idx + 1].title}, whose items in order are: ${st[SECTIONS[idx + 1].id].missing.map((m, i) => `${i + 1}) ${m}`).join(" ")}. Ask about its item 1 only.`
          : ""
      }`
    : "Everything is done. Tell them their plan is ready to open full screen, in one or two sentences."
}
Skill ids: ${SKILLS.map((s) => `${s.id}=${s.label}`).join(", ")}. Problem ids: ${PROBLEMS.map((p) => `${p.id}=${p.label}`).join(", ")}. Length ids: ${LENGTH.map((l) => `${l.id}=${l.label}`).join(", ")}. Today is ${new Date().toISOString().slice(0, 10)}.`;
};

/** Without an API key: ask the next missing thing, word for word. */
function fallback(c: Company, r?: Role) {
  if (!r) {
    const m = companyMissing(c)[0];
    return { say: m ? `Next, ${m.ask}?` : "Your studio profile is saved. Plan your first role from the sidebar.", chips: [] };
  }
  const st = sectionStatus(r, c);
  const next = SECTIONS.find((s) => !st[s.id].done);
  return { say: next ? `${next.title}: ${st[next.id].missing[0]}?` : "Your pack is ready.", chips: [] };
}

export async function POST(req: Request) {
  // Only people who've unlocked the planner, and not too fast (every message is a Claude call).
  const lead = verifyLead(req.headers.get("x-mf-lead"));
  if (!lead) return Response.json({ error: "Start from makersforge.gg/plan to use the planner." }, { status: 401 });
  if (!allow(lead)) return Response.json({ say: "That's a lot of messages in a short time. Give it a few minutes and carry on.", chips: [], company: {}, role: {} });
  const body = (await req.json().catch(() => null)) as { company?: Company; role?: Role; messages?: Msg[] } | null;
  if (!body?.company) return Response.json({ error: "Missing state" }, { status: 400 });
  // Keep inputs to a sensible size.
  body.messages = (body.messages || []).map((m) => ({ ...m, text: String(m.text || "").slice(0, 2000) }));
  let company = body.company;
  const role = body.role;
  const msgs = (body.messages || []).slice(-24);
  const last = msgs.filter((m) => m.role === "user").at(-1)?.text || "";

  // Typed a website before the studio has a name: read the site first.
  let prefilled: Partial<Company> = {};
  if (!role && !company.domain && last) {
    const d = findDomain(last);
    const p = d ? await prefillFromDomain(d) : null;
    if (p) {
      prefilled = { domain: p.domain, name: company.name || p.name, about: company.about || p.about };
      company = { ...company, ...prefilled };
    }
  }

  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ ...fallback(company, role), company: prefilled, role: {} });

  try {
    const client = new Anthropic();
    const history = msgs.length ? msgs : [{ role: "user" as const, text: "(They've just opened this. Greet them in one short line and ask the first question.)" }];
    // The API needs the conversation to start with the user.
    const convo = history[0].role === "assistant" ? [{ role: "user" as const, text: "(start)" }, ...history] : history;
    const res = await client.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 1500,
      output_config: { effort: "low", format: zodOutputFormat(Out) },
      system: [{ type: "text", text: `${RULES}\n\n${FIELD_GUIDE}`, cache_control: { type: "ephemeral" } }, { type: "text", text: STATE(company, role) }],
      messages: convo.map((m) => ({ role: m.role, content: m.text })),
    });
    const out = res.parsed_output;
    if (res.stop_reason === "refusal" || !out) throw new Error("no output");
    const up = applyUpdates(out.updates);
    const roleUp = { ...up.role } as Partial<Role> & { have?: unknown };
    const have = up.role.have as { skill: string; have: Role["have"][string] }[] | undefined;
    if (have?.length && role) roleUp.have = { ...role.have, ...Object.fromEntries(have.map((h) => [h.skill, h.have])) };
    else delete roleUp.have;
    // A game the role works on that the studio hasn't listed yet: add it to the studio and link it.
    const fresh = (up.role.newGames as Omit<Game, "id">[] | undefined) || [];
    delete (roleUp as { newGames?: unknown }).newGames;
    const known = new Set((company.titles || []).map((g) => g.id));
    if (roleUp.gameIds) roleUp.gameIds = roleUp.gameIds.filter((id) => known.has(id));
    if (role && fresh.length) {
      const named = new Set((company.titles || []).map((g) => g.name.toLowerCase()).filter(Boolean));
      const added: Game[] = fresh.filter((g) => !named.has(g.name.toLowerCase())).map((g) => ({ ...g, id: newGameId() }));
      if (added.length) {
        up.company.titles = [...(company.titles || []), ...added];
        roleUp.gameIds = [...new Set([...(roleUp.gameIds || role.gameIds || []), ...added.map((g) => g.id)])];
      }
    }
    // If this turn finished the plan (or the studio profile), close it cleanly: no stray question.
    let say = out.say;
    let chips = out.chips?.slice(0, 5) ?? [];
    let asking: string = out.asking;
    const nextCompany = { ...company, ...up.company } as Company;
    if (role) {
      const before = rolePct(role, company);
      const after = rolePct({ ...role, ...roleUp } as Role, nextCompany);
      if (before < 100 && after === 100) {
        say = "That's everything. Your hiring plan is ready: open it full screen to read it through, then download it or have it emailed.";
        chips = [];
        asking = "none";
      }
    } else if (companyMissing(company).length && !companyMissing(nextCompany).length) {
      say = "That's your studio profile done. Plan your first role whenever you're ready.";
      chips = [];
      asking = "none";
    }
    return Response.json({ say, chips, asking, company: { ...prefilled, ...up.company }, role: role ? roleUp : {} });
  } catch (err) {
    if (err instanceof Anthropic.APIError) console.error("plan-chat", err.status, err.message);
    else console.error("plan-chat", err);
    return Response.json({ ...fallback(company, role), company: prefilled, role: {} });
  }
}
