/**
 * The crystal opening event (Andre 2026-12-07). Every mobile game studio gets
 * two crystals: one to open, one to gift to another studio.
 *
 * Open first, claim after (Andre 2026-12-07, so more people open): anyone can
 * open a crystal straight away, and the roll happens here on the server, by
 * the published drop table with the top prizes capped. Then they claim it
 * with a work email. One claim per studio (email domain). A claimed reward is
 * reserved until Andre approves the studio from Telegram (signed links). When
 * a gifted crystal is claimed, the gifter's reward powers up.
 *
 * No email before opening means people could reload to fish for a big prize,
 * so the same browser (token) or network (hashed IP) gets its crystal back,
 * at most MAX_PER_IP crystals per network, and Andre sees the count. Tables: crystals,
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

/** Crystals one network can open in the event (an office of one studio shares a network, and shares one crystal). */
export const MAX_PER_IP = 3;
/** The reroll guard runs on the live site only, so Andre can spin again and again on a preview. */
export const guardRerolls = () => process.env.VERCEL_ENV === "production";
export function ipHash(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  return createHmac("sha256", secret()).update(`ip:${eventId()}:${ip}`).digest("base64url").slice(0, 22);
}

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
    // Claimed ones count, and unclaimed ones from the last day (so a won prize is held while they claim it).
    const day = new Date(Date.now() - 86_400_000).toISOString();
    const { count } = await db.from("crystals").select("id", { count: "exact", head: true }).eq("event", eventId()).eq("gbp", d.gbp).or(`claimed_at.not.is.null,opened_at.gt.${day}`);
    if ((count ?? 0) < d.cap) break;
  }
  return DROPS[i].gbp;
}

export const domainOf = (email: string) => email.split("@")[1]?.toLowerCase().trim() ?? "";

export type CrystalRow = {
  id: string;
  email: string | null;
  domain: string | null;
  claimed_at: string | null;
  ip_hash: string | null;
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

/**
 * Every crystal's three gift links (Andre 2026-12-09): made once and kept, so copying one doesn't use
 * it up and they're always there to find again. A gift only counts as gone once another studio claims
 * it. Emailing a gift fills the next slot nobody has been sent or opened. Oldest first.
 */
export type GiftSlot = { id: string; token: string; to_email: string | null; opened_by: string | null; from_name: string | null };
export async function giftSlots(db: SupabaseClient, crystalId: string): Promise<GiftSlot[]> {
  const read = async () => (await db.from("crystal_gifts").select("id, token, to_email, opened_by, from_name").eq("from_id", crystalId).order("created_at", { ascending: true })).data ?? [];
  let rows = await read();
  const missing = EVENT.giftsEach - rows.length;
  if (missing > 0) {
    await db.from("crystal_gifts").insert(Array.from({ length: missing }, () => ({ from_id: crystalId, token: newToken() })));
    rows = await read();
  }
  return rows as GiftSlot[];
}
/** The next slot free to email: not emailed, not opened by anyone yet. */
export const freeSlot = (slots: GiftSlot[]) => slots.find((g) => !g.to_email && !g.opened_by) ?? null;

/** What the page is allowed to see about a crystal. The code only once approved. */
export async function publicState(db: SupabaseClient, c: CrystalRow) {
  // The MakersForge house crystal sends personal invites, not gifts: no slots for it.
  const gifts = c.domain === "makersforge.gg" ? [] : await giftSlots(db, c.id);
  const ids = (gifts ?? []).map((g) => g.opened_by).filter(Boolean) as string[];
  const { data: theirs } = ids.length ? await db.from("crystals").select("id, claimed_at").in("id", ids) : { data: [] };
  const claimed = new Set((theirs ?? []).filter((x) => x.claimed_at).map((x) => x.id));
  let giftedBy: string | null = null;
  let prefill: string | null = null;
  if (c.gift_from) {
    const { data: g } = await db.from("crystals").select("studio, domain").eq("id", c.gift_from).maybeSingle();
    giftedBy = g?.studio || g?.domain || null;
    const { data: gift } = await db.from("crystal_gifts").select("to_email, from_name").eq("opened_by", c.id).maybeSingle();
    prefill = gift?.to_email ?? null;
    giftedBy = gift?.from_name || giftedBy;
  }
  return {
    token: c.token,
    studio: c.studio || c.domain,
    opened: !!c.opened_at,
    claimed: !!c.claimed_at,
    prefill,
    gbp: c.gbp,
    powerUp: c.power_up,
    total: (c.gbp ?? 0) + c.power_up,
    status: c.status,
    code: c.status === "approved" ? c.code : null,
    used: !!c.used_at,
    giftedBy,
    // Left = not yet claimed by another studio (copying a link doesn't use one up)
    giftsLeft: Math.max(0, EVENT.giftsEach - gifts.filter((g) => g.opened_by && claimed.has(g.opened_by)).length),
    gifts: gifts.map((g) => ({ token: g.token, to: g.to_email, opened: !!g.opened_by, claimed: !!g.opened_by && claimed.has(g.opened_by) })),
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


/**
 * This visitor's own crystal, opened or not: by token, else (live site) the
 * unclaimed one their network already has, else a new one. MAX_PER_IP caps
 * new ones per network on the live site.
 */
export async function ownCrystal(db: SupabaseClient, req: Request, t?: string | null): Promise<CrystalRow | null> {
  if (t) {
    const { data } = await db.from("crystals").select("*").eq("token", String(t)).maybeSingle();
    return (data as CrystalRow) ?? null;
  }
  const ip = ipHash(req);
  if (guardRerolls()) {
    const { data: mine } = await db.from("crystals").select("*").eq("event", eventId()).eq("ip_hash", ip).is("gift_from", null).order("created_at", { ascending: false });
    const open = (mine ?? []).find((x) => !x.claimed_at);
    if (open) return open as CrystalRow;
    if ((mine?.length ?? 0) >= MAX_PER_IP) return mine![0] as CrystalRow;
  }
  const { data, error } = await db.from("crystals").insert({ event: eventId(), token: newToken(), ip_hash: ip }).select("*").single();
  if (error) throw error;
  return data as CrystalRow;
}

/**
 * Can this email take a gifting crystal? Work email, another studio than the
 * sender's, not a past client, not unsubscribed, and that studio hasn't
 * claimed or been sent one already. Null when it can; else the reason.
 */
export async function giftTargetError(db: SupabaseClient, email: string, senderDomain: string | null): Promise<string | null> {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || /@(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|aol|proton|protonmail|gmx|mail)\./i.test(email))
    return `${email}: please use their work email, so it goes to the right studio.`;
  const domain = domainOf(email);
  if (senderDomain && domain === senderDomain) return `${email} is at your studio. Gifts are for other studios.`;
  const { data: theirs } = await db.from("crystals").select("id").eq("event", eventId()).eq("domain", domain).limit(1);
  if (theirs?.length) return `${email}: that studio has claimed its crystal already.`;
  const { data: sent } = await db.from("crystal_gifts").select("id").eq("to_domain", domain).limit(1);
  if (sent?.length) return `${email}: someone has already sent that studio a crystal.`;
  const { data: blocked } = await db.from("email_suppressions").select("email").eq("email", email).maybeSingle();
  if (blocked) return `We can't email ${email}. Try someone else at their studio.`;
  const { data: client } = await db.from("client_users").select("id").ilike("email", `%@${domain}`).limit(1);
  if (client?.length) return `${email}: that studio has hired with us before, so it can't take a crystal.`;
  return null;
}
