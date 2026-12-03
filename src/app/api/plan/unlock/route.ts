import { sendMail } from "@/lib/onboarding/mail";
import { leadLayout as layout } from "@/lib/clientEmails";
import { toAndre } from "@/lib/chat/telegram";
import { createAdminClient } from "@/lib/supabase/admin";
import { leadToken, planKey, withLead, withPlan } from "@/lib/leadToken";
import { sendPlansLink } from "@/lib/plan/planMail";

/**
 * POST one email → the hiring planner and every free resource (Andre 2026-12-02:
 * Assess and Qualify are free for an email; Search & Engage is the paid service).
 * Saves the lead in guide_leads (guide "plan"), emails links back to the planner
 * and the resources (both unlock on any device), and pings Andre on the live site.
 */
export const runtime = "nodejs";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.makersforge.gg";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200) return Response.json({ error: "Please enter your work email." }, { status: 400 });
  const prod = process.env.VERCEL_ENV === "production";

  const utm = b.utm && typeof b.utm === "object" ? b.utm : null;
  const hasDb = !!process.env.NEXT_PUBLIC_PORTAL_SUPABASE_URL && !!process.env.PORTAL_SUPABASE_SERVICE_ROLE_KEY;
  const origin = prod ? SITE : new URL(req.url).origin;

  // Coming back on a new device: their plans are saved, so the way in is the link in their inbox.
  if (hasDb) {
    const { data: saved } = await createAdminClient().from("plan_workspaces").select("email").eq("email", email).maybeSingle();
    if (saved) {
      await sendPlansLink(origin, email).catch(() => null);
      return Response.json({ ok: true, check: true });
    }
  }
  if (hasDb || prod) {
    const { error } = await createAdminClient().from("guide_leads").insert({ email, guide: "plan", magnet: "Hiring planner + all resources", utm });
    if (error) {
      console.error("plan unlock save", error);
      return Response.json({ error: "That didn't go through. Please try again." }, { status: 500 });
    }
  } else console.warn("plan unlock: no portal Supabase keys locally, lead not saved", email);

  // DRAFT copy for Andre.
  const plan = withPlan(`${origin}/plan/start?utm_source=email&utm_medium=plan&utm_campaign=unlock`, email);
  const resources = withLead(`${origin}/resources?utm_source=email&utm_medium=plan&utm_campaign=unlock`, email);
  const btn = (href: string, label: string) =>
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 16px"><tr><td bgcolor="#ff5d00" style="border-radius:999px"><a href="${href}" style="display:inline-block;padding:13px 24px;font-weight:700;font-size:15px;color:#fff;text-decoration:none;border-radius:999px">${label}</a></td></tr></table>`;
  const html = layout(
    `<p style="margin:0 0 14px">Hi there,</p>
<p style="margin:0 0 14px">You're in. Your hiring planner is free, for as many roles as you like. This link opens it on any device:</p>
${btn(plan, "Open your hiring planner →")}
<p style="margin:0 0 14px">You've also got every guide and report we publish:</p>
${btn(resources, "Open the resources →")}
<p style="margin:0 0 14px">Any questions, just reply. It comes straight to me.</p>
<p style="margin:0 0 14px">Andre<br><span style="color:#5b5f69;font-size:14px">Founder, MakersForge</span></p>`,
    "Your hiring planner",
  );
  await sendMail({ to: email, subject: "Your hiring planner from MakersForge", html }).catch(() => null);

  if (prod) await toAndre(`🧭 Hiring planner started\n${email}`).catch(() => {});
  return Response.json({ ok: true, lead: leadToken(email), plan: planKey(email) });
}
