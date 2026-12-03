/**
 * What's filled and what's missing, worked out from the data (never from what
 * the chat says). Drives the sidebar ticks, the inspector and the progress bar,
 * and tells Claude what to ask next. Nothing counts until they've said it or
 * confirmed a suggestion: there are no silent defaults.
 */
import { briefFor, SECTIONS, type SectionId } from "./logic";
import type { Company, Role } from "./model";

/* The studio profile in five groups (Andre 2026-12-03): each is ONE question the
   user can answer in a single free-text reply. Only what the plan actually uses. */
export type CompanyGroup = { key: string; label: string; ask: string; ok: (c: Company) => boolean; show: (c: Company) => string };
const WORK = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site", "": "" } as const;
export const COMPANY_FIELDS: CompanyGroup[] = [
  {
    key: "studio",
    label: "Studio",
    ask: "their website, which pre-fills the name (or just the studio name)",
    ok: (c) => !!c.name,
    show: (c) => [c.name, c.about].filter(Boolean).join(" · "),
  },
  {
    key: "location",
    label: "Where and how you work",
    ask: "where they're based, whether people work on-site, hybrid or remote, which countries or time zones they hire in, and whether they sponsor visas (ask all of this as one question)",
    ok: (c) => !!c.hq && !!c.remote && !!c.locations && c.visa !== null,
    show: (c) => [c.hq, WORK[c.remote], c.locations && `hires in ${c.locations}`, c.visa === null ? "" : c.visa ? "sponsors visas" : "no visa sponsorship"].filter(Boolean).join(" · "),
  },
  {
    key: "product",
    label: "Your games",
    ask: "their first game: its name, genre, how it makes money and whether it's live, in soft launch or in development, as one short question (dropdowns appear for it). Say it's just one for now; they can add their other games later",
    ok: (c) => (c.titles || []).some((g) => !!g.genre && !!g.model),
    show: (c) =>
      (c.titles || [])
        .map((g) => [g.name || "Unnamed game", g.genre, g.stage].filter(Boolean).join(", "))
        .join(" · "),
  },
  {
    key: "size",
    label: "Size and stage",
    ask: "roughly how many people they are and their funding stage, as one question",
    ok: (c) => !!c.size && !!c.stage,
    show: (c) => [c.size && `${c.size} people`, c.stage].filter(Boolean).join(" · "),
  },
  {
    key: "hiring",
    label: "Who hires",
    ask: "who runs hiring (a recruiter, HR or TA team, a COO, a founder, the hiring manager) and who usually interviews; then whether they show salary in job ads and what their main benefits are",
    ok: (c) => !!c.taSetup && !!c.interviewers && c.showSalary !== null && !!c.benefits,
    show: (c) =>
      [c.taSetup, c.interviewers && `Interviews: ${c.interviewers}`, c.showSalary === null ? "" : c.showSalary ? "Salary shown in ads" : "Salary not shown", c.benefits].filter(Boolean).join(" · "),
  },
];
export const companyMissing = (c: Company) => COMPANY_FIELDS.filter((f) => !f.ok(c));
export const companyPct = (c: Company) => Math.round(((COMPANY_FIELDS.length - companyMissing(c).length) / COMPANY_FIELDS.length) * 100);

