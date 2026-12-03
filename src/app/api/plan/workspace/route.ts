import { createAdminClient } from "@/lib/supabase/admin";
import { allow, verifyLead } from "@/lib/plan/guard";
import { planKey } from "@/lib/leadToken";
import { sendPlansLink } from "@/lib/plan/planMail";

/**
 * The planner workspace (studio + roles) saved under the email that unlocked
 * the planner (Andre 2026-12-03: "how do they get back into their hiring plan?").
 * The browser keeps a copy and syncs here, so the link in their emails opens
 * their plans on any device. Last write wins, by the time the browser saved it.
 *
 * Reading or writing saved plans needs the plan key (x-mf-plan), not just the
 * lead token: the lead token is handed out by any free form for any email, the
 * plan key only to the first person to save under an email or via that inbox.
 *
 *   GET  → { data, updatedAt } | { data: null, plan } (nothing saved yet: here's your key) | 403 { locked }
 *   PUT  { data, savedAt } → { ok }
 *   POST → emails them the link to their plans
 */
export const runtime = "nodejs";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.makersforge.gg";
const hasDb = () => !!process.env.NEXT_PUBLIC_PORTAL_SUPABASE_URL && !!process.env.PORTAL_SUPABASE_SERVICE_ROLE_KEY;
const keyOk = (req: Request, email: string) => req.headers.get("x-mf-plan") === planKey(email);

export async function GET(req: Request) {
  const email = verifyLead(req.headers.get("x-mf-lead"));
  if (!email) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (!hasDb()) return Response.json({ data: null, offline: true });
  const { data, error } = await createAdminClient().from("plan_workspaces").select("data, updated_at").eq("email", email).maybeSingle();
  if (error) {
    console.error("plan workspace get", error);
    return Response.json({ error: "Couldn't load your plans" }, { status: 500 });
  }
  if (!data) return Response.json({ data: null, plan: planKey(email) });
  if (!keyOk(req, email)) return Response.json({ locked: true }, { status: 403 });
  return Response.json({ data: data.data, updatedAt: Date.parse(data.updated_at) });
}

export async function PUT(req: Request) {
  const email = verifyLead(req.headers.get("x-mf-lead"));
  if (!email || !keyOk(req, email)) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (!allow(`ws:${email}`, 120, 10 * 60_000, 2000)) return Response.json({ error: "Slow down" }, { status: 429 });
  const raw = await req.text();
  if (raw.length > 1_500_000) return Response.json({ error: "That plan is too big to save" }, { status: 413 });
  let body: { data?: unknown; savedAt?: number } | null = null;
  try {
    body = JSON.parse(raw);
  } catch {}
  if (!body?.data || typeof body.data !== "object") return Response.json({ error: "Missing plan" }, { status: 400 });
  if (!hasDb()) return Response.json({ ok: true, offline: true });
  const at = new Date(Math.min(Date.now(), Number(body.savedAt) || Date.now())).toISOString();
  const { error } = await createAdminClient().from("plan_workspaces").upsert({ email, data: body.data, updated_at: at }, { onConflict: "email" });
  if (error) {
    console.error("plan workspace put", error);
    return Response.json({ error: "Couldn't save your plans" }, { status: 500 });
  }
  return Response.json({ ok: true });
}

export async function POST(req: Request) {
  const email = verifyLead(req.headers.get("x-mf-lead"));
  if (!email) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (!allow(`wslink:${email}`, 3, 10 * 60_000, 10)) return Response.json({ error: "We've sent a few already. Check your inbox." }, { status: 429 });
  const origin = process.env.VERCEL_ENV === "production" ? SITE : new URL(req.url).origin;
  const sent = await sendPlansLink(origin, email).catch(() => null);
  if (!sent) return Response.json({ error: "Couldn't send just now. Try again in a minute." }, { status: 500 });
  return Response.json({ ok: true });
}
