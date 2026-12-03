import { htmlToPdf } from "@/lib/onboarding/pdf";
import { buildPack } from "@/lib/plan/pack";
import { PDF_SECTIONS, planPdfHtml, type PdfSection } from "@/lib/plan/pdf";
import { allow, verifyLead } from "@/lib/plan/guard";
import type { Company, Role } from "@/lib/plan/model";

/**
 * POST /api/plan/pdf { company, role, sections } → a real A4 PDF download of the
 * hiring plan, or just the sections they pick (Andre 2026-12-03). Rebuilt from
 * the plan data on the server, never from client HTML.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const lead = verifyLead(req.headers.get("x-mf-lead"));
  if (!lead) return Response.json({ error: "Start from makersforge.gg/plan to use the planner." }, { status: 401 });
  if (!allow(`pdf:${lead}`, 20, 10 * 60_000, 100)) return Response.json({ error: "That's a lot of downloads in a short time. Try again in a few minutes." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { company?: Company; role?: Role; sections?: string[] } | null;
  if (!body?.company || !body?.role) return Response.json({ error: "Missing plan" }, { status: 400 });
  const pack = buildPack(body.role, body.company);
  if (!pack) return Response.json({ error: "Finish the brief first" }, { status: 400 });
  const ids = PDF_SECTIONS.map((s) => s.id) as string[];
  const sections = (body.sections?.length ? body.sections : ids).filter((s) => ids.includes(s)) as PdfSection[];
  if (!sections.length) return Response.json({ error: "Pick at least one section" }, { status: 400 });

  try {
    const onlyAd = sections.length === 1 && sections[0] === "ad";
    const pdf = await htmlToPdf(planPdfHtml(pack, sections), { footer: onlyAd ? "" : `${pack.title}, hiring plan by MakersForge. makersforge.gg/plan` });
    const name = `${pack.title}${onlyAd ? " job ad" : " hiring plan"}.pdf`.replace(/[^\w .-]/g, "");
    return new Response(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("plan-pdf", err);
    return Response.json({ error: "Couldn't make the PDF just now. Try again in a moment." }, { status: 500 });
  }
}
