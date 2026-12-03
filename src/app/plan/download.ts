"use client";

import { getLead } from "@/lib/lead";
import type { Company, Role } from "@/lib/plan/model";

/** Asks the server for the plan as a PDF (all of it, or the sections picked) and saves it. */
export async function downloadPlanPdf(company: Company, role: Role, sections: string[]) {
  const r = await fetch("/api/plan/pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-mf-lead": getLead()?.token ?? "" },
    body: JSON.stringify({ company, role, sections }),
  });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || "Couldn't make the PDF just now.");
  const blob = await r.blob();
  const name = r.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] || "hiring plan.pdf";
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
