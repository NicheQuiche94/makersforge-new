/**
 * The Assess stage as code (MVP, 2 Dec 2026). Frameworks from Guide 1
 * ("Before you search"): triggers to hire, what am I hiring for, how many can
 * you handle, interview plan and KPIs. Reuses brief() (hiringNeeds), planFor()
 * (compare) and grade() (job ad grading tool). Copy is DRAFT for Andre.
 */
import { brief, LENGTH, SKILLS, type Answers, type Brief } from "@/lib/hiringNeeds";
import { CV_MINUTES, PROCESS, planFor, type CompareInput, type Kind, type Level } from "@/lib/compare";
import { grade } from "@/lib/adGrader";
import type { Company, Game, Role } from "./model";

export const SECTIONS = [
  { id: "trigger", title: "Should you hire?", short: "Trigger" },
  { id: "brief", title: "What you're hiring for", short: "Brief" },
  { id: "capacity", title: "How many can you handle?", short: "Capacity" },
  { id: "interviews", title: "Interview plan", short: "Interviews" },
  { id: "route", title: "How you'll find them", short: "Route" },
  { id: "salary", title: "Salary", short: "Salary" },
  { id: "ad", title: "JD and job ad", short: "JD + ad" },
] as const;
export type SectionId = (typeof SECTIONS)[number]["id"];

/* ---------- 1. Triggers to hire ---------- */
export type Verdict = { kind: "park" | "later" | "give" | "hire" | "open"; title: string; text: string };
export function verdict(r: Role, b?: Brief): Verdict {
  if (!r.revenue || !r.now) return { kind: "open", title: "", text: "" };
  if (r.revenue === "no")
    return { kind: "park", title: "Park it", text: "If it isn't revenue critical, it doesn't need a hire. Park it and revisit when it is." };
  if (r.now === "no")
    return { kind: "later", title: "Plan it for later", text: "It matters, but not yet. Put a date on it and plan the hire so you're ready when it does." };
  if (b && b.kind === "none" && r.skills.length)
    return { kind: "give", title: "Give it to the team first", text: b.reason };
  return { kind: "hire", title: "This is a hire", text: "It's revenue critical, it's needed now, and nobody in the team has the skill or the room for it." };
}

/* ---------- 2. What am I hiring for ---------- */
/** The games this role works on: the ones linked to it, or the studio's only game. */
export const roleGames = (r: Role, c: Company): Game[] => {
  const titles = c.titles || [];
  const linked = titles.filter((g) => r.gameIds?.includes(g.id));
  return linked.length ? linked : titles.length === 1 ? titles : [];
};
/** "Merge Mansion (a merge game in soft launch)" and similar, for the JD and the ad. */
export const gamesLine = (games: Game[]) =>
  games
    .map((g) => {
      const stage = !g.stage ? "" : g.stage === "Live" ? "that's live" : `in ${g.stage.toLowerCase()}`;
      const what = [g.genre && `a ${g.genre.toLowerCase()} game`, stage].filter(Boolean).join(" ");
      return g.name ? `${g.name}${what ? ` (${what})` : ""}` : g.stage && g.stage !== "Live" ? `an unannounced ${g.genre ? `${g.genre.toLowerCase()} ` : ""}game` : what;
    })
    .filter(Boolean)
    .join(", ");

export function answersFor(r: Role, c: Company): Answers {
  // Genre and monetisation come from this role's games when they're linked.
  const games = roleGames(r, c);
  const genres = games.length ? [...new Set(games.map((g) => g.genre).filter(Boolean))] : c.genres;
  const model = games[0]?.model || c.model;
  return { problem: r.problem || "own", problemText: r.task, outcome: r.outcome, by: r.needBy, skills: r.skills, have: r.have, hours: r.hours, length: r.length, model, genres };
}
export const briefFor = (r: Role, c: Company) => brief(answersFor(r, c));
/** The role's name: what they called it, else the brief's title, else the core skill, else the start of what they typed. */
export const roleTitle = (r: Role, c: Company) => {
  if (r.title?.trim()) return r.title.trim();
  const b = briefFor(r, c);
  if (b.kind === "hire") return b.title;
  if (r.skills[0]) return SKILLS.find((s) => s.id === r.skills[0])?.title ?? "New role";
  if (r.task.trim()) return r.task.trim().length > 30 ? `${r.task.trim().slice(0, 28).trimEnd()}…` : r.task.trim();
  return "New role";
};

