import { createAdminClient } from "@/lib/supabase/admin";
import { isWorkEmail } from "@/lib/onboarding/auth";
import { EVENT, domainOf, eventId, gbpText, giftSlots, publicState, sign, type CrystalRow } from "@/lib/crystals";
import { giftUrl, sendClaimed, sendPowerUp } from "@/lib/crystalMail";
import { toAndre } from "@/lib/chat/telegram";

/**
 * POST { t, email, studio } → claims an opened crystal for a studio. One
 * claim per studio (email domain), first-time studios only. Andre gets the
 * approve / decline links; they get a confirmation. A claimed gift powers up
 * the studio that sent it.
 */
export const runtime = "nodejs";
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.makersforge.gg";
const bad = (error: string, status = 400) => Response.json({ error }, { status });
const ONE_PER = "Your studio has already claimed its crystal. It's one per studio.";

export async function POST(req: Request) {
  const d = await req.json().catch(() => ({}));
  if (d.website) return Response.json({ ok: true }); // bots
  const db = createAdminClient();
  const { data: c } = await db.from("crystals").select("*").eq("token", String(d.t || "")).maybeSingle();
  if (!c) return bad("That crystal isn't one of ours.", 404);
  if (!c.opened_at) return bad("Open your crystal first.");
  if (c.claimed_at) return Response.json(await publicState(db, c as CrystalRow));
  const email = String(d.email || "").trim().toLowerCase().slice(0, 200);
  const studio = String(d.studio || "").trim().slice(0, 120);
  if (!isWorkEmail(email)) return bad("Please use your work email, so we know which studio it's for.");
  if (!studio) return bad("Please add your studio's name.");
  const domain = domainOf(email);

  const { data: client } = await db.from("client_users").select("id").ilike("email", `%@${domain}`).limit(1);
  if (client?.length) return bad("The crystals are for studios new to MakersForge, and your studio has hired with us before.");
  const { data: taken } = await db.from("crystals").select("id").eq("event", eventId()).eq("domain", domain).limit(1);
  if (taken?.length) return bad(ONE_PER, 409);

  const { data: row, error } = await db
    .from("crystals")
    // Approved on claim (Andre 2026-12-09): the checks above (work email, one per studio, no past
    // clients) do the vetting, so the code goes straight out. Andre can still revoke from Telegram.
    .update({ email, domain, studio, claimed_at: new Date().toISOString(), status: "approved", approved_at: new Date().toISOString() })
    .eq("id", c.id)
    .is("claimed_at", null)
    .select("*")
    .maybeSingle();
  if (error) return /duplicate|unique/i.test(error.message) ? bad(ONE_PER, 409) : bad("That didn't go through. Please try again.", 500);
  if (!row) return Response.json(await publicState(db, c as CrystalRow));

  // A gift, claimed: the studio that sent it powers up.
  let giftLine = "";
  if (row.gift_from) {
    const { data: from } = await db.from("crystals").select("id, email, studio, domain, gbp, power_up").eq("id", row.gift_from).maybeSingle();
    // A personal invite comes from the MakersForge house crystal: nothing to power up (Andre 2026-12-09).
    if (from?.domain === "makersforge.gg") giftLine = "\nPersonal invite (their own crystal page).";
    else if (from) {
      // One statement in the database, so gifts claimed at the same moment each count.
      const { data: power } = await db.rpc("crystal_power_up", { p_id: from.id, p_amount: EVENT.powerUp, p_cap: EVENT.powerUpCap });
      if (typeof power === "number" && power > (from.power_up ?? 0) && from.gbp && from.email) await sendPowerUp(from.email, studio, from.gbp + power).catch(() => {});
      giftLine = `\nGift from ${from.studio || from.domain} (their reward +${gbpText(EVENT.powerUp)}).`;
    }
  }
  const { count } = row.ip_hash ? await db.from("crystals").select("id", { count: "exact", head: true }).eq("event", eventId()).eq("ip_hash", row.ip_hash) : { count: 0 };
  const revoke = `${SITE}/api/crystals/approve?id=${row.id}&ok=0&sig=${sign(`${row.id}:0`)}`;
  await toAndre(
    `💎 ${studio} (${email}) claimed ${gbpText(row.gbp!)}. Code ${row.code} sent.${giftLine}${(count ?? 0) > 1 ? `\n${count} crystals opened on their network.` : ""}\n\nIf it looks wrong, revoke it: ${revoke}`,
  ).catch(() => {});
  // Their code, and their three gift links on the site they claimed on (a preview's gifts stay on that preview)
  const giftLinks = (await giftSlots(db, row.id)).filter((g) => !g.opened_by).map((g) => giftUrl(g.token, new URL(req.url).origin));
  await sendClaimed(email, studio, row.gbp + (row.power_up ?? 0), row.token, giftLinks, row.code).catch(() => {});
  return Response.json(await publicState(db, row as CrystalRow));
}
