/**
 * Our own salary data for the hiring planner (Andre 2026-12-03): what the
 * candidates MakersForge has spoken to earn now and ask for, from Airtable.
 * Writes AGGREGATES ONLY (no names, no single records) to
 * src/data/candidateSalaries.json, and only for groups of 5 or more people.
 *
 *   node --env-file=../makersforge-new/.env.local scripts/candidate-salaries.mjs
 */
import fs from "node:fs";

const API = "https://api.airtable.com/v0/appiOrvV9qd5G34az/tbliAUKvYvmeXj5yb";
const H = { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` };
const F = ["Discipline", "Seniority", "Country", "Current Salary GBP", "Desired Salary GBP"];
const MIN_N = 5;

const DISC = {
  Marketing: "growth", "Live Operations": "growth", Data: "growth",
  Art: "art", Animation: "art", "Technical Art": "art",
  Design: "design", "Game Development": "design",
  Engineering: "eng",
  "Product/Production": "production", "Creative Technology Production": "production",
};
const LEVEL = { Junior: "mid", "Mid-Level": "mid", Senior: "senior", Lead: "lead", "Head of": "lead", "Director/VP/C-Suite": "lead" };
// No country on the record: the currency they're paid in says roughly where. Euros only tell us Europe.
const BY_CURRENCY = { GBP: "uk", SEK: "nordics", NOK: "nordics", DKK: "nordics", PLN: "cee", CZK: "cee", HUF: "cee", RON: "cee", TRY: "cee", UAH: "cee", GEL: "cee", EUR: "eu" };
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
  F.forEach((f) => u.searchParams.append("fields[]", f));
  u.searchParams.set("pageSize", "100");
  if (offset) u.searchParams.set("offset", offset);
  const j = await (await fetch(u, { headers: H })).json();
  if (j.error) throw new Error(JSON.stringify(j.error));
  rows.push(...j.records.map((r) => ({ ...r.fields, _id: r.id })));
  offset = j.offset;
} while (offset);

// Monthly GBP to annual, dropping blanks and obvious typos.
const yr = (m) => (m && m >= 800 && m <= 40000 ? Math.round(m * 12) : null);
const ok = (a) => (a && a >= 12000 && a <= 250000 ? a : null);
// Pay written in the notes but never put in the fields (scripts/salaries-from-notes.mjs, private cache).
const NOTES = new URL("../../makersforge-new/talent/.cache/salary-from-notes.json", import.meta.url);
const notes = fs.existsSync(NOTES) ? JSON.parse(fs.readFileSync(NOTES, "utf8")) : {};
const fromNotes = (id) => {
  const n = notes[id];
  if (!n?.isPay) return {};
  const want = n.desiredLow && n.desiredHigh ? (n.desiredLow + n.desiredHigh) / 2 : n.desiredLow;
  return { current: ok(n.current), desired: ok(want) };
};
// Seniority read from the notes (years of experience, titles) where the field is blank. Never written to Airtable.
const PROFILE = new URL("../../makersforge-new/talent/.cache/profile-from-notes.json", import.meta.url);
const profile = fs.existsSync(PROFILE) ? JSON.parse(fs.readFileSync(PROFILE, "utf8")) : {};
const INFERRED = { junior: "mid", mid: "mid", senior: "senior", lead: "lead" };
let viaNotes = 0;
const people = rows
  .map((r) => ({
    discs: [...new Set([].concat(r.Discipline || []).map((d) => DISC[d]).filter(Boolean))],
    level: LEVEL[String(r.Seniority || "").trim()] ?? INFERRED[profile[r._id]?.level],
    region: REGION(r.Country) ?? (notes[r._id]?.isPay ? BY_CURRENCY[String(notes[r._id].currency || "").toUpperCase()] : null) ?? null,
    current: yr(r["Current Salary GBP"]) ?? fromNotes(r._id).current ?? null,
    desired: yr(r["Desired Salary GBP"]) ?? fromNotes(r._id).desired ?? null,
    noted: !yr(r["Current Salary GBP"]) && !yr(r["Desired Salary GBP"]) && !!(fromNotes(r._id).current || fromNotes(r._id).desired),
  }))
  .filter((p) => p.discs.length && p.level && p.region && (p.current || p.desired));

const q = (xs, p) => {
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  return Math.round((s[Math.floor(i)] + (s[Math.ceil(i)] - s[Math.floor(i)]) * (i % 1)) / 1000) * 1000;
};
const stats = (ps) => {
  const cur = ps.map((p) => p.current).filter(Boolean);
  const des = ps.map((p) => p.desired).filter(Boolean);
  return {
    n: ps.length,
    current: cur.length >= MIN_N ? { low: q(cur, 0.25), mid: q(cur, 0.5), high: q(cur, 0.75) } : null,
    desired: des.length >= MIN_N ? { low: q(des, 0.25), mid: q(des, 0.5), high: q(des, 0.75) } : null,
  };
};

const out = { updated: new Date().toISOString().slice(0, 10), currency: "GBP", minGroup: MIN_N, groups: {} };
const regions = ["uk", "west", "nordics", "cee", "na"];
for (const d of ["growth", "art", "design", "eng", "production"])
  for (const l of ["mid", "senior", "lead"]) {
    for (const r of regions) {
      const ps = people.filter((p) => p.discs.includes(d) && p.level === l && p.region === r);
      if (ps.length >= MIN_N) out.groups[`${d}.${l}.${r}`] = stats(ps);
    }
    // Europe as a whole, for regions too small on their own.
    const eu = people.filter((p) => p.discs.includes(d) && p.level === l && p.region !== "na");
    if (eu.length >= MIN_N) out.groups[`${d}.${l}.europe`] = stats(eu);
  }

fs.writeFileSync(new URL("../src/data/candidateSalaries.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
viaNotes = people.filter((p) => p.noted).length;
console.log(`${viaNotes} of them from notes only`);
console.log(`${people.length} people with usable salaries, ${Object.keys(out.groups).length} groups of ${MIN_N}+`);
console.log(Object.entries(out.groups).map(([k, v]) => `${k} n=${v.n} desired=${v.desired ? `${v.desired.low}-${v.desired.high}` : "-"}`).join("\n"));
