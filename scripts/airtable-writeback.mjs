/**
 * Writes salary figures found in candidates' notes back into Airtable (Andre
 * approved 2026-12-03: salaries + Country, nothing else). Only fills EMPTY
 * fields: Current / Desired / Min Salary/mo (monthly, in their own currency)
 * plus the Currency link, and Country for the few candidates whose notes clearly
 * say where they live now. Seniority is never written.
 *
 *   node --env-file=../makersforge-new/.env.local scripts/airtable-writeback.mjs          # dry run
 *   node --env-file=../makersforge-new/.env.local scripts/airtable-writeback.mjs --apply  # write
 */
import fs from "node:fs";

const APPLY = process.argv.includes("--apply");
const API = "https://api.airtable.com/v0/appiOrvV9qd5G34az/tbliAUKvYvmeXj5yb";
const H = { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}`, "Content-Type": "application/json" };
const cache = (f) => JSON.parse(fs.readFileSync(new URL(`../../makersforge-new/talent/.cache/${f}`, import.meta.url), "utf8"));
const pay = cache("salary-from-notes.json");
const prof = cache("profile-from-notes.json");

// Airtable's Currency records, and the rates salaries-from-notes.mjs used to make GBP (to undo them exactly).
const CURRENCY = { TRY: "rec09FYn1Oi3vc5aC", GBP: "rec4oeHpJpdrO59Sa", USD: "recE4YIv7PO9pPqPA", SEK: "recExck2qL715c2Fw", EUR: "recnH8bDeh0k1ltxq" };
const TO_GBP = { GBP: 1, EUR: 0.855, USD: 0.79, SEK: 0.074, TRY: 0.023, PLN: 0.197, CZK: 0.034, DKK: 0.115, NOK: 0.072, INR: 0.0094, CAD: 0.57, CHF: 0.9, UAH: 0.019, GEL: 0.29, HUF: 0.0021, RON: 0.17, AUD: 0.52, ILS: 0.21 };
// Airtable's own rates for its Currency records (what its GBP formulas use).
const AT_RATE = { rec09FYn1Oi3vc5aC: 0.0203214, rec4oeHpJpdrO59Sa: 1, recE4YIv7PO9pPqPA: 0.771942, recExck2qL715c2Fw: 0.0770473, recnH8bDeh0k1ltxq: 0.835722 };
// Only where the notes clearly say where they live now (checked by hand 2026-12-03).
const CURRENT_PLACE = [/^Location: Malm/i, /come back to france/i, /in tokyo for \d+ years/i];

let rows = [];
let offset;
do {
  const u = new URL(API);
  ["Current Salary/mo", "Desired Salary/mo", "Min Salary/mo", "Currency", "Country"].forEach((f) => u.searchParams.append("fields[]", f));
  u.searchParams.set("pageSize", "100");
  if (offset) u.searchParams.set("offset", offset);
  const j = await (await fetch(u, { headers: H })).json();
  if (j.error) throw new Error(JSON.stringify(j.error));
  rows.push(...j.records);
  offset = j.offset;
} while (offset);

const updates = [];
const skipped = { otherCurrency: 0, contractRate: 0, currencyClash: 0 }; // currencyClash = converted into the record's existing currency
for (const r of rows) {
  const f = r.fields;
  const fields = {};
  const p = pay[r.id];
  const empty = !f["Current Salary/mo"] && !f["Desired Salary/mo"] && !f["Min Salary/mo"];
  if (empty && p?.isPay && (p.current || p.desiredLow || p.minimum)) {
    const cur = String(p.currency || "").toUpperCase();
    // The record already has a currency: keep it, and write the amount in that currency.
    const target = f.Currency?.length && AT_RATE[f.Currency[0]] ? f.Currency[0] : CURRENCY[cur];
    if (!target || !TO_GBP[cur]) skipped.otherCurrency++;
    else if (!["year", "month"].includes(p.period)) skipped.contractRate++;
    else {
      if (f.Currency?.length && f.Currency[0] !== CURRENCY[cur]) skipped.currencyClash++; // counted as "converted"
      const mo = (gbpYear) => (gbpYear ? Math.round(gbpYear / AT_RATE[target] / 12 / 10) * 10 : null);
      const want = p.desiredLow && p.desiredHigh ? (p.desiredLow + p.desiredHigh) / 2 : p.desiredLow;
      if (mo(p.current)) fields["Current Salary/mo"] = mo(p.current);
      if (mo(want)) fields["Desired Salary/mo"] = mo(want);
      if (mo(p.minimum)) fields["Min Salary/mo"] = mo(p.minimum);
      if (Object.keys(fields).length && !f.Currency?.length) fields.Currency = [target];
    }
  }
  const c = prof[r.id];
  if (!f.Country && c && c.country !== "unknown" && CURRENT_PLACE.some((re) => re.test(c.countryQuote))) fields.Country = c.country;
  if (Object.keys(fields).length) updates.push({ id: r.id, fields, quote: p?.quote });
}

console.log({ records: updates.length, salaries: updates.filter((u) => u.fields.Currency || u.fields["Current Salary/mo"] || u.fields["Desired Salary/mo"]).length, countries: updates.filter((u) => u.fields.Country).length, skipped });
for (const u of updates.slice(0, 6)) console.log(JSON.stringify(u.fields), "<=", (u.quote || "").slice(0, 70));

if (APPLY) {
  for (let i = 0; i < updates.length; i += 10) {
    const batch = updates.slice(i, i + 10).map((u) => ({ id: u.id, fields: u.fields }));
    const r = await fetch(API, { method: "PATCH", headers: H, body: JSON.stringify({ records: batch }) });
    const j = await r.json();
    if (j.error) throw new Error(JSON.stringify(j.error));
    await new Promise((res) => setTimeout(res, 250)); // Airtable: 5 requests a second
  }
  console.log(`Wrote ${updates.length} records.`);
}