/** Short initials for a role's tile, e.g. "Senior User Acquisition Manager" → "UA". */
export const roleInitials = (title: string) => {
  // An acronym in the title (UA, QA, UI, ASO) is the best label as it is.
  const acro = title.match(/(?:^|[^A-Za-z])([A-Z]{2,3})(?![A-Za-z])/);
  if (acro) return acro[1];
  const words = title.replace(/…$/, "").split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(senior|junior|lead|head|principal|mid-level|of|and|the|a|an|our|on|new|manager|contract|\(contract\))$/i.test(w));
  return (words.slice(0, 2).map((w) => w[0]).join("") || title[0] || "R").toUpperCase();
};

/** Each role gets one of the brand colours, in order (orange is the studio's). */
export const ROLE_COLOURS = ["#3b82f6", "#22c55e", "#f5b300", "#8b5cf6", "#ec4899"];

/* ---------- 3. Capacity: the tightest stage sets your limit ---------- */
export function capacity(r: Role) {
  const perStage = r.stages.map((s) => ({ ...s, max: s.minutes > 0 ? Math.floor((s.hoursFree * 60) / s.minutes) : 0 }));
  const tight = perStage.reduce((a, s) => (s.max < a.max ? s : a), perStage[0] ?? { name: "", who: "", minutes: 0, hoursFree: 0, max: 0 });
  const cvsPerWeek = Math.floor((r.screenHours * 60) / CV_MINUTES);
  // An ad collects for about two weeks: cap it at what can be screened in that time.
  const cap = Math.max(25, Math.min(150, Math.round((cvsPerWeek * 2) / 25) * 25));
  return { perStage, tight, interviewsPerWeek: tight.max, cvsPerWeek, cap };
}

/* ---------- 4. Interview plan and KPIs ---------- */
export function interviewPlan(r: Role) {
  const long = r.stages.filter((s) => s.minutes > 60);
  const flags: string[] = [];
  if (r.stages.length > 4) flags.push("More than 4 stages loses good people. Three is usually enough.");
  if (long.length) flags.push(`Keep interviews under an hour: ${long.map((s) => s.name).join(", ")} ${long.length > 1 ? "run" : "runs"} over.`);
  if (r.daysTarget > 30) flags.push("More than a month from first interview to offer loses good people. Aim for three weeks where you can.");
  const kpis = [
    { k: "Found to interviewed", v: "80% or more", why: "If most people you find aren't worth interviewing, the search is aimed wrong." },
    { k: "Time to hire", v: `${Math.min(r.daysTarget, 20)} days or fewer`, why: "From first interview to accepted offer." },
    { k: "Funnel to one hire", v: "10 → 8 → 6 → 4 → 3", why: "Found, interviewed, second stage, final, offer. Track where people drop." },
  ];
  return { flags, kpis, score: Math.max(1, 5 - flags.length) };
}

/* ---------- 5. Route: planFor() from the hiring plan tool ---------- */
const LEVEL: Record<string, Level> = { Senior: "senior", "Mid-level": "mid" };
export function compareInputFor(r: Role, c: Company): CompareInput {
  const b = briefFor(r, c);
  const salary = r.salaryMax ? (r.salaryMin + r.salaryMax) / 2 : 50000;
  const weeks = r.daysTarget / 7;
  const process = PROCESS.reduce((a, p) => (Math.abs(p.w - weeks) < Math.abs(a.w - weeks) ? p : a), PROCESS[2]).w;
  return {
    role: b.kind === "hire" ? b.title : "this role",
    salary, start: r.needBy || undefined, p: "balanced", hook: 0, lid: r.id,
    level: b.kind === "hire" ? LEVEL[b.level] ?? "mid" : "mid",
    history: r.history, runner: c.hasTA ? "ta" : c.runner, stakes: r.stakes, asked: false, process, cap: capacity(r).cap, cur: c.currency,
  };
}
export const routeFor = (r: Role, c: Company, kind: Kind = "recommended") => planFor(compareInputFor(r, c), Date.now(), kind);

/* ---------- 7. JD and job ad (structured templates, no AI prose) ---------- */
const money = (n: number, cur: Company["currency"]) => `${{ GBP: "£", EUR: "€", USD: "$" }[cur]}${Math.round(n / 1000)}k`;
const remoteLine = (c: Company) =>
  ({ remote: `Remote${c.locations ? ` (${c.locations})` : ""}`, hybrid: `Hybrid, ${c.hq || "[office location]"}`, onsite: `On-site, ${c.hq || "[office location]"}`, "": c.hq || "[location]" })[c.remote];
/** Team size for the ad, from the size band (the per-discipline split is no longer asked). */
const TEAM_FROM_SIZE: Record<string, string> = { "1-10": "a team of under 10", "11-50": "a team of 11 to 50", "51-200": "a team of 51 to 200", "201-500": "a team of 201 to 500", "500+": "a team of over 500" };

