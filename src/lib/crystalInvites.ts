/**
 * Personal crystal pages (Andre 2026-12-09): hand-picked studios get their own
 * page at /12-days-of-crystals/<slug>, "Welcome, Kabam.", with their contact's
 * first name, their logo, a line from Andre and a gift tag on the crystal.
 *
 * Each invite is a crystal_gifts row from the MakersForge house crystal
 * (domain makersforge.gg in this event), so it rides the gift flow: the page
 * opens the gift link, which makes the studio's own crystal, and they still
 * claim with a work email (one per studio, domain-locked by the normal rules).
 * Rows are added with scripts/crystal-invites.mjs.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { eventId } from "@/lib/crystals";

export type Invite = { slug: string; studio: string; firstName: string | null; logo: string | null; note: string | null; token: string };

export async function getInvite(db: SupabaseClient, slug: string): Promise<Invite | null> {
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return null;
  const { data: g } = await db.from("crystal_gifts").select("slug, studio, to_name, logo_url, note, token, from_id").eq("slug", slug).maybeSingle();
  if (!g?.studio) return null;
  // Only this event's invites (a preview never shows a live studio's page, and the other way round).
  const { data: from } = await db.from("crystals").select("event").eq("id", g.from_id).maybeSingle();
  if (from?.event !== eventId()) return null;
  return { slug: g.slug, studio: g.studio, firstName: (g.to_name || "").trim().split(/\s+/)[0] || null, logo: g.logo_url, note: g.note, token: g.token };
}
