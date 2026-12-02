/**
 * What's filled and what's missing, worked out from the data (never from what
 * the chat says). Drives the sidebar ticks, the inspector and the progress bar,
 * and tells Claude what to ask next. Nothing counts until they've said it or
 * confirmed a suggestion: there are no silent defaults.
 */
import { briefFor, SECTIONS, type SectionId } from "./logic";
import type { Company, Role } from "./model";

export const COMPANY_FIELDS: { key: keyof Company; ask: string; ok: (c: Company) => boolean }[] = [
  { key: "name", ask: "studio name (or their website, which pre-fills it)", ok: (c) => !!c.name },
  { key: "hq", ask: "where they're based", ok: (c) => !!c.hq },
  { key: "size", ask: "team size band", ok: (c) => !!c.size },
  { key: "stage", ask: "funding stage", ok: (c) => !!c.stage },
  { key: "genres", ask: "genres they make (or that they're an app)", ok: (c) => c.genres.length > 0 },
  { key: "model", ask: "how they make money", ok: (c) => !!c.model },
  { key: "team", ask: "rough team makeup by area (growth, art, product, engineering)", ok: (c) => Object.values(c.team).some((n) => n > 0) },
  { key: "runner", ask: "who runs hiring day to day, whether they have a recruiter/HR/TA, and who usually interviews", ok: (c) => !!c.runner && !!c.interviewers },
  { key: "remote", ask: "remote, hybrid or on-site, and which countries or time zones they hire in", ok: (c) => !!c.remote && !!c.locations },
  { key: "showSalary", ask: "whether they show salary in ads, visa sponsorship, and benefits", ok: (c) => !!c.benefits },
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
      [!!r.problem, "the problem behind it (infer it from the work if you can, and confirm)"],
      [!!r.outcome, "what success looks like (the outcome, ideally measurable, with a timeframe)"],
      [r.skills.length > 0, "the core expertise it takes (propose ONE core skill from what they've said and confirm; add more only if they raise them)"],
      [r.skills.length > 0 && r.skills.every((s) => !!r.have[s]), "for each skill: does someone in the team have it, and the time"],
      [r.hours > 0, "how many hours a week the work needs"],
      [!!r.length, "how long the work lasts (ongoing, or a fixed period)"],
    ]),
    capacity: miss([
      [r.stages.length > 0, "their interview stages: suggest the usual three (intro call 30 minutes, task or case review 45 minutes, final interview 60 minutes) and confirm or adjust"],
      [r.stages.length > 0 && r.stages.every((s) => !!s.who), "who runs each stage"],
      [r.stages.length > 0 && r.stages.every((s) => s.hoursFree > 0), "how many hours a week each of those people can really give to interviews"],
      [r.screenHours > 0, "how many hours a week someone can give to reading CVs"],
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
