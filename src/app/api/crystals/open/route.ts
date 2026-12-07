import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_PER_IP, guardRerolls, crystalCode, eventId, eventState, ipHash, newToken, publicState, roll, type CrystalRow } from "@/lib/crystals";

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

  let c: CrystalRow | null = null;
  if (t) {
    const { data } = await db.from("crystals").select("*").eq("token", String(t)).maybeSingle();
    if (!data) return Response.json({ error: "That crystal link isn't one of ours." }, { status: 404 });
    c = data as CrystalRow;
  } else {
    const { data: mine } = guardRerolls()
      ? await db.from("crystals").select("*").eq("event", eventId()).eq("ip_hash", ip).is("gift_from", null).order("created_at", { ascending: false })
      : { data: [] as CrystalRow[] };
    const open = (mine ?? []).find((x) => !x.claimed_at);
    if (open) c = open as CrystalRow;
    else if ((mine?.length ?? 0) >= MAX_PER_IP) c = mine![0] as CrystalRow;
    else {
      const { data, error } = await db.from("crystals").insert({ event: eventId(), token: newToken(), ip_hash: ip }).select("*").single();
      if (error) throw error;
      c = data as CrystalRow;
    }
  }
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
