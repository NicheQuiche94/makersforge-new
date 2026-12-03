import { htmlToPdf } from "@/lib/onboarding/pdf";
import { readSettings } from "@/lib/salarySurvey";
import { salaryPdfHtml } from "@/lib/salaryPdf";

/** GET /api/salaries/pdf?cur=EUR&disc=all&sort=high → the salary survey as an A4 PDF, as they've set it. */
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const settings = readSettings(new URL(req.url).searchParams);
  try {
    const pdf = await htmlToPdf(salaryPdfHtml(settings), { footer: "MakersForge mobile games salaries. makersforge.gg/salaries" });
    return new Response(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="MakersForge mobile games salaries ${settings.cur}.pdf"`, "Cache-Control": "public, max-age=3600" },
    });
  } catch (err) {
    console.error("salary-pdf", err);
    return Response.json({ error: "Couldn't make the PDF just now." }, { status: 500 });
  }
}
