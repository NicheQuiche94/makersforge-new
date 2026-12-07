/**
 * The crystal opening event (Andre 2026-12-07). Every mobile game studio gets
 * two crystals: one to open, one to gift to another studio. Opening rolls a
 * fixed £ amount off a hire, on the server, by the published drop table, with
 * the top prizes capped for the event. When a gifted crystal is opened, the
 * gifter's own reward powers up. Rewards are reserved on opening and only
 * work once Andre has approved the studio (a signed link sent to his
 * Telegram), as the event is for mobile game studios new to MakersForge.
 *
 * One crystal per studio, by company email domain. Tables: crystals,
 * crystal_gifts (Supabase makersforge-portal, service role only).
 * Reskinnable later (Easter, the anniversary): change EVENT.
 */
import { createHmac, randomBytes, randomInt } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { DROPS, EVENT } from "@/lib/crystalEvent";
export { DROPS, EVENT, gbpText } from "@/lib/crystalEvent";

/** Previews and local builds share the live database, so their crystals sit in a separate test event (own caps, codes refused on the live site). */
export const eventId = () => (process.env.VERCEL_ENV === "production" ? EVENT.id : `${EVENT.id}-test`);

/** Live on the real site only between the dates. Previews and local builds are always open. */
export function eventState(now = Date.now()): "before" | "live" | "after" {
  if (process.env.VERCEL_ENV !== "production") return "live";
  if (now < Date.parse(EVENT.start)) return "before";
  return now < Date.parse(EVENT.end) ? "live" : "after";
}

export const newToken = () => randomBytes(18).toString("base64url");

const secret = () => process.env.GIFT_SECRET || process.env.PORTAL_SUPABASE_SERVICE_ROLE_KEY || "mf";
export const sign = (s: string) => createHmac("sha256", secret()).update(`crystal:${s}`).digest("base64url").slice(0, 24);

export function crystalCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return `CRYSTAL-${Array.from({ length: 6 }, () => A[randomInt(A.length)]).join("")}`;
}
export const isCrystalCode = (c: string) => /^CRYSTAL-[A-Z0-9]{6}$/.test(c);

/** Roll on the server: the drop table, then down a step while a prize is at its cap. */
export async function roll(db: SupabaseClient): Promise<number> {
  const n = randomInt(1000);
  let acc = 0;
  let i = DROPS.findIndex((d) => (acc += d.per1000) > n);
  if (i < 0) i = 0;
  for (; i > 0; i--) {
    const d = DROPS[i];
    if (!d.cap) break;
    const { count } = await db.from("crystals").select("id", { count: "exact", head: true }).eq("event", eventId()).eq("gbp", d.gbp);
    if ((count ?? 0) < d.cap) break;
  }
  return DROPS[i].gbp;
}

export const domainOf = (email: string) => email.split("@")[1]?.toLowerCase().trim() ?? "";

export type CrystalRow = {
  id: string;
  email: string;
  domain: string;
  studio: string | null;
  token: string;
  gift_from: string | null;
  opened_at: string | null;
  gbp: number | null;
  power_up: number;
  code: string | null;
  status: "pending" | "approved" | "declined";
  used_at: string | null;
};

/** What the page is allowed to see about a crystal. The code only once approved. */
export async function publicState(db: SupabaseClient, c: CrystalRow) {
  const { data: gifts } = await db.from("crystal_gifts").select("to_email, opened_by").eq("from_id", c.id);
  let giftedBy: string | null = null;
  if (c.gift_from) {
    const { data: g } = await db.from("crystals").select("studio, domain").eq("id", c.gift_from).maybeSingle();
    giftedBy = g?.studio || g?.domain || null;
  }
  return {
    studio: c.studio || c.domain,
    opened: !!c.opened_at,
    gbp: c.gbp,
    powerUp: c.power_up,
    total: (c.gbp ?? 0) + c.power_up,
    status: c.status,
    code: c.status === "approved" ? c.code : null,
    used: !!c.used_at,
    giftedBy,
    giftsLeft: Math.max(0, EVENT.giftsEach - (gifts?.length ?? 0)),
    gifts: (gifts ?? []).map((g) => ({ to: g.to_email as string, opened: !!g.opened_by })),
    useBy: EVENT.useBy,
  };
}

export type CrystalCheck = { ok: true; gbp: number; code: string; expiresAt: string } | { ok: false; error: string };

/** A crystal code at booking: approved, not used, before the use-by day. */
export async function checkCrystalCode(db: SupabaseClient, code: string): Promise<CrystalCheck> {
  const { data: c } = await db.from("crystals").select("gbp, power_up, status, used_at, event").eq("code", code).maybeSingle();
  if (!c || !c.gbp || c.event !== eventId()) return { ok: false, error: "That code isn't one of ours." };
  if (c.used_at) return { ok: false, error: "That code has already been used." };
  if (c.status !== "approved") return { ok: false, error: "That reward is still being confirmed. We'll email you as soon as it's ready." };
  const expires = Date.parse(`${EVENT.useBy}T23:59:59Z`);
  if (Date.now() > expires) return { ok: false, error: "That reward has expired." };
  return { ok: true, gbp: c.gbp + (c.power_up ?? 0), code, expiresAt: new Date(expires).toISOString() };
}

export async function claimCrystalCode(db: SupabaseClient, code: string, bookingId: string) {
  const { data } = await db.from("crystals").update({ used_at: new Date().toISOString(), booking_id: bookingId }).eq("code", code).is("used_at", null).select("id");
  return !!data?.length;
}

