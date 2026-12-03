/**
 * MakersForge salary survey v1 (Andre 2026-12-03): the numbers behind a first
 * salary report, from the candidates we've represented (Airtable fields, plus
 * pay and seniority read from their notes). AGGREGATES ONLY: every figure comes
 * from a group of 5 or more people. Prints JSON for the review page.
 *
 *   node --env-file=../makersforge-new/.env.local scripts/salary-survey.mjs > out.json
 */
import fs from "node:fs";

const API = "https://api.airtable.com/v0/appiOrvV9qd5G34az/tbliAUKvYvmeXj5yb";
const H = { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` };
const MIN_N = 5;
const cache = (f) => {
  const u = new URL(`../../makersforge-new/talent/.cache/${f}`, import.meta.url);
  return fs.existsSync(u) ? JSON.parse(fs.readFileSync(u, "utf8")) : {};
};
const notes = cache("salary-from-notes.json");
const profile = cache("profile-from-notes.json");

const DISC = { Marketing: "growth", "Live Operations": "growth", Data: "growth", Art: "art", Animation: "art", "Technical Art": "art", Design: "design", "Game Development": "design", Engineering: "eng", "Product/Production": "production", "Creative Technology Production": "production" };
const DISC_NAME = { growth: "Growth and UA", art: "Art", design: "Game design", eng: "Engineering", production: "Product and production" };
const LEVEL = { Junior: "mid", "Mid-Level": "mid", Senior: "senior", Lead: "lead", "Head of": "lead", "Director/VP/C-Suite": "lead" };
const LEVEL_NAME = { mid: "Junior and mid", senior: "Senior", lead: "Lead and above" };
const INFERRED = { junior: "mid", mid: "mid", senior: "senior", lead: "lead" };
const BY_CURRENCY = { GBP: "uk", SEK: "nordics", NOK: "nordics", DKK: "nordics", PLN: "cee", CZK: "cee", HUF: "cee", RON: "cee", TRY: "cee", UAH: "cee", GEL: "cee", EUR: "eu" };
const REGION_NAME = { uk: "UK", west: "Western Europe", nordics: "Nordics", cee: "Central and Eastern Europe", eu: "Europe, country not recorded", na: "North America" };
const REGION = (c) => {
  const x = (c || "").toLowerCase();
  if (/united kingdom|england|scotland|wales|^uk$/.test(x)) return "uk";
  if (/finland|sweden|norway|denmark|iceland/.test(x)) return "nordics";
  if (/poland|turkey|türkiye|ukraine|georgia|czech|cyprus|romania|bulgaria|serbia|hungary|croatia|slovakia|slovenia|lithuania|latvia|estonia|greece|armenia/.test(x)) return "cee";
  if (/usa|united states|canada/.test(x)) return "na";
  if (/france|spain|germany|netherlands|ireland|portugal|italy|belgium|austria|switzerland|luxembourg|malta/.test(x)) return "west";
  return null;
};

let rows = [];
let offset;
do {
  const u = new URL(API);
  ["Discipline", "Seniority", "Country", "Current Salary GBP", "Desired Salary GBP", "Min Salary GBP", "Discipline Experience", "Shipped Titles"].forEach((f) => u.searchParams.append("fields[]", f));
  u.searchParams.set("pageSize", "100");
  if (offset) u.searchParams.set("offset", offset);
  const j = await (await fetch(u, { headers: H })).json();
  if (j.error) throw new Error(JSON.stringify(j.error));
  rows.push(...j.records);
  offset = j.offset;
} while (offset);

const yr = (m) => (m && m >= 800 && m <= 40000 ? Math.round(m * 12) : null);
const people = rows
  .map(({ id, fields: r }) => {
    const n = notes[id];
    return {
      discs: [...new Set([].concat(r.Discipline || []).map((d) => DISC[d]).filter(Boolean))],
      level: LEVEL[String(r.Seniority || "").trim()] ?? INFERRED[profile[id]?.level],
      levelInferred: !LEVEL[String(r.Seniority || "").trim()] && !!INFERRED[profile[id]?.level],
      region: REGION(r.Country) ?? (n?.isPay ? BY_CURRENCY[String(n.currency || "").toUpperCase()] : null) ?? null,
      current: yr(r["Current Salary GBP"]),
      desired: yr(r["Desired Salary GBP"]),
      min: yr(r["Min Salary GBP"]),
      years: Number(r["Discipline Experience"]) || profile[id]?.years || null,
      shipped: Number(r["Shipped Titles"]) || null,
      fromNotes: !!(n?.isPay && (n.current || n.desiredLow)),
    };
  })
  .filter((p) => p.current || p.desired);

const q = (xs, p) => {
  const s = xs.filter((x) => x != null).sort((a, b) => a - b);
  if (!s.length) return null;
  const i = (s.length - 1) * p;
  return s[Math.floor(i)] + (s[Math.ceil(i)] - s[Math.floor(i)]) * (i % 1);
};
const k = (n) => (n == null ? null : Math.round(n / 1000) * 1000);
const band = (xs) => (xs.filter(Boolean).length >= MIN_N ? { n: xs.filter(Boolean).length, low: k(q(xs, 0.25)), mid: k(q(xs, 0.5)), high: k(q(xs, 0.75)) } : null);
const strength = (n) => (n >= 15 ? "solid" : n >= 8 ? "indicative" : "thin");
const stats = (ps) => {
  const ups = ps.filter((p) => p.current && p.desired).map((p) => p.desired / p.current - 1);
  return { n: ps.length, strength: strength(ps.length), now: band(ps.map((p) => p.current)), ask: band(ps.map((p) => p.desired)), uplift: ups.length >= MIN_N ? { n: ups.length, mid: Math.round(q(ups, 0.5) * 100) } : null };
};

const out = { built: new Date().toISOString().slice(0, 10), minGroup: MIN_N, names: { disc: DISC_NAME, level: LEVEL_NAME, region: REGION_NAME } };

// Who's in it
const count = (fn) => Object.entries(people.reduce((m, p) => ([].concat(fn(p)).filter(Boolean).forEach((v) => (m[v] = (m[v] || 0) + 1)), m), {})).sort((a, b) => b[1] - a[1]);
out.sample = {
  people: people.length,
  withNow: people.filter((p) => p.current).length,
  withAsk: people.filter((p) => p.desired).length,
  withBoth: people.filter((p) => p.current && p.desired).length,
  withMin: people.filter((p) => p.min).length,
  fromNotes: people.filter((p) => p.fromNotes).length,
  levelInferred: people.filter((p) => p.levelInferred).length,
  byDisc: count((p) => p.discs),
  byLevel: count((p) => p.level || "unknown"),
  byRegion: count((p) => p.region || "unknown"),
};

// The headline table: discipline × level, Europe (everything but North America)
const eu = people.filter((p) => p.region !== "na");
out.grid = [];
for (const d of Object.keys(DISC_NAME))
  for (const l of Object.keys(LEVEL_NAME)) {
    const ps = eu.filter((p) => p.discs.includes(d) && p.level === l);
    if (ps.length >= MIN_N) out.grid.push({ disc: d, level: l, ...stats(ps) });
  }

// Region splits at senior level, where there are enough people
out.regions = [];
for (const d of Object.keys(DISC_NAME))
  for (const r of ["uk", "west", "nordics", "cee"]) {
    const ps = people.filter((p) => p.discs.includes(d) && p.level === "senior" && p.region === r);
    if (ps.length >= MIN_N) out.regions.push({ disc: d, region: r, ...stats(ps) });
  }
// UK vs the rest of Europe, all disciplines, by level
out.ukVsEurope = Object.keys(LEVEL_NAME).map((l) => ({
  level: l,
  uk: stats(people.filter((p) => p.level === l && p.region === "uk")),
  rest: stats(people.filter((p) => p.level === l && p.region && !["uk", "na"].includes(p.region))),
}));

// What it takes to move someone: the rise people ask for, by level
out.uplift = Object.keys(LEVEL_NAME).map((l) => {
  const ps = eu.filter((p) => p.level === l && p.current && p.desired);
  const ups = ps.map((p) => p.desired / p.current - 1);
  return { level: l, n: ps.length, mid: ps.length >= MIN_N ? Math.round(q(ups, 0.5) * 100) : null, low: ps.length >= MIN_N ? Math.round(q(ups, 0.25) * 100) : null, high: ps.length >= MIN_N ? Math.round(q(ups, 0.75) * 100) : null, askingLess: ps.length >= MIN_N ? Math.round((ups.filter((u) => u < 0).length / ps.length) * 100) : null };
});

// Room to negotiate: the lowest they'd take vs what they ask
const mins = eu.filter((p) => p.min && p.desired && p.min <= p.desired * 1.05);
const gap = mins.map((p) => 1 - p.min / p.desired);
out.negotiation = mins.length >= MIN_N ? { n: mins.length, mid: Math.round(q(gap, 0.5) * 100), low: Math.round(q(gap, 0.25) * 100), high: Math.round(q(gap, 0.75) * 100), minVsNow: Math.round(q(eu.filter((p) => p.min && p.current).map((p) => p.min / p.current - 1), 0.5) * 100), minVsNowN: eu.filter((p) => p.min && p.current).length } : null;

// Experience and shipped games against what people earn now (Europe, senior and below, to avoid exec pay)
const xpBands = [[0, 2, "Under 2 years"], [2, 5, "2 to 4 years"], [5, 8, "5 to 7 years"], [8, 12, "8 to 11 years"], [12, 99, "12 years or more"]];
out.experience = xpBands
  .map(([a, b, label]) => {
    const ps = eu.filter((p) => p.years != null && p.years >= a && p.years < b && p.current);
    return { label, ...(band(ps.map((p) => p.current)) || { n: ps.length }) };
  });
const shipBands = [[0, 1, "None yet"], [1, 3, "1 or 2"], [3, 6, "3 to 5"], [6, 999, "6 or more"]];
out.shipped = shipBands.map(([a, b, label]) => {
  const ps = eu.filter((p) => p.shipped != null && p.shipped >= a && p.shipped < b && p.current && p.level !== "lead");
  return { label, ...(band(ps.map((p) => p.current)) || { n: ps.length }) };
});

console.log(JSON.stringify(out, null, 1));
