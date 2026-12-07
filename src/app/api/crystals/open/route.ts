import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT, crystalCode, eventState, gbpText, publicState, roll, sign, type CrystalRow } from "@/lib/crystals";
import { sendPowerUp } from "@/lib/crystalMail";
import { toAndre } from "@/lib/chat/telegram";

/**
 * POST { t } → opens the crystal: the roll happens here, once. Opening twice
 * returns the same result. The reward is reserved until Andre approves the
 * studio from the Telegram message.
 */
export const runtime = "nodejs";
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.makersforge.gg";

export async function POST(req: Request) {
  const { t } = await req.json().catch(() => ({}));
  const db = createAdminClient();
  const { data: c } = await db.from("crystals").select("*").eq("token", String(t || "")).maybeSingle();
  if (!c) return Response.json({ error: "That crystal link isn't one of ours." }, { status: 404 });
  if (c.opened_at) return Response.json(await publicState(db, c as CrystalRow));
  if (eventState() !== "live") return Response.json({ error: "The crystal event isn't running right now." }, { status: 409 });

  const gbp = await roll(db);
  const code = crystalCode();
  const { data: opened } = await db
    .from("crystals")
    .update({ opened_at: new Date().toISOString(), gbp, code })
    .eq("id", c.id)
    .is("opened_at", null)
    .select("*")
    .maybeSingle();
  const row = (opened ?? (await db.from("crystals").select("*").eq("id", c.id).single()).data) as CrystalRow;

  if (opened) {
    const studio = row.studio || row.domain;
    let giftLine = "";
    // A gifted crystal powers up the studio that sent it.
    if (row.gift_from) {
      await db.from("crystal_gifts").update({ opened_by: row.id }).eq("from_id", row.gift_from).eq("to_domain", row.domain).is("opened_by", null);
      const { data: from } = await db.from("crystals").select("id, email, studio, domain, gbp, power_up").eq("id", row.gift_from).maybeSingle();
      if (from) {
        const power = Math.min(EVENT.powerUpCap, (from.power_up ?? 0) + EVENT.powerUp);
        if (power > (from.power_up ?? 0)) {
          await db.from("crystals").update({ power_up: power }).eq("id", from.id);
          if (from.gbp) await sendPowerUp(from.email, studio, from.gbp + power).catch(() => {});
        }
        giftLine = ` Gift from ${from.studio || from.domain} (their reward +${gbpText(EVENT.powerUp)}).`;
      }
    }
    const link = (ok: 0 | 1) => `${SITE}/api/crystals/approve?id=${row.id}&ok=${ok}&sig=${sign(`${row.id}:${ok}`)}`;
    await toAndre(`💎 ${studio} (${row.email}) opened ${gbpText(row.gbp!)}.${giftLine}\n\nApprove: ${link(1)}\n\nDecline: ${link(0)}`).catch(() => {});
  }
  return Response.json(await publicState(db, row));
}
