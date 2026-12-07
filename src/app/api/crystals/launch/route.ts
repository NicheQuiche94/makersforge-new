import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT, eventId } from "@/lib/crystals";
import { sendGiftInvite, sendLaunch } from "@/lib/crystalMail";
import { toAndre } from "@/lib/chat/telegram";

/**
 * The launch email to everyone on the waitlist. Run by Vercel Cron at 9am UK
 * on Friday 11 Dec (vercel.json), with CRON_SECRET. Safe to run again: each
 * person is emailed once, and never before the event opens or if they've
 * unsubscribed.
 */
export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}` || !process.env.CRON_SECRET) return new Response("Unauthorised", { status: 401 });
  if (Date.now() < Date.parse(EVENT.start)) return Response.json({ ok: false, why: "not open yet" });
  const db = createAdminClient();
  const { data: list } = await db.from("crystal_waitlist").select("email, crystal_token").eq("event", eventId()).is("notified_at", null).limit(2000);
  const { data: blocked } = await db.from("email_suppressions").select("email");
  const skip = new Set((blocked ?? []).map((b) => (b.email as string).toLowerCase()));
  let sent = 0;
  for (const { email, crystal_token } of list ?? []) {
    if (!skip.has(email)) {
      const r = await sendLaunch(email, crystal_token).catch(() => null);
      if (!r) continue;
      sent++;
      await new Promise((ok) => setTimeout(ok, 120)); // stay under Resend's rate limit
    }
    await db.from("crystal_waitlist").update({ notified_at: new Date().toISOString() }).eq("email", email);
  }
  // Gifts lined up before launch go out now.
  // Only gifts from this event's crystals (a preview's test gifts never go out from the live site).
  const { data: waitingAll } = await db.from("crystal_gifts").select("id, from_id, to_email, token, from_name").eq("send_at_launch", true).is("sent_at", null).limit(2000);
  const fromIds = [...new Set((waitingAll ?? []).map((g) => g.from_id as string))];
  const { data: ours } = fromIds.length ? await db.from("crystals").select("id").eq("event", eventId()).in("id", fromIds) : { data: [] };
  const live = new Set((ours ?? []).map((c) => c.id as string));
  const waiting = (waitingAll ?? []).filter((g) => live.has(g.from_id as string));
  let gifted = 0;
  for (const g of waiting ?? []) {
    if (g.to_email && !skip.has(g.to_email)) {
      const r = await sendGiftInvite(g.to_email, g.from_name || "A mobile game studio", g.token).catch(() => null);
      if (!r) continue;
      gifted++;
      await new Promise((ok) => setTimeout(ok, 120));
    }
    await db.from("crystal_gifts").update({ sent_at: new Date().toISOString() }).eq("id", g.id);
  }
  await toAndre(`💎 The 12 Days of Crystals is live. Launch email sent to ${sent} ${sent === 1 ? "person" : "people"}, and ${gifted} pre-gifted ${gifted === 1 ? "crystal" : "crystals"} sent.`).catch(() => {});
  return Response.json({ ok: true, sent, gifted });
}
