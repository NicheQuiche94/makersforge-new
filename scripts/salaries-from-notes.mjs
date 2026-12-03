/**
 * Salary figures written in candidates' Airtable notes (Raw Notes, Recruiter
 * Summary, ...) but never copied into the salary fields (Andre 2026-12-03:
 * "I think we're going to find more information in there").
 *
 * Sends Claude ONLY the lines that mention pay (no names), gets back current /
 * desired / minimum pay with currency and period, converts to annual GBP and
 * writes a PRIVATE cache (gitignored) that candidate-salaries.mjs merges in:
 *   ../makersforge-new/talent/.cache/salary-from-notes.json
 *
 *   node --env-file=../makersforge-new/.env.local scripts/salaries-from-notes.mjs
 */
import fs from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

const API = "https://api.airtable.com/v0/appiOrvV9qd5G34az/tbliAUKvYvmeXj5yb";
const H = { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` };
const TEXT = ["Raw Notes", "Recruiter Summary", "Motivation", "Career Highlights"];
const OUT = new URL("../../makersforge-new/talent/.cache/salary-from-notes.json", import.meta.url);

// Rough rates to GBP (Dec 2026). Good enough for bands rounded to the nearest £1k.
const TO_GBP = { GBP: 1, EUR: 0.855, USD: 0.79, CAD: 0.57, AUD: 0.52, CHF: 0.9, SEK: 0.074, NOK: 0.072, DKK: 0.115, PLN: 0.197, CZK: 0.034, HUF: 0.0021, RON: 0.17, TRY: 0.023, UAH: 0.019, GEL: 0.29, INR: 0.0094, ILS: 0.21 };

const Out = z.object({
  isPay: z.boolean().describe("True only if the text states this person's own pay (not budgets, revenue, ad spend or company figures)"),
  currency: z.string().describe("ISO code, e.g. GBP, EUR, USD, PLN, INR"),
  period: z.enum(["year", "month", "day", "hour"]).describe("What the amounts are per"),
  current: z.number().nullable().describe("What they earn now (or most recently), as a plain number in that currency and period"),
  desiredLow: z.number().nullable().describe("What they're asking for, low end (or the single figure)"),
  desiredHigh: z.number().nullable().describe("What they're asking for, high end (same as low if one figure)"),
  minimum: z.number().nullable().describe("The lowest they said they'd accept, if stated"),
  quote: z.string().describe("The exact words the figures came from, under 120 characters"),
});

let rows = [];
let offset;
do {
  const u = new URL(API);
  [...TEXT, "Current Salary GBP", "Desired Salary GBP", "Min Salary GBP", "Country"].forEach((f) => u.searchParams.append("fields[]", f));
  u.searchParams.set("pageSize", "100");
  if (offset) u.searchParams.set("offset", offset);
  const j = await (await fetch(u, { headers: H })).json();
  if (j.error) throw new Error(JSON.stringify(j.error));
  rows.push(...j.records.map((r) => ({ id: r.id, f: r.fields })));
  offset = j.offset;
} while (offset);

const PAY = /salary|base|compensation|package|expect|earn|asking|looking for|per month|\/mo|month|p\.?a\.?\b|per annum|gross|net\b|lakh|[£€$₹]|\d\s?k\b/i;
const todo = rows
  .map((r) => {
    const lines = TEXT.flatMap((k) => String(r.f[k] || "").split(/\n+/)).filter((l) => PAY.test(l) && /\d/.test(l));
    return { id: r.id, country: r.f.Country || "", text: lines.join("\n").slice(0, 1800) };
  })
  .filter((r) => r.text);

const cache = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const client = new Anthropic();
let n = 0;
async function one(r) {
  if (cache[r.id]) return;
  try {
    const res = await client.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 600,
      output_config: { effort: "low", format: zodOutputFormat(Out) },
      system: "You read recruiter notes about a games industry candidate and pull out the candidate's OWN pay. Ignore budgets, revenue, ad spend, funding and other people's pay. If amounts are like '75k' read them as 75000. If unsure of currency, use the candidate's country.",
      messages: [{ role: "user", content: `Country: ${r.country || "unknown"}\nNotes:\n${r.text}` }],
    });
    const o = res.parsed_output;
    if (!o) return;
    const rate = TO_GBP[o.currency?.toUpperCase()];
    const mult = { year: 1, month: 12 }[o.period]; // day and hour rates are contract rates: not comparable, skipped
    const g = (x) => (x && rate && mult ? Math.round(x * rate * mult) : null);
    cache[r.id] = { isPay: o.isPay, currency: o.currency, period: o.period, current: g(o.current), desiredLow: g(o.desiredLow), desiredHigh: g(o.desiredHigh), minimum: g(o.minimum), quote: o.quote };
  } catch (e) {
    console.error(r.id, e.message);
  }
  if (++n % 10 === 0) {
    fs.writeFileSync(OUT, JSON.stringify(cache, null, 1));
    console.log(n, "done");
  }
}
const queue = [...todo];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.shift()); }));
fs.writeFileSync(OUT, JSON.stringify(cache, null, 1));

const pay = Object.entries(cache).filter(([, v]) => v.isPay && (v.current || v.desiredLow));
const fieldIds = new Set(rows.filter((r) => r.f["Current Salary GBP"] || r.f["Desired Salary GBP"]).map((r) => r.id));
console.log({ scanned: todo.length, withPayInNotes: pay.length, newPeople: pay.filter(([id]) => !fieldIds.has(id)).length, alreadyHadFields: pay.filter(([id]) => fieldIds.has(id)).length });