const STAGE_LINE: Record<string, string> = {
  Bootstrapped: "We're self-funded.",
  "Seed funded": "We're seed funded.",
  "Series A or later": "We're venture backed, Series A or later.",
  Profitable: "We're profitable.",
  "Part of a larger group": "We're part of a larger group.",
};

export function jobAd(r: Role, c: Company) {
  const b = briefFor(r, c);
  if (b.kind !== "hire") return "";
  const salary = r.salaryMax ? `${money(r.salaryMin, c.currency)} to ${money(r.salaryMax, c.currency)}` : "";
  const teamSize = Object.values(c.team).reduce((a, n) => a + n, 0);
  return [
    b.title,
    `${remoteLine(c)}${c.visa ? " · Visa sponsorship available" : ""}`,
    c.showSalary !== false && salary ? `Salary: ${salary}` : "",
    b.type === "Permanent" ? "Permanent, full-time" : `Contract, ${b.hours}, ${b.length.toLowerCase()}`,
    "",
    "**Why we're hiring**",
    b.outcome ? `We're hiring you to ${b.outcome.replace(/^to\s+/i, "").replace(/\.$/, "")}${r.needBy ? `, starting as soon as ${new Date(r.needBy).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}` : ""}.` : `We need someone to own ${b.focus}.`,
    "",
    "**Where we are now**",
    `${c.name || "We"}${c.about ? `: ${c.about.replace(/\.$/, "")}` : ""}. You'd work on ${gamesLine(roleGames(r, c)) || b.focus}${c.games && !roleGames(r, c).length ? `, including ${c.games}` : ""}.${STAGE_LINE[c.stage] ? ` ${STAGE_LINE[c.stage]}` : ""}`,
    "",
    "**The team**",
    `${teamSize ? `You'll join a team of ${teamSize}. ` : TEAM_FROM_SIZE[c.size] ? `You'll join ${TEAM_FROM_SIZE[c.size]}. ` : ""}You'll report to ${c.runner === "founder" ? "a founder" : "the hiring manager"}.`,
    "",
    "**What you'll need**",
    ...b.musts.map((m) => `- ${m}`),
    "",
    "**Nice to have**",
    "- Experience in a studio at a similar stage to ours",
    "",
    "**How we hire**",
    `${r.stages.length} stages: ${r.stages.map((s) => `${s.name.toLowerCase()} (${s.minutes} minutes)`).join(", ")}. We aim to make a decision within ${r.daysTarget} days of your first interview, and we reply to everyone.`,
    c.benefits ? `\n**What you get**\n${c.benefits}` : "",
    "",
    "Apply with your CV and a line on why this role.",
  ]
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n");
}

export function jobDescription(r: Role, c: Company) {
  const b = briefFor(r, c);
  if (b.kind !== "hire") return [];
  const cap = capacity(r);
  return [
    { k: "Role", v: `${b.title} (${b.level}, ${b.type.toLowerCase()})` },
    { k: "Why it exists", v: r.task || b.why },
    { k: "Outcome", v: b.outcome || "To define" },
    { k: "Hours and length", v: `${b.hours}, ${b.length.toLowerCase()}` },
    { k: "Focus", v: b.focus.charAt(0).toUpperCase() + b.focus.slice(1) },
    ...(roleGames(r, c).length ? [{ k: "Games", v: gamesLine(roleGames(r, c)) }] : []),
    { k: "Must-haves", v: b.musts.map((m) => m.replace(/.$/, "")).join(". ") + "." },
    { k: "How you'll judge it", v: "Can they do the tasks, to the standard you need? Do they buy into your mission and values?" },
    { k: "Reports to", v: c.runner === "founder" ? "A founder" : "The hiring manager" },
    { k: "Interviewers", v: c.interviewers || r.stages.map((s) => s.who).join(", ") },
    { k: "Applicant cap", v: `${cap.cap} applicants, then take the ad down` },
    { k: "Salary", v: r.salaryMax ? `${money(r.salaryMin, c.currency)} to ${money(r.salaryMax, c.currency)}` : "To set" },
  ];
}

/** The ad to show and grade: theirs (written, fixed or edited) or the template. */
export const adText = (r: Role, c: Company) => r.ad || jobAd(r, c);
export const adGrade = (r: Role, c: Company) => {
  const ad = adText(r, c);
  return ad ? grade(ad, briefFor(r, c).kind === "hire" ? (briefFor(r, c) as { title: string }).title : undefined) : null;
};

/* ---------- Progress ---------- */
export const progress = (r: Role) => Math.round((r.done.filter((d) => SECTIONS.some((s) => s.id === d)).length / SECTIONS.length) * 100);
export const lengthLabel = (id: string) => LENGTH.find((l) => l.id === id)?.label ?? id;
