/**
 * Talent intake (Andre 2026-12-09): every new /join application gets a draft
 * Talent Directory profile and a draft highlight video, so Andre reviews
 * drafts instead of booking a call with each applicant.
 *
 *   node --env-file=.env.local --env-file=../makersforge-new/.env.local scripts/talent-intake.mjs [--dry] [--redo] [--no-video] [--only <name or email>]
 *
 * For each application in talent_applications with status "new" and no draft yet:
 *   1. Gathers everything known: the /join answers, the CV (private bucket
 *      talent-cvs, or a copy dropped in <talent>/cvs/<file name>), and the
 *      Airtable Candidates record if they're already in it (by email, then name):
 *      Recruiter Summary, Raw Notes, Career Highlights and the rest.
 *   2. Asks Claude for an anonymised roster profile in the house style (two
 *      approved profiles as examples) plus the highlight-video fields, and a
 *      todo list of everything Andre should check.
 *   3. Writes <talent>/drafts/<id>.json (private, never committed). The dev
 *      server shows it at /line-up/<id> and /line-up/<id>/spec.
 *   4. Runs mf-video's draft-highlight.mjs for it, so talent2-<id>-4x5/9x16
 *      appear in Remotion Studio (Talent-v2-drafts, blocked until approved).
 *   5. Marks the application (data.draft) and tells Andre on Telegram.
 *
 * Never publishes anything: roster.ts, the live site and the candidate are
 * untouched. Approval stays Andre, then the candidate, then roster.ts.
 * <talent> = TALENT_DIR, default ../makersforge-new/talent (the private folder).
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TALENT = path.resolve(process.env.TALENT_DIR || path.join(ROOT, "..", "makersforge-new", "talent"));
const VIDEO = path.resolve(process.env.MF_VIDEO || path.join(ROOT, "..", "mf-video"));
const DRAFTS = path.join(TALENT, "drafts");
const args = process.argv.slice(2);
const DRY = args.includes("--dry");
const REDO = args.includes("--redo");
const NO_VIDEO = args.includes("--no-video");
const ONLY = args.includes("--only") ? args[args.indexOf("--only") + 1]?.toLowerCase() : null;
const MODEL = "claude-opus-5-5";

const SB = process.env.NEXT_PUBLIC_PORTAL_SUPABASE_URL;
const SB_KEY = process.env.PORTAL_SUPABASE_SERVICE_ROLE_KEY;
if (!SB || !SB_KEY) throw new Error("Needs NEXT_PUBLIC_PORTAL_SUPABASE_URL + PORTAL_SUPABASE_SERVICE_ROLE_KEY (mf-home/.env.local).");
const sbH = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
const AIRTABLE = "https://api.airtable.com/v0/appiOrvV9qd5G34az/tbliAUKvYvmeXj5yb"; // Candidates

/* ---------- sources ---------- */

async function applications() {
  const r = await fetch(`${SB}/rest/v1/talent_applications?status=eq.new&order=created_at.asc&select=id,created_at,email,name,discipline,data`, { headers: sbH });
  if (!r.ok) throw new Error(`talent_applications ${r.status} ${await r.text()}`);
  return (await r.json()).filter((a) => (REDO || !a.data?.draft) && (!ONLY || a.name.toLowerCase().includes(ONLY) || a.email.toLowerCase() === ONLY));
}

/** The CV as a PDF (base64), from the bucket or a local copy. Null when there isn't one we can read. */
async function cv(app, todo) {
  const name = app.data?.cv;
  if (!name) {
    todo.push("No CV on the application: drafted from the form (and Airtable, if any) only.");
    return null;
  }
  let buf = null;
  if (app.data.cvPath) {
    const r = await fetch(`${SB}/storage/v1/object/talent-cvs/${app.data.cvPath.split("/").map(encodeURIComponent).join("/")}`, { headers: sbH });
    if (r.ok) buf = Buffer.from(await r.arrayBuffer());
  }
  const local = path.join(TALENT, "cvs", name);
  if (!buf && fs.existsSync(local)) buf = fs.readFileSync(local);
  if (!buf) {
    todo.push(`CV "${name}" isn't stored (it came before CVs were kept): drop it from the application email into talent/cvs/ and re-run with --redo --only "${app.name}" for a fuller draft.`);
    return null;
  }
  if (!/\.pdf$/i.test(name) && buf.subarray(0, 4).toString() !== "%PDF") {
    todo.push(`CV "${name}" isn't a PDF, so it wasn't read. Save it as a PDF into talent/cvs/ and re-run with --redo.`);
    return null;
  }
  return buf.toString("base64");
}

