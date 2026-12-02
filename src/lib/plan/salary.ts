/**
 * MakersForge salary guide v0 (DRAFT, 2 Dec 2026). Midpoints by discipline ×
 * level × region, blended from public 2026 surveys (8Bit Gamedev Salary Pulse,
 * Skillsearch, BGIES) until our own Airtable placement salaries are merged in.
 * NOT for public launch: 8Bit requires written approval before its figures
 * are reworked or republished. Sources: makersforge-new/research_notes/salary-sources.
 * Ranges are the midpoint ±15%.
 */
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
export const SALARY_NOTE = "Draft guide from 2026 games salary surveys (8Bit, Skillsearch, BGIES). Our own placement data goes in next.";
