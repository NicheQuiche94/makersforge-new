import { NextResponse } from "next/server";
import { prefillFromDomain } from "@/lib/plan/prefill";

/* Pre-fills the company profile from the studio's own website: name and a one-line description. */
export async function POST(req: Request) {
  const { domain } = await req.json().catch(() => ({ domain: "" }));
  const r = await prefillFromDomain(domain);
  if (!r) return NextResponse.json({ error: "Enter a domain like studio.com" }, { status: 400 });
  return NextResponse.json(r);
}
