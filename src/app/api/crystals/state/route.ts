import { createAdminClient } from "@/lib/supabase/admin";
import { newToken, publicState, type CrystalRow, eventId } from "@/lib/crystals";

/**
 * GET ?t=token → the crystal's state (opened, reward, gifts).
 * GET ?g=giftToken → accepts a gift: makes (or finds) the crystal for the
 * recipient's studio, marks who sent it, and returns its token.
 */
export const runtime = "nodejs";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const db = createAdminClient();
  let token = q.get("t") || "";
  const g = q.get("g");
  if (g) {
    const { data: gift } = await db.from("crystal_gifts").select("id, from_id, to_email, to_domain").eq("token", g).maybeSingle();
    if (!gift) return Response.json({ error: "That gift link isn't one of ours." }, { status: 404 });
    const { data: had } = await db.from("crystals").select("id, token, opened_at, gift_from").eq("event", eventId()).eq("domain", gift.to_domain).maybeSingle();
    if (had) {
      token = had.token;
      if (!had.opened_at && !had.gift_from) await db.from("crystals").update({ gift_from: gift.from_id }).eq("id", had.id);
    } else {
      token = newToken();
      const { error } = await db.from("crystals").insert({ event: eventId(), email: gift.to_email, domain: gift.to_domain, studio: null, token, gift_from: gift.from_id });
      if (error) {
        const { data: again } = await db.from("crystals").select("token").eq("event", eventId()).eq("domain", gift.to_domain).maybeSingle();
        if (!again) throw error;
        token = again.token;
      }
    }
  }
  if (!token) return Response.json({ error: "Missing crystal." }, { status: 400 });
  const { data: c } = await db.from("crystals").select("*").eq("token", token).maybeSingle();
  if (!c) return Response.json({ error: "That crystal link isn't one of ours." }, { status: 404 });
  return Response.json({ token, ...(await publicState(db, c as CrystalRow)) }, { headers: { "Cache-Control": "no-store" } });
}
