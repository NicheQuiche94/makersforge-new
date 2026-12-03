/**
 * The MakersForge salary survey (Andre 2026-12-03): what candidates we've
 * represented for mobile games roles across Europe ask for, by discipline and
 * seniority. Data: src/data/salarySurvey.json, built by scripts/salary-survey.mjs
 * from Airtable. Group figures only, 8 or more people each, no counts.
 * Shared by the live page (/salaries) and its PDF download, so both always match.
 */
import data from "@/data/salarySurvey.json";
import { CURRENCY_SYMBOLS, RATES, type Currency } from "@/lib/currency";

export type Disc = "growth" | "eng" | "design" | "art";
export type Band = { low: number; mid: number; high: number };
export type Sort = "high" | "low" | "az";

export const SURVEY = data as {
  updated: string;
  disciplines: { disc: Disc; all: Band | null; levels: { level: "mid" | "senior" | "lead"; band: Band | null }[] }[];
  specialisms: ({ disc: Disc; tag: string } & Band)[];
  experience: { label: string; band: Band | null }[];
};

export const DISCS: Disc[] = ["growth", "eng", "design", "art"];
export const DISC_NAME: Record<Disc, string> = { growth: "UA and growth", eng: "Engineering", design: "Game design", art: "Art" };
export const DISC_COLOUR: Record<Disc, string> = { growth: "#ff7a2b", eng: "#3b82f6", design: "#8b5cf6", art: "#22c55e" };
export const LEVEL_NAME = { mid: "Junior and mid", senior: "Senior", lead: "Lead and above" } as const;
export const SORTS: { id: Sort; label: string }[] = [
  { id: "high", label: "Highest first" },
  { id: "low", label: "Lowest first" },
  { id: "az", label: "A to Z" },
];

/** A GBP figure in their currency, rounded to the nearest thousand: "€71k". */
export const money = (gbp: number, cur: Currency) => `${CURRENCY_SYMBOLS[cur]}${Math.round((gbp * RATES[cur]) / 1000)}k`;

/** The specialisms list as they've set it: one discipline or all, in their order. */
export function specialisms(disc: Disc | "all", sort: Sort) {
  const list = SURVEY.specialisms.filter((s) => disc === "all" || s.disc === disc);
  return [...list].sort((a, b) => (sort === "az" ? a.tag.localeCompare(b.tag) : sort === "low" ? a.mid - b.mid : b.mid - a.mid));
}

export const updatedLabel = () => new Date(SURVEY.updated).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Reads the download's settings from a query string, falling back to the defaults. */
export function readSettings(q: URLSearchParams) {
  const cur = (["GBP", "EUR", "USD"].includes(q.get("cur") || "") ? q.get("cur") : "EUR") as Currency;
  const disc = (DISCS as string[]).includes(q.get("disc") || "") ? (q.get("disc") as Disc) : "all";
  const sort = (SORTS.map((s) => s.id) as string[]).includes(q.get("sort") || "") ? (q.get("sort") as Sort) : "high";
  return { cur, disc, sort } as { cur: Currency; disc: Disc | "all"; sort: Sort };
}