const AT_SKIP = new Set(["Email", "Attachments", "Name", "Links", "Beta Signup", "Week Joined", "Week Metrics", "Date Joined", "Exchange Rate (to GBP)"]);
async function airtable(app) {
  if (!process.env.AIRTABLE_TOKEN) return null;
  const q = (s) => s.toLowerCase().replace(/'/g, "\\'");
  const last = app.name.trim().split(/\s+/).pop();
  const tries = [`LOWER({Email})='${q(app.email)}'`, `AND(FIND('${q(app.name.trim().split(/\s+/)[0])}', LOWER({Name})), FIND('${q(last)}', LOWER({Name})))`];
  for (const f of tries) {
    const r = await fetch(`${AIRTABLE}?filterByFormula=${encodeURIComponent(f)}&maxRecords=3`, { headers: { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` } });
    const d = await r.json().catch(() => ({}));
    const rec = d.records?.[0];
    if (rec) return Object.fromEntries(Object.entries(rec.fields).filter(([k, v]) => !AT_SKIP.has(k) && v !== "" && v != null));
  }
  return null;
}

/* ---------- ids ---------- */

/** Every codename in use anywhere (live, drafts, videos, the board), so a new one never clashes. */
function usedIds() {
  const files = [path.join(ROOT, "src", "data", "roster.ts"), path.join(VIDEO, "src", "highlights2.ts"), path.join(TALENT, "BOARD.md")];
  if (fs.existsSync(DRAFTS)) for (const f of fs.readdirSync(DRAFTS)) files.push(path.join(DRAFTS, f));
  const ids = new Set();
  for (const f of files) {
    if (!fs.existsSync(f)) continue;
    for (const m of fs.readFileSync(f, "utf8").matchAll(/\b([a-z]{2})[·-](\d{2})\b/g)) ids.add(`${m[1]}-${m[2]}`);
  }
  return ids;
}
function nextId(prefix, used) {
  for (let n = 1; n < 100; n++) {
    const id = `${prefix}-${String(n).padStart(2, "0")}`;
    if (!used.has(id)) return id;
  }
  throw new Error(`No free ${prefix} codename`);
}

/* ---------- the draft ---------- */

const { ROSTER } = await import(pathToFileURL(path.join(ROOT, "src", "data", "roster.ts")).href);
const rosterSrc = fs.readFileSync(path.join(ROOT, "src", "data", "roster.ts"), "utf8");
const profileType = rosterSrc.slice(rosterSrc.indexOf("export type Profile"), rosterSrc.indexOf("export const ROSTER"));
const EXAMPLES = ["ga-01", "ua-07", "gd-02"].map((id) => ROSTER.find((p) => p.id === id)).filter(Boolean);
let hlExample = null;
try {
  const { HIGHLIGHTS2 } = await import(pathToFileURL(path.join(VIDEO, "src", "highlights2.ts")).href);
  const h = HIGHLIGHTS2.find((x) => x.id === "gd-02" && !x.draft);
  if (h) hlExample = { bio: h.bio, stats: h.stats, genres: h.genres, list: h.list };
} catch {
  /* video repo optional */
}
const PREFIXES = "ua = UA and growth, ma = marketing artist, md = motion designer, cp = creative production, ga = game artist, gd = game designer, ge = game engineer (Unity etc.), ae = app engineer, pm = product and monetisation. You may introduce a new two-letter prefix when none fits (for example qa = quality assurance, mk = marketing, pd = producer, ld = leadership), and say so in todo.";

const SYSTEM = `You draft anonymised candidate profiles for the MakersForge Talent Directory (makersforge.gg/talent), a recruiter for mobile game and consumer app studios. Andre, the founder, reviews every draft, then the candidate approves it, before anything goes live. Your job is a draft he can approve with light edits.

Output ONE JSON object in a \`\`\`json block, nothing else after it:
{
  "prefix": "two-letter codename prefix",
  "profile": { every field of the Profile type except id and codename },
  "highlight": {
    "bio": [the profile's background line split into plain strings and 3 to 4 { "hi": "phrase" } highlights; joined together it must equal profile.background exactly],
    "stats": [exactly 3 of { "value": number, "prefix"?: "$|€|£|#", "suffix"?: "%|k|M|+|x", "label": "5 words or fewer" }],
    "genres": [6 to 9 short genre names they've worked on, most relevant first; fewer if that's all there is],
    "list": { "title": "Highlights", "items": [6 short lines, each a specific thing they did or own] }
  },
  "todo": ["each thing Andre must check, decide or ask the candidate, most important first"]
}

The Profile type (TypeScript):
${profileType}

House rules for the profile:
- Anonymise. Never name the person, their employers, games, clients, events or awards that would identify them. Describe them instead ("a top-grossing social casino publisher", "a leading casual puzzle studio", "a Polish mobile games publisher"). Countries, genres, engines and tools are fine.
- Only facts from the sources. Never invent numbers, titles, years or results. If sources disagree, use the more conservative one and add a todo. Don't overclaim.
- Keep it close to the candidate's own words: light edits only, rewritten for a prospective client reading it.
- Voice: plain British English, full sentences, commas and full stops. No dashes of any kind as punctuation (no em or en dashes, no spaced hyphens), no semicolons, no exclamation marks, no buzzwords.
- Pronouns: use the ones the sources use for them (a recruiter note may say he or she). If no source states one, write around pronouns or use they/them, never guess from the name, and add a todo to confirm.
- role: their real current or target title, cleaned up. background: one or two sentences, the hook. summary: a short paragraph. experience: 4 to 7 lines, most recent first, ending with "Earlier: ..." when there's a long tail. skills: 8 to 14 short items. motivations: one or two sentences from what they said they want next. recruiterNotes: 2 short points on why a studio should talk to them, from the sources only.
- location: { code: ISO 3166 alpha-2 lowercase, label: "City, Country" or "Country · Remote" as they gave it }.
- Availability: "Available now" -> available true. Employed but looking -> available false with notice (e.g. "1 month"). Not looking but open -> available false, no notice. availableFor from what they're open to ("Both" = both).
- Money: profiles store GBP. Exchange rates: 1 GBP = 1.18 EUR = 1.27 USD. salaryAnnual = their desired annual salary converted to GBP (round to the nearest 1,000), salaryAnnualMax if they gave a range; salaryAnnualLabel in THEIR currency, e.g. "€70,000 / year" or "€65,000 to €75,000 / year". rateMin = desired day rate in GBP (round to 10); a monthly figure for contract work is about 20 working days; dayRateLabel in their currency, e.g. "€450 / day". dayRateBand: 0 under £400 a day, 1 £400 to £599, 2 £600 and above. If they're open to contract but gave no rate, dayRateLabel "On request", rateMin 0, and a todo. If they gave no pay at all, todo.
- favourites: song as "Title (Artist)" when the artist is known, colour as they wrote it, colourHex a single hex that matches, game as written.
- Categories and tags: only values the type allows. industries "games" and/or "apps". Leave arrays empty rather than guessing.
- Remit: MakersForge only covers mobile games and mobile/consumer apps. If their experience is mostly PC, console, iGaming (real-money gambling) or B2B SaaS, still draft it, but make the first todo say so plainly.

House rules for the highlight video fields (Andre's standing feedback):
- bio: 3 to 4 highlighted phrases, never just 1. Highlight the identity ("Live-service game designer") and the main things they own or did ("owning events", "sole designer", "idle tycoon").
- stats: one big readable number and a label of 5 words or fewer. Prefer volume, ownership and scope facts (years in mobile, games shipped, team size led, events a year, days' notice). Avoid numbers that need context or could look weak to a studio (a bare retention or participation %), and anything that would identify the employer. Convert awkward figures (120k a day -> $3.6M monthly).
- list items: specific things from the sources, not what anyone in the role does. 6 lines, short.

todo: say exactly what to check, e.g. "Pay: they gave €5,000 a month gross, converted to €60,000 a year. Confirm.", "Two CV dates overlap; experience line 3 assumes the later role.", "Pronouns not stated."`;

function userContent(app, cvB64, at) {
  const form = { ...app.data };
  delete form.email;
  delete form.cv;
  delete form.cvPath;
  delete form.draft;
  delete form.consent;
  delete form.surveyConsent;
  const parts = [];
  if (cvB64) parts.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: cvB64 }, title: "Their CV" });
  parts.push({
    type: "text",
    text: [
      "Approved live profiles, for house style and level of detail (match these closely):",
      "```json\n" + JSON.stringify(EXAMPLES, null, 1) + "\n```",
      hlExample ? "A signed-off highlight video's fields, for style:\n```json\n" + JSON.stringify(hlExample, null, 1) + "\n```" : "",
      `Codename prefixes in use: ${PREFIXES}`,
      `Their /join application (${app.created_at.slice(0, 10)}), in their own words:\n` + "```json\n" + JSON.stringify(form, null, 1) + "\n```",
      at ? "Andre's Airtable record for them (his notes from an earlier call; Recruiter Summary is what he wrote for a client):\n```json\n" + JSON.stringify(at, null, 1) + "\n```" : "They are not in Airtable, so there are no call notes.",
      cvB64 ? "Their CV is attached above." : "No CV available.",
      "Draft the profile now.",
    ]
      .filter(Boolean)
      .join("\n\n"),
  });
  return parts;
}

function parse(text) {
  const m = text.match(/```json\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})\s*$/);
  if (!m) throw new Error("No JSON in the reply");
  const d = JSON.parse(m[1]);
  if (!/^[a-z]{2}$/.test(d.prefix || "")) throw new Error(`Bad prefix ${d.prefix}`);
  if (!d.profile?.role || !d.profile?.background || !d.profile?.location?.label) throw new Error("Profile is missing role, background or location");
  if (!Array.isArray(d.highlight?.bio) || !Array.isArray(d.highlight?.stats)) throw new Error("Highlight fields missing");
  const bioText = d.highlight.bio.map((x) => (typeof x === "string" ? x : x.hi)).join("");
  if (bioText !== d.profile.background) d.highlight.bio = [d.profile.background]; // draft-highlight would redo it anyway
  // House style: no dashes as punctuation
  const dash = JSON.stringify(d.profile).match(/[—–]| - /);
  if (dash) (d.todo ||= []).push(`A dash slipped into the copy ("${dash[0]}"): reword it.`);
  return d;
}

async function telegram(text) {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) return;
  await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
  }).catch(() => {});
}

/* ---------- run ---------- */

const apps = await applications();
if (!apps.length) {
  console.log("Talent intake: no new applications to draft.");
  process.exit(0);
}
console.log(`Talent intake: ${apps.length} to draft.`);
const client = new Anthropic();
const used = usedIds();
fs.mkdirSync(DRAFTS, { recursive: true });
const done = [];

for (const app of apps) {
  const todo = [];
  const at = await airtable(app);
  const cvB64 = await cv(app, todo);
  const src = [cvB64 && "CV", at && "Airtable notes", "form"].filter(Boolean).join(" + ");
  if (DRY) {
    console.log(`• ${app.name} (${app.data?.role}): would draft from ${src}.${todo.length ? ` ${todo.join(" ")}` : ""}`);
    continue;
  }
  let d;
  try {
    const msg = await client.messages
      .stream({ model: MODEL, max_tokens: 16000, thinking: { type: "adaptive" }, system: SYSTEM, messages: [{ role: "user", content: userContent(app, cvB64, at) }] })
      .finalMessage();
    d = parse(msg.content.filter((b) => b.type === "text").map((b) => b.text).join("\n"));
  } catch (e) {
    console.error(`✗ ${app.name}: ${e.message}`);
    process.exitCode = 1;
    continue;
  }
  const prev = REDO && app.data?.draft?.id;
  const id = prev || nextId(d.prefix, used);
  used.add(id);
  const profile = { id, codename: id.replace("-", "·"), ...d.profile };
  const record = {
    generated: new Date().toISOString(),
    application: app.id,
    candidate: { name: app.name, email: app.email },
    sources: src,
    airtable: !!at,
    profile,
    highlight: d.highlight,
    todo: [...(d.todo ?? []), ...todo],
  };
  fs.writeFileSync(path.join(DRAFTS, `${id}.json`), JSON.stringify(record, null, 2) + "\n");

  let video = "skipped (--no-video)";
  if (!NO_VIDEO && fs.existsSync(path.join(VIDEO, "scripts", "draft-highlight.mjs"))) {
    try {
      execFileSync(process.execPath, ["scripts/draft-highlight.mjs", id, ...(prev ? ["--reset"] : [])], { cwd: VIDEO, env: { ...process.env, MF_SITE: ROOT, TALENT_DIR: TALENT }, stdio: "pipe" });
      video = `talent2-${id}-4x5 / -9x16 in Studio (Talent-v2-drafts)`;
    } catch (e) {
      video = `failed: ${String(e.stderr || e.message).slice(0, 200)}`;
    }
  }

  await fetch(`${SB}/rest/v1/talent_applications?id=eq.${app.id}`, {
    method: "PATCH",
    headers: { ...sbH, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ data: { ...app.data, draft: { id, at: record.generated } } }),
  });
  done.push(`${profile.codename} ${profile.role} (${app.name.split(" ")[0]}): ${record.todo.length} to check`);
  console.log(`✓ ${app.name} → ${profile.codename}, ${profile.role} [from ${src}]`);
  console.log(`    Profile: http://localhost:3000/line-up/${id}   Video: ${video}`);
  for (const t of record.todo) console.log(`    - ${t}`);
}

if (done.length) await telegram(`📝 Talent drafts ready (${done.length}):\n${done.map((x) => `• ${x}`).join("\n")}\n\nReview on the dev server at /line-up/<id>, videos in Studio.`);
