import { createAdminClient } from "@/lib/supabase/admin";
import { domainOf, eventState, freeSlot, giftSlots, giftTargetError, ownCrystal, publicState, type CrystalRow } from "@/lib/crystals";
import { sendGiftInvite } from "@/lib/crystalMail";

/**
 * POST { t?, from?, email? | link: true } → the visitor's gifting crystals.
 *
 * Every crystal has three fixed gift links (Andre 2026-12-09): copying one doesn't use it up, and a
 * gift only counts once another studio claims it. `email` sends the next free slot to someone at
 * another studio; `link` just returns the state (the slots and their links) and records who they're
 * from. Works before they've opened their own (Andre 2026-12-07: gifting is as much the point as
 * opening). Their power-up lands on their own crystal.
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
  const from = String(d.from || "").trim().slice(0, 80) || c.studio || null;
  const slots = await giftSlots(db, c.id);

  // Who it's from, on every gift nobody has opened yet, so a shared link says "A gift from …"
  if (from) await db.from("crystal_gifts").update({ from_name: from }).eq("from_id", c.id).is("opened_by", null);

  if (!d.link) {
    const email = String(d.email || "").trim().toLowerCase().slice(0, 200);
    if (!from) return bad("Add your name or studio, so they know who it's from.");
    const slot = freeSlot(slots);
    if (!slot) return bad("All three of your gifting crystals are out. Copy one of the links below to send it again.");
    const why = await giftTargetError(db, email, c.domain);
    if (why) return bad(why);
    await db.from("crystal_gifts").update({ to_email: email, to_domain: domainOf(email), from_name: from }).eq("id", slot.id);
    await sendGiftInvite(email, from, slot.token, new URL(req.url).origin);
  }
  return Response.json(await publicState(db, c as CrystalRow));
}