/** Per section: done, and what's still needed (in plain words, for Claude), in the order to ask. */
export function sectionStatus(r: Role, c: Company): Record<SectionId, { done: boolean; missing: string[] }> {
  const b = briefFor(r, c);
  const miss = (pairs: [boolean, string][]) => pairs.filter(([ok]) => !ok).map(([, m]) => m);
  const st = {
    trigger: miss([
      [!!r.task, "what needs doing (the work, not the job title)"],
      [!!r.revenue, "whether it's revenue critical"],
      [r.revenue === "no" || !!r.now, "whether it's needed right now or later"],
    ]),
    brief: miss([
      // Only asked when the studio has more than one game (with one, it's linked automatically).
      [(c.titles || []).length <= 1 || (r.gameIds || []).length > 0, "which of their games this role will work on (tappable game chips appear for it; they can pick more than one)"],
      [!!r.problem, "the problem behind it (infer it from the work if you can, and confirm)"],
      [!!r.outcome, "what success looks like (the outcome, ideally measurable, with a timeframe)"],
      [r.skills.length > 0, "the core expertise it takes (propose ONE core skill from what they've said and confirm; add more only if they raise them)"],
      [r.skills.length > 0 && r.skills.every((s) => !!r.have[s]), "for each skill: does someone in the team have it, and the time"],
      [r.hours > 0, "how many hours a week the work needs"],
      [!!r.length, "how long the work lasts (ongoing, or a fixed period)"],
    ]),
    capacity: miss([
      [r.stages.length > 0 || ((r.stageWish || []).length > 0 && !!r.criteria), "DESIGN THE INTERVIEW PROCESS together. Open with \"Let's design your interview process.\" Give one or two sentences of advice for THIS role (for example, for a senior hire: experienced people often don't need a take-home task, so it's optional, and a case discussion can test the same thing). Then ask them to pick the stages they think are worth having from the list on screen, and to say what someone must show before they'd be comfortable making an offer. Say you'll then tighten it so it stays quick without losing anything that matters (asking: design)"],
      [r.stages.length > 0, "PROPOSE a tighter process built from the stages they picked and their offer criteria, following the interview design rules: list each stage with its length, who runs it and which criteria it tests, say in one line what you merged or moved and why, then ask them to confirm or change it. Record the stages only once they confirm"],
      [r.stages.length > 0 && r.stages.every((s) => !!s.who), "who runs each stage"],
      [r.stages.length > 0 && r.stages.every((s) => s.hoursFree > 0), "how many hours a week each interviewer can really give to interviews (interview time only, not reading CVs)"],
      [r.screenHours > 0, "how many hours a week someone can give to reading applications and CVs (screening, which is separate from interviewing)"],
    ]),
    interviews: miss([[r.daysTarget > 0, "how many days from first interview to offer they'll commit to (10 to 20 is the target; never more than a month)"]]),
    route: miss([
      [!!r.needBy, "the date they need an accepted offer by"],
      [!!r.stakes, "how important the hire is (mission critical, important but can wait, or nice to have)"],
      [!!r.history, "whether they've hired this role before, and how it went"],
    ]),
    salary: miss([[r.salaryMax > 0, "their salary range (the market range is on screen to react to)"]]),
    ad: miss([[b.kind === "hire", "the brief must be complete first"]]),
  } as Record<SectionId, string[]>;
  const out = {} as Record<SectionId, { done: boolean; missing: string[] }>;
  for (const s of SECTIONS) out[s.id] = { done: st[s.id].length === 0, missing: st[s.id] };
  const noHire = r.revenue === "no" || r.now === "no" || (out.brief.done && b.kind === "none");
  if (noHire) for (const s of SECTIONS.slice(out.brief.done ? 2 : 1)) out[s.id] = { done: false, missing: ["no hire needed yet"] };
  out.ad.done = out.ad.done && SECTIONS.slice(0, 6).every((s) => out[s.id].done);
  return out;
}
export const rolePct = (r: Role, c: Company) => {
  const st = sectionStatus(r, c);
  return Math.round((SECTIONS.filter((s) => st[s.id].done).length / SECTIONS.length) * 100);
};
/** The section being worked on: the first one not yet done, strictly in order. */
export const currentSection = (r: Role, c: Company) => {
  const st = sectionStatus(r, c);
  return SECTIONS.find((s) => !st[s.id].done)?.id ?? null;
};

/** The quick dropdowns, by id. Claude names the one its question is for, and
    it only shows when that matches what's actually missing (Andre 2026-12-03:
    a dropdown must never answer a different question from the one asked). */
export const PICKER_IDS = {
  location: "where they're based, how they work, where they hire, visas",
  game: "one game: name, genre, how it makes money, stage",
  size: "team size and funding stage",
  trigger: "is it revenue critical, and is it needed now",
  games: "which of their games the role works on",
  problem: "the problem behind the hire",
  skill: "the core skill",
  have: "whether someone in the team already has that skill",
  design: "which interview stages they think are worth having, and what someone must show to get an offer",
  amount: "hours a week and how long the work lasts",
  days: "days from first interview to offer",
  route: "offer date, how important it is, whether they've hired it before",
  salary: "their salary range: the survey range, our candidates' range, or their own",
} as const;
export type PickerId = keyof typeof PICKER_IDS;
