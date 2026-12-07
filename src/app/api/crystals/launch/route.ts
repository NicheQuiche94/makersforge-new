import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT } from "@/lib/crystals";
import { sendLaunch } from "@/lib/crystalMail";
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
  const { data: list } = await db.from("crystal_waitlist").select("email").eq("event", EVENT.id).is("notified_at", null).limit(2000);
  const { data: blocked } = await db.from("email_suppressions").select("email");
  const skip = new Set((blocked ?? []).map((b) => (b.email as string).toLowerCase()));
  let sent = 0;
  for (const { email } of list ?? []) {
    if (!skip.has(email)) {
      const r = await sendLaunch(email).catch(() => null);
      if (!r) continue;
      sent++;
      await new Promise((ok) => setTimeout(ok, 120)); // stay under Resend's rate limit
    }
    await db.from("crystal_waitlist").update({ notified_at: new Date().toISOString() }).eq("email", email);
  }
  await toAndre(`💎 The 12 Days of Crystals is live. Launch email sent to ${sent} ${sent === 1 ? "person" : "people"}.`).catch(() => {});
  return Response.json({ ok: true, sent });
}
