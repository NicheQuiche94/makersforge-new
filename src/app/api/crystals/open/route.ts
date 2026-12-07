import { createAdminClient } from "@/lib/supabase/admin";
import { crystalCode, eventState, ipHash, ownCrystal, publicState, roll, type CrystalRow } from "@/lib/crystals";

/**
 * POST { t? } → opens a crystal, no email needed (Andre 2026-12-07: open
 * first, claim after). The roll happens here, once.
 *  - with t: their crystal (or a gifted one). Opening twice gives the same result.
 *  - without t: a new crystal, unless this network already has an unclaimed
 *    one (then that one comes back) or has opened MAX_PER_IP already.
 */
export const runtime = "nodejs";

export async function POST(req: Request) {
  const { t } = await req.json().catch(() => ({}));
  const db = createAdminClient();
  const state = eventState();
  if (state !== "live") return Response.json({ error: state === "before" ? "The crystals open on 12 December." : "The crystal event has finished." }, { status: 409 });
  const ip = ipHash(req);
  const c = await ownCrystal(db, req, t);
  if (!c) return Response.json({ error: "That crystal link isn't one of ours." }, { status: 404 });
  if (c.opened_at) return Response.json(await publicState(db, c));

  const gbp = await roll(db);
  const { data: opened } = await db
    .from("crystals")
    .update({ opened_at: new Date().toISOString(), gbp, code: crystalCode(), ip_hash: c.ip_hash ?? ip })
    .eq("id", c.id)
    .is("opened_at", null)
    .select("*")
    .maybeSingle();
  const row = (opened ?? (await db.from("crystals").select("*").eq("id", c.id).single()).data) as CrystalRow;
  return Response.json(await publicState(db, row));
}
