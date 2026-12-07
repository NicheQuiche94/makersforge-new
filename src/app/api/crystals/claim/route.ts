import { createAdminClient } from "@/lib/supabase/admin";
import { isWorkEmail } from "@/lib/onboarding/auth";
import { domainOf, eventState, newToken, eventId } from "@/lib/crystals";
import { crystalUrl, sendCrystalLink } from "@/lib/crystalMail";

/**
 * POST { email, studio } → emails the studio's crystal link (the link is the
 * proof they own the inbox). One crystal per studio by email domain; anyone
 * at the studio can ask, and gets the same crystal.
 */
export const runtime = "nodejs";
const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const d = await req.json().catch(() => ({}));
  if (d.website) return Response.json({ ok: true }); // bots
  const state = eventState();
  if (state === "before") return bad("The crystals open on 12 December.");
  if (state === "after") return bad("The crystal event has finished.");
  const email = String(d.email || "").trim().toLowerCase().slice(0, 200);
  const studio = String(d.studio || "").trim().slice(0, 120);
  if (!isWorkEmail(email)) return bad("Please use your work email, so we know which studio it's for.");
  if (!studio) return bad("Please add your studio's name.");
  const domain = domainOf(email);
  const db = createAdminClient();

  // First-time studios only: anyone at this domain booked with us before?
  const { data: client } = await db.from("client_users").select("id").ilike("email", `%@${domain}`).limit(1);
  if (client?.length) return bad("The crystals are for studios new to MakersForge. Your studio has hired with us before.");

  const { data: had } = await db.from("crystals").select("token").eq("event", eventId()).eq("domain", domain).maybeSingle();
  let token = had?.token as string | undefined;
  if (!token) {
    token = newToken();
    const { error } = await db.from("crystals").insert({ event: eventId(), email, domain, studio, token });
    if (error) {
      // Someone at the same studio got there a moment earlier.
      const { data: again } = await db.from("crystals").select("token").eq("event", eventId()).eq("domain", domain).maybeSingle();
      if (!again) throw error;
      token = again.token as string;
    }
  }
  await sendCrystalLink(email, studio, token);
  return Response.json({ ok: true, again: !!had, ...(process.env.VERCEL_ENV !== "production" && { devLink: crystalUrl(token).replace(/^https?:\/\/[^/]+/, "") }) });
}
