import { createAdminClient } from "@/lib/supabase/admin";
import { domainOf, eventId, giftSlots, giftTargetError, ownCrystal } from "@/lib/crystals";
import { toAndre } from "@/lib/chat/telegram";

/**
 * Before launch (Andre 2026-12-07).
 *  POST { email } → on the list for the launch email (Friday 11 Dec, 9am UK).
 *  POST { email, from, gifts: [up to 3 emails] } → pre-gifts too: their own
 *  crystal is made now and kept with their sign-up, and each gift waits for
 *  the launch job, which emails it at 9am Friday. Claims power up their crystal.
 */
export const runtime = "nodejs";
const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const d = await req.json().catch(() => ({}));
  if (d.website) return Response.json({ ok: true }); // bots
  const email = String(d.email || "").trim().toLowerCase().slice(0, 200);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad("Please check your email address.");
  const db = createAdminClient();
  const { error } = await db.from("crystal_waitlist").upsert({ email, event: eventId() }, { onConflict: "email", ignoreDuplicates: true });
  if (error) return bad("That didn't go through. Please try again.", 500);

  const gifts = (Array.isArray(d.gifts) ? d.gifts : []).map((x: unknown) => String(x || "").trim().toLowerCase().slice(0, 200)).filter(Boolean);
  if (!gifts.length) return Response.json({ ok: true });
  const from = String(d.from || "").trim().slice(0, 80);
  if (!from) return bad("Add your name or studio, so they know who it's from.");
  if (new Set(gifts.map(domainOf)).size < gifts.length) return bad("One gift per studio, please. Two of those emails are at the same studio.");

  // Their own crystal: the one kept with their sign-up, else theirs on this device, else a new one.
  const { data: row } = await db.from("crystal_waitlist").select("crystal_token").eq("email", email).maybeSingle();
  const c = await ownCrystal(db, req, row?.crystal_token || d.t || null);
  if (!c) return bad("That didn't go through. Please try again.", 500);
  // Pre-gifts fill their three fixed gift slots (Andre 2026-12-09), the same ones the page shows.
  const free = (await giftSlots(db, c.id)).filter((g) => !g.to_email && !g.opened_by);
  const room = free.length;
  if (gifts.length > room) return bad(room ? `You've got ${room} gifting ${room === 1 ? "crystal" : "crystals"} left.` : "You've sent all your gifting crystals.");
  for (const g of gifts) {
    const why = await giftTargetError(db, g, domainOf(email));
    if (why) return bad(why);
  }
  for (const [i, g] of gifts.entries()) {
    const { error: e } = await db.from("crystal_gifts").update({ to_email: g, to_domain: domainOf(g), from_name: from, send_at_launch: true }).eq("id", free[i].id);
    if (e) return bad("That didn't go through. Please try again.", 500);
  }
  await db.from("crystal_waitlist").update({ crystal_token: c.token }).eq("email", email);
  await toAndre(`💎 Pre-gift: ${from} (${email}) lined up ${gifts.length} ${gifts.length === 1 ? "crystal" : "crystals"} for launch: ${gifts.join(", ")}`).catch(() => {});
  return Response.json({ ok: true, token: c.token, giftsLeft: room - gifts.length });
}
