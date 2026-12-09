import { readDraft } from "@/lib/talentDrafts";

/** GET ?id=gd-05: a draft profile, on the dev server only (404 in production). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const p = readDraft(new URL(req.url).searchParams.get("id") || "");
  return p ? Response.json({ profile: p }) : new Response("Not found", { status: 404 });
}
