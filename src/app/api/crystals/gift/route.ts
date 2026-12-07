import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT, domainOf, eventState, giftTargetError, newToken, ownCrystal, publicState, type CrystalRow } from "@/lib/crystals";
import { giftUrl, sendGiftInvite } from "@/lib/crystalMail";

/**
 * POST { t?, from?, email? | link: true } → the visitor's gift crystal, sent
 * to someone at another studio by email, or as a link to copy and share.
 * Works before they've opened their own (Andre 2026-12-07: gifting is as
 * much the point as opening). Their power-up lands on their own crystal.
 */
export const runtime = "nodejs";
const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const d = await req.json().catch(() => ({}));
  if (d.website) return Response.json({ ok: true }); // bots
  if (eventState() !== "live") return bad("The crystal event isn't running right now.", 409);
  const db = createAdminClient();
  const c = await ownCrystal(db, req, d.t);
  if (!c) return bad("That crystal link isn't one of ours.", 404);
  const { count } = await db.from("crystal_gifts").select("id", { count: "exact", head: true }).eq("from_id", c.id);
  if ((count ?? 0) >= EVENT.giftsEach) return bad("You've sent your gift crystal already.");
  const from = String(d.from || "").trim().slice(0, 80) || c.studio || null;

  let email: string | null = null;
  let domain: string | null = null;
  if (!d.link) {
    email = String(d.email || "").trim().toLowerCase().slice(0, 200);
    if (!from) return bad("Add your name or studio, so they know who it's from.");
    const why = await giftTargetError(db, email, c.domain);
    if (why) return bad(why);
    domain = domainOf(email);
  }

  const origin = new URL(req.url).origin;
  const token = newToken();
  const { error } = await db.from("crystal_gifts").insert({ from_id: c.id, to_email: email, to_domain: domain, token, from_name: from });
  if (error) throw error;
  if (email) await sendGiftInvite(email, from!, token, origin);
  return Response.json({ ...(await publicState(db, c as CrystalRow)), giftLink: giftUrl(token, origin) });
}
