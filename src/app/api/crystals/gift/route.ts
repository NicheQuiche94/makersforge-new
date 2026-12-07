import { createAdminClient } from "@/lib/supabase/admin";
import { isWorkEmail } from "@/lib/onboarding/auth";
import { EVENT, domainOf, newToken, publicState, type CrystalRow, eventId } from "@/lib/crystals";
import { giftUrl, sendGiftInvite } from "@/lib/crystalMail";

/** POST { t, email } → sends this studio's gift crystal to someone at another studio. */
export const runtime = "nodejs";
const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const d = await req.json().catch(() => ({}));
  const db = createAdminClient();
  const { data: c } = await db.from("crystals").select("*").eq("token", String(d.t || "")).maybeSingle();
  if (!c) return bad("That crystal link isn't one of ours.", 404);
  if (!c.opened_at) return bad("Open your own crystal first.");
  const email = String(d.email || "").trim().toLowerCase().slice(0, 200);
  if (!isWorkEmail(email)) return bad("Please use their work email, so it goes to the right studio.");
  const domain = domainOf(email);
  if (domain === c.domain) return bad("Your gift is for another studio. Everyone at yours shares your crystal.");
  const { count } = await db.from("crystal_gifts").select("id", { count: "exact", head: true }).eq("from_id", c.id);
  if ((count ?? 0) >= EVENT.giftsEach) return bad("You've sent your gift crystal already.");
  const { data: theirs } = await db.from("crystals").select("opened_at").eq("event", eventId()).eq("domain", domain).maybeSingle();
  if (theirs?.opened_at) return bad("That studio has opened its crystal already. Try another one.");
  const { data: sent } = await db.from("crystal_gifts").select("id").eq("to_domain", domain).limit(1);
  if (sent?.length) return bad("Someone has already sent that studio a crystal. Try another one.");
  const { data: blocked } = await db.from("email_suppressions").select("email").eq("email", email).maybeSingle();
  if (blocked) return bad("We can't email that address. Try someone else at their studio.");
  const { data: client } = await db.from("client_users").select("id").ilike("email", `%@${domain}`).limit(1);
  if (client?.length) return bad("That studio has hired with us before, so it can't take a crystal. Try another one.");

  const token = newToken();
  const { error } = await db.from("crystal_gifts").insert({ from_id: c.id, to_email: email, to_domain: domain, token });
  if (error) throw error;
  await sendGiftInvite(email, c.studio || c.domain, token);
  return Response.json({ ...(await publicState(db, c as CrystalRow)), ...(process.env.VERCEL_ENV !== "production" && { devLink: giftUrl(token).replace(/^https?:\/\/[^/]+/, "") }) });
}
