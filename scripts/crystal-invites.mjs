#!/usr/bin/env node
/**
 * Personal crystal pages (Andre 2026-12-09): turn a list of studios into personal
 * links, makersforge.gg/12-days-of-crystals/<slug>. Each is a gift from the
 * MakersForge house crystal, with the studio's details (see src/lib/crystalInvites.ts).
 *
 *   node --env-file=.env.local scripts/crystal-invites.mjs <studios.json> [--event xmas26-test] [--dry]
 *
 * studios.json (kept outside the repo, it holds contact details):
 *   [{ "studio": "Kabam", "domain": "kabam.com", "name": "Sarah Lee", "email": "sarah@kabam.com",
 *      "logo_url": "https://…", "note": "Andre's line", "source": "personal-30" }]
 * Re-running updates a studio's row (matched on domain) and keeps its link.
 * Default event: xmas26-test (preview). Pass --event xmas26 for the live site.
 */
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const event = args.includes("--event") ? args[args.indexOf("--event") + 1] : "xmas26-test";
const dry = args.includes("--dry");
if (!file) throw new Error("usage: crystal-invites.mjs <studios.json> [--event xmas26] [--dry]");
const SITE = event === "xmas26" ? "https://www.makersforge.gg" : process.env.PREVIEW_URL || "http://localhost:3400";

const db = createClient(process.env.NEXT_PUBLIC_PORTAL_SUPABASE_URL, process.env.PORTAL_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data: house } = await db.from("crystals").select("id").eq("event", event).eq("domain", "makersforge.gg").maybeSingle();
if (!house) throw new Error(`No MakersForge house crystal in ${event}`);

const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 40);
const studios = JSON.parse(fs.readFileSync(file, "utf8"));
const out = [];
for (const s of studios) {
  const domain = (s.domain || s.email?.split("@")[1] || "").toLowerCase();
  if (!s.studio || !domain) {
    console.warn("skip (needs studio + domain):", s.studio || s);
    continue;
  }
  const fields = { studio: s.studio, to_name: s.name || null, to_email: s.email || null, to_domain: domain, logo_url: s.logo_url || null, note: s.note || null, source: s.source || "personal", from_name: "MakersForge", send_at_launch: false };
  const { data: existing } = await db.from("crystal_gifts").select("id, slug").eq("from_id", house.id).eq("to_domain", domain).maybeSingle();
  let slug = existing?.slug;
  if (dry) {
    out.push({ studio: s.studio, url: slug ? `${SITE}/12-days-of-crystals/${slug}` : "(new)" });
    continue;
  }
  if (existing) {
    await db.from("crystal_gifts").update(fields).eq("id", existing.id);
  } else {
    slug = `${slugify(s.studio)}-${randomBytes(2).toString("hex").slice(0, 3)}`;
    const { error } = await db.from("crystal_gifts").insert({ ...fields, from_id: house.id, slug, token: randomBytes(18).toString("base64url") });
    if (error) throw new Error(`${s.studio}: ${error.message}`);
  }
  out.push({ studio: s.studio, name: s.name || "", url: `${SITE}/12-days-of-crystals/${slug}` });
}
console.table(out);
