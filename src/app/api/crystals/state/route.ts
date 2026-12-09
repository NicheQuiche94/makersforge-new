import { createAdminClient } from "@/lib/supabase/admin";
import { eventId, newToken, publicState, type CrystalRow } from "@/lib/crystals";
import { toAndre } from "@/lib/chat/telegram";

/**
 * GET ?t=token → the crystal's state (opened, claimed, reward, gifts).
 * GET ?g=giftToken → a gift link: makes the recipient's crystal (once) and
 * returns it, ready to open.
 */
export const runtime = "nodejs";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const db = createAdminClient();
  let token = q.get("t") || "";
  const g = q.get("g");
  if (g) {
    const { data: gift } = await db.from("crystal_gifts").select("id, from_id, opened_by, slug, studio, to_name, views, first_viewed_at").eq("token", g).maybeSingle();
    if (!gift) return Response.json({ error: "That gift link isn't one of ours." }, { status: 404 });
    // A personal page (Andre 2026-12-09): count the visit, and tell Andre the first time they look.
    if (gift.slug) {
      const first = !gift.first_viewed_at;
      await db.from("crystal_gifts").update({ views: (gift.views ?? 0) + 1, ...(first ? { first_viewed_at: new Date().toISOString() } : {}) }).eq("id", gift.id);
      if (first) await toAndre(`👀 ${gift.studio}${gift.to_name ? ` (${gift.to_name})` : ""} just opened their crystal page.`).catch(() => {});
    }
    if (gift.opened_by) {
      const { data: c } = await db.from("crystals").select("token").eq("id", gift.opened_by).maybeSingle();
      token = c?.token ?? "";
    } else {
      token = newToken();
      const { data: c, error } = await db.from("crystals").insert({ event: eventId(), token, gift_from: gift.from_id }).select("id").single();
      if (error) throw error;
      await db.from("crystal_gifts").update({ opened_by: c.id }).eq("id", gift.id);
    }
  }
  if (!token) return Response.json({ error: "Missing crystal." }, { status: 400 });
  const { data: c } = await db.from("crystals").select("*").eq("token", token).maybeSingle();
  if (!c) return Response.json({ error: "That crystal link isn't one of ours." }, { status: 404 });
  return Response.json(await publicState(db, c as CrystalRow), { headers: { "Cache-Control": "no-store" } });
}
