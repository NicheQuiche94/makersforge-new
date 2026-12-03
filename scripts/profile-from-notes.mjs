/**
 * Where a candidate is based, and how senior they are, from their Airtable notes,
 * for candidates whose Country or Seniority field is blank (Andre 2026-12-03:
 * "seniority can be inferred very likely through years of xp in notes").
 * Country may be written back to Airtable (airtable-writeback.mjs); seniority is
 * used for the salary figures only, never written. Private cache (gitignored):
 *   ../makersforge-new/talent/.cache/profile-from-notes.json
 *
 *   node --env-file=../makersforge-new/.env.local scripts/profile-from-notes.mjs
 */
import fs from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

const API = "https://api.airtable.com/v0/appiOrvV9qd5G34az/tbliAUKvYvmeXj5yb";
const H = { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` };
const TEXT = ["Raw Notes", "Recruiter Summary", "Career Highlights"];
const OUT = new URL("../../makersforge-new/talent/.cache/profile-from-notes.json", import.meta.url);
const schema = JSON.parse(fs.readFileSync(new URL("../../makersforge-new/talent/.cache/airtable-schema.json", import.meta.url), "utf8"));
const COUNTRIES = (schema.tables || [schema]).find((t) => t.id === "tbliAUKvYvmeXj5yb").fields.find((f) => f.name === "Country").options.choices.map((c) => c.name);

const Out = z.object({
  country: z.enum([...COUNTRIES, "unknown"]).describe("Where they live and work now, only if the notes say so. Use 'United Kingdom' for anywhere in the UK. 'unknown' if not stated."),
  countryQuote: z.string().describe("The words that say where they're based, or empty"),
  years: z.number().nullable().describe("Years of professional experience in their discipline, if stated or clearly countable"),
  level: z.enum(["junior", "mid", "senior", "lead", "unknown"]).describe("junior under 2 years; mid 2 to 5; senior 5+ or a senior title; lead for lead, head of, principal, director or above"),
  levelQuote: z.string().describe("The words the level is based on, under 100 characters"),
});

let rows = [];
let offset;
do {
  const u = new URL(API);
  [...TEXT, "Country", "Seniority", "Discipline Experience"].forEach((f) => u.searchParams.append("fields[]", f));
  u.searchParams.set("pageSize", "100");
  if (offset) u.searchParams.set("offset", offset);
  const j = await (await fetch(u, { headers: H })).json();
  if (j.error) throw new Error(JSON.stringify(j.error));
  rows.push(...j.records);
  offset = j.offset;
} while (offset);

const todo = rows
  .filter((r) => !r.fields.Country || !String(r.fields.Seniority || "").trim())
  .map((r) => ({ id: r.id, xp: r.fields["Discipline Experience"], text: TEXT.map((k) => r.fields[k] || "").join("\n").slice(0, 3000) }))
  .filter((r) => r.text.trim().length > 30);

const cache = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const client = new Anthropic();
let n = 0;
async function one(r) {
  if (cache[r.id]) return;
  try {
    const res = await client.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 500,
      output_config: { effort: "low", format: zodOutputFormat(Out) },
      system: "You read recruiter notes about a games industry candidate. Say where they're based now and how senior they are, only from what the notes say. Don't guess a country from a company's location unless the notes say they live or work there.",
      messages: [{ role: "user", content: `${r.xp ? `Years in discipline (from the record): ${r.xp}\n` : ""}Notes:\n${r.text}` }],
    });
    if (res.parsed_output) cache[r.id] = res.parsed_output;
  } catch (e) {
    console.error(r.id, e.message);
  }
  if (++n % 20 === 0) {
    fs.writeFileSync(OUT, JSON.stringify(cache, null, 1));
    console.log(n, "done");
  }
}
const queue = [...todo];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.shift()); }));
fs.writeFileSync(OUT, JSON.stringify(cache, null, 1));
const v = Object.values(cache);
console.log({ scanned: todo.length, countryFound: v.filter((x) => x.country !== "unknown").length, levelFound: v.filter((x) => x.level !== "unknown").length });
