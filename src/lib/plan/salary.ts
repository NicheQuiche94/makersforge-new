/**
 * MakersForge salary guide v0 (DRAFT, 2 Dec 2026). Midpoints by discipline ×
 * level × region, blended from public 2026 surveys (8Bit Gamedev Salary Pulse,
 * Skillsearch, BGIES) until our own Airtable placement salaries are merged in.
 * NOT for public launch: 8Bit requires written approval before its figures
 * are reworked or republished. Sources: makersforge-new/research_notes/salary-sources.
 * Ranges are the midpoint ±15%.
 */
import ours from "@/data/candidateSalaries.json";
export type Region = "uk" | "west" | "nordics" | "cee" | "na";
export type Discipline = "growth" | "art" | "design" | "eng" | "production";
export const REGIONS: { id: Region; label: string; cur: "GBP" | "EUR" | "USD" }[] = [
  { id: "uk", label: "UK", cur: "GBP" },
  { id: "west", label: "Western Europe", cur: "EUR" },
  { id: "nordics", label: "Nordics", cur: "EUR" },
  { id: "cee", label: "Central & Eastern Europe", cur: "EUR" },
  { id: "na", label: "North America", cur: "USD" },
];

// Senior midpoints (local currency). Mid is ~0.7 of senior where surveys don't give it.
const SENIOR: Record<Region, Record<Discipline, number>> = {
  uk: { growth: 66000, art: 55400, design: 61200, eng: 60700, production: 64500 }, // Skillsearch UK; growth from BGIES EU+ UA (est.)
  west: { growth: 75000, art: 46000, design: 52000, eng: 62000, production: 63000 }, // 8Bit WE, BGIES EU+
  nordics: { growth: 62000, art: 48000, design: 54000, eng: 63000, production: 60000 }, // 8Bit Nordics
  cee: { growth: 42000, art: 33000, design: 40000, eng: 52000, production: 48000 }, // 8Bit CEE, BGIES non-EU
  na: { growth: 115000, art: 115000, design: 106000, eng: 143000, production: 125000 }, // 8Bit NA in $, GDC cross-check
};
const MID_RATIO: Record<Region, Record<Discipline, number>> = {
  uk: { growth: 0.7, art: 0.68, design: 0.62, eng: 0.69, production: 0.78 }, // Skillsearch UK mid/senior
  west: { growth: 0.7, art: 0.72, design: 0.68, eng: 0.7, production: 0.72 },
  nordics: { growth: 0.72, art: 0.74, design: 0.72, eng: 0.74, production: 0.74 },
  cee: { growth: 0.7, art: 0.7, design: 0.68, eng: 0.7, production: 0.7 },
  na: { growth: 0.72, art: 0.72, design: 0.72, eng: 0.74, production: 0.74 },
};

const DISC: Record<string, Discipline> = {
  ua: "growth", creative: "growth", admon: "growth", aso: "growth", data: "growth", liveops: "growth",
  concept: "art", ui: "art", "3d": "art", anim: "art", mktart: "art",
  design: "design", economy: "design", level: "design", pm: "production",
  unity: "eng", unreal: "eng", backend: "eng",
};

export const regionFor = (hq: string): Region => {
  const h = hq.toLowerCase();
  if (/uk|united kingdom|england|scotland|wales|london|manchester|edinburgh|dundee|guildford|leamington|brighton/.test(h)) return "uk";
  if (/sweden|finland|norway|denmark|stockholm|helsinki|oslo|copenhagen|malm/.test(h)) return "nordics";
  if (/poland|czech|romania|bulgaria|serbia|ukraine|hungary|croatia|slovakia|turkey|istanbul|ankara|baltic|lithuania|latvia|estonia|cyprus|warsaw|prague|belgrade|kyiv/.test(h)) return "cee";
  if (/usa|united states|canada|new york|san francisco|los angeles|toronto|montreal|vancouver|seattle|austin/.test(h)) return "na";
  return "west";
};

export function salaryGuide(skill: string | undefined, level: string, region: Region) {
  const d = DISC[skill ?? ""] ?? "design";
  const senior = SENIOR[region][d];
  const mid = Math.round(senior * MID_RATIO[region][d]);
  const m = level === "Senior" ? senior : mid;
  const round = (n: number) => Math.round(n / 1000) * 1000;
  return { min: round(m * 0.85), max: round(m * 1.15), mid: round(m), cur: REGIONS.find((r) => r.id === region)!.cur, discipline: d };
}
export const SALARY_NOTE = "From 2026 games salary surveys (8Bit, Skillsearch, BGIES).";

/* ---------- Our own data: what MakersForge candidates earn and ask for ----------
   Aggregates from Airtable (scripts/candidate-salaries.mjs), groups of 5 or more
   only. Shown next to the surveys so studios can choose (Andre 2026-12-03). */
type Band = { low: number; mid: number; high: number };
type Group = { current: Band | null; desired: Band | null }; // no head counts: the repo is public (Andre 2026-12-03)
const GBP_TO = { GBP: 1, EUR: 1.17, USD: 1.27 } as const;
const REGION_NAME: Record<Region | "europe", string> = { uk: "the UK", west: "Western Europe", nordics: "the Nordics", cee: "Central and Eastern Europe", na: "North America", europe: "Europe" };

export function candidateGuide(skill: string | undefined, level: string, region: Region) {
  const d = DISC[skill ?? ""] ?? "design";
  const l = /lead|head|director|principal|vp|chief/i.test(level) ? "lead" : level === "Senior" ? "senior" : "mid";
  const groups = (ours as { groups: Record<string, Group> }).groups;
  const key = [`${d}.${l}.${region}`, ...(region === "na" ? [] : [`${d}.${l}.europe`])].find((k) => groups[k]?.desired);
  if (!key) return null;
  const g = groups[key];
  const cur = REGIONS.find((r) => r.id === region)!.cur;
  const fx = (n: number) => Math.round((n * GBP_TO[cur]) / 1000) * 1000;
  const where = key.split(".")[2] as Region | "europe";
  return { min: fx(g.desired!.low), max: fx(g.desired!.high), mid: fx(g.desired!.mid), now: g.current ? fx(g.current.mid) : null, where: REGION_NAME[where], cur };
}
