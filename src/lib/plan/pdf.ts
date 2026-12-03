/**
 * The hiring plan as a designed A4 PDF (Andre 2026-12-03: printing the web page
 * skipped pages and looked poor). Server only, rendered by lib/onboarding/pdf.ts.
 * Built on the makersforge-ui skill: cream-free white pages for printing, Cal Sans
 * headlines, Figtree body, hairline cards, heat orange as the one accent.
 * Sections are optional: the job ad on its own is the most common download.
 */
import { logoSvg } from "@/lib/brand/logoSvg";
import { day } from "@/lib/compare";
import type { Pack } from "./pack";

export const PDF_SECTIONS = [
  { id: "timeline", label: "Timeline" },
  { id: "hire", label: "Who you're hiring" },
  { id: "applicants", label: "Applicants" },
  { id: "interviews", label: "Interview process" },
  { id: "salary", label: "Salary" },
  { id: "jd", label: "Job description" },
  { id: "ad", label: "Job ad" },
] as const;
export type PdfSection = (typeof PDF_SECTIONS)[number]["id"];

const esc = (t: unknown) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LANE: Record<string, string> = { referral: "#ffb347", ads: "#ff7a2b", screen: "#ffd3b0", mf: "#ff3c00", interviews: "#3b82f6" };

/** The job ad text (**headings**, "- " bullets) as HTML. */
function adHtml(text: string) {
  const lines = text.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) out.push(`<ul>${list.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`);
    list = [];
  };
  lines.forEach((raw, i) => {
    const l = raw.trim();
    if (/^[-•]\s+/.test(l)) return list.push(l.replace(/^[-•]\s+/, ""));
    flush();
    if (!l) return;
    const h = l.match(/^\*\*(.+)\*\*$/);
    if (i === 0) out.push(`<h1 class="adTitle">${esc(l.replace(/\*\*/g, ""))}</h1>`);
    else if (h) out.push(`<h3>${esc(h[1])}</h3>`);
    else out.push(`<p>${esc(l.replace(/\*\*/g, ""))}</p>`);
  });
  flush();
  return out.join("");
}

function timeline(p: Pack) {
  const lanes = p.route.lanes;
  const from = Math.min(...lanes.map((l) => l.from));
  const to = Math.max(p.route.hireTs, p.route.deadline ?? 0, ...lanes.map((l) => l.to)) + 3 * 864e5;
  const pct = (t: number) => (((t - from) / (to - from)) * 100).toFixed(2);
  const ticks: number[] = [];
  for (let t = from; t <= to; t += 14 * 864e5) ticks.push(t);
  return `<div class="card tl">
    ${lanes
      .map(
        (l) => `<div class="tlRow"><span class="tlLabel">${esc(l.label)}</span><span class="tlTrack"><i style="left:${pct(l.from)}%;width:max(4px,${(+pct(l.to) - +pct(l.from)).toFixed(2)}%);background:${LANE[l.id]}"></i></span></div>`,
      )
      .join("")}
    <div class="tlRow"><span class="tlLabel"></span><span class="tlTrack ticks">${ticks.map((t) => `<em style="left:${pct(t)}%">${esc(day(new Date(t)))}</em>`).join("")}<b style="left:${pct(p.route.hireTs)}%">Offer</b></span></div>
  </div>`;
}

export function planPdfHtml(p: Pack, sections: PdfSection[]) {
  const has = (s: PdfSection) => sections.includes(s);
  const onlyAd = sections.length === 1 && has("ad");
  const sec = (title: string, lede: string, body: string, cls = "") => `<section class="${cls}"><h2>${esc(title)}</h2>${lede ? `<p class="lede">${lede}</p>` : ""}${body}</section>`;
  const cap = p.capacity;
  const parts: string[] = [];

  if (!onlyAd)
    parts.push(`<header class="cover">
      <div class="logo">${logoSvg({ height: 26 })}<span>Hiring plan for ${esc(p.company)}</span></div>
      <h1>${esc(p.title)}</h1>
      <p class="lede">${esc(p.sentence)}</p>
      <div class="stats">
        <div><span>Accepted offer by</span><b>${esc(p.route.hire)}</b></div>
        <div><span>Stop the ad at</span><b>${cap.cap} applicants</b></div>
        <div><span>Salary</span><b>${esc(p.salary)}</b></div>
        <div><span>Job ad</span><b>${p.adScore} out of 100</b></div>
      </div>
    </header>`);

  if (has("timeline"))
    parts.push(
      sec(
        "Your timeline",
        esc(`${p.route.onTime ? "On track for your date." : "Tight for your date, so start now."} ${p.route.trade}.`),
        `${timeline(p)}<ol class="steps">${p.route.steps
          .map((s, i) => `<li class="card"><div class="stepHead"><span class="num">${i + 1}</span><b>${esc(s.title)}</b><span class="when">${esc(s.when)}</span></div><ul>${s.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></li>`)
          .join("")}</ol>`,
      ),
    );

  if (has("hire"))
    parts.push(
      sec(
        "Who you're hiring",
        esc(p.verdict.text),
        `<div class="card"><div class="facts">${Object.entries(p.facts)
          .map(([k, v]) => `<div><span>${esc(k[0].toUpperCase() + k.slice(1))}</span><b>${esc(v)}</b></div>`)
          .join("")}</div><p class="body">${esc(p.why)}</p><h3>What they must bring</h3><ul class="dots">${p.musts.map((m) => `<li>${esc(m)}</li>`).join("")}</ul></div>`,
      ),
    );

  if (has("applicants"))
    parts.push(
      sec(
        "How many applicants to take",
        esc(`Go through new applicants every day, and take the ad down once you have 10 you'd be happy to interview. If you reach ${cap.cap} applicants first, take it down anyway: that's about two weeks of reading at ${cap.screenHours} hours a week.`),
        `<div class="rows">${cap.stages
          .map((x) => `<div class="row ${x.name === cap.tight ? "pick" : ""}"><div><b>${esc(x.name)}</b><span>${esc(x.who)}, ${x.minutes} minutes each, ${x.hoursFree} hours a week</span></div><strong>${x.max}<small>a week</small></strong></div>`)
          .join("")}</div>`,
      ),
    );

  if (has("interviews"))
    parts.push(
      sec(
        "Your interview process",
        esc(`${p.interviews.stages.length} stages, with a decision within ${p.interviews.days} days of the first interview.`),
        `<ol class="steps">${p.interviews.stages
          .map((x, i) => `<li class="card"><div class="stepHead"><span class="num">${i + 1}</span><b>${esc(x.name)}</b><span class="when">${x.minutes} minutes</span></div><p class="meta">With ${esc(x.who.charAt(0).toLowerCase() + x.who.slice(1))}</p>${x.tests ? `<p class="body">${esc(x.tests)}</p>` : ""}</li>`)
          .join("")}</ol>${p.interviews.flags.map((f) => `<p class="flag">${esc(f)}</p>`).join("")}`,
      ),
    );

  if (has("salary"))
    parts.push(
      sec(
        "Salary",
        "",
        `<div class="salary"><div class="card pick"><span>Your range</span><b>${esc(p.salary)}</b></div><div class="card"><span>The surveys</span><b>${esc(p.market)}</b><p>${esc(p.salaryNote)}</p></div>${
          p.ours ? `<div class="card"><span>Our candidates</span><b>${esc(p.ours.range)}</b><p>${esc(p.ours.note)}</p></div>` : ""
        }</div>`,
      ),
    );

  if (has("jd")) parts.push(sec("Job description", "", `<div class="card jd">${p.jd.map((x) => `<div><span>${esc(x.k)}</span><p>${esc(x.v)}</p></div>`).join("")}</div>`));

  if (has("ad")) parts.push(onlyAd ? `<article class="ad solo">${adHtml(p.ad)}</article>` : sec("Your job ad", "", `<article class="card ad">${adHtml(p.ad)}</article>`, "adSec"));

  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap">
<style>
@font-face{font-family:"Cal Sans";src:url("https://cdn.jsdelivr.net/npm/@fontsource/cal-sans@5.2.3/files/cal-sans-latin-400-normal.woff2") format("woff2");font-weight:400}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font-family:Figtree,Helvetica,Arial,sans-serif;font-size:10.5pt;line-height:1.55;color:#0e0f11}
h1,h2,h3,.stats b,.salary b,.row strong{font-family:"Cal Sans",Figtree,sans-serif;font-weight:400;letter-spacing:-0.02em}
.cover{padding:4mm 0 8mm;border-bottom:1px solid rgba(14,15,17,.1);margin-bottom:8mm}
.logo{display:flex;justify-content:space-between;align-items:center;margin-bottom:10mm}
.logo span{font-size:9.5pt;font-weight:600;color:rgba(14,15,17,.52)}
.cover h1{margin:0 0 4mm;font-size:34pt;line-height:1;letter-spacing:-0.035em}
.lede{margin:0 0 5mm;font-size:11.5pt;color:rgba(14,15,17,.72)}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm}
.stats div,.facts div{padding:3.5mm 4mm;border-radius:10px;background:#faf6ef}
.stats span,.facts span,.salary span,.jd span{display:block;font-size:8.5pt;font-weight:700;color:rgba(14,15,17,.52)}
.stats b{display:block;margin-top:1.5mm;font-size:15pt;line-height:1.05}
section{margin:0 0 9mm}
h2{margin:0 0 2mm;font-size:22pt;line-height:1.05;letter-spacing:-0.03em;break-after:avoid}
h3{margin:5mm 0 2mm;font-size:13pt;break-after:avoid}
.card{padding:5mm 6mm;border-radius:12px;border:1px solid rgba(14,15,17,.1);background:#fff;break-inside:avoid}
.pick{box-shadow:inset 0 0 0 1.5px #ff8a00;background:#fff7ef;border-color:transparent}
.body{margin:3mm 0 0;color:rgba(14,15,17,.72)}
.meta{margin:1mm 0 0 9mm;font-size:9.5pt;font-weight:600;color:rgba(14,15,17,.52)}
.steps .body{margin-left:9mm}
.steps{list-style:none;margin:3mm 0 0;padding:0;display:grid;gap:2.5mm}
.stepHead{display:flex;align-items:center;gap:3mm}
.stepHead b{flex:1;font-size:11.5pt}
.num{display:inline-grid;place-items:center;width:6mm;height:6mm;border-radius:50%;background:linear-gradient(135deg,#ff8a00,#ff3d00);color:#fff;font-weight:800;font-size:9pt;flex:none}
.when{font-weight:800;color:#e14b00;font-size:9.5pt;white-space:nowrap}
.steps ul{margin:2mm 0 0 9mm;padding-left:4mm;color:rgba(14,15,17,.72)}
.steps ul li{margin:0.8mm 0}
.dots{margin:0;padding-left:5mm}
.dots li{margin:1mm 0}
.dots li::marker{color:#ff5d00}
.facts{display:grid;grid-template-columns:repeat(4,1fr);gap:2.5mm}
.facts b{display:block;margin-top:1mm}
.rows{display:grid;gap:2.5mm}
.row{display:flex;justify-content:space-between;align-items:center;gap:4mm;padding:4mm 5mm;border-radius:12px;border:1px solid rgba(14,15,17,.1);break-inside:avoid}
.row.pick{border-color:transparent}
.row b{display:block}
.row span{display:block;font-size:9.5pt;color:rgba(14,15,17,.52);font-weight:600}
.row strong{font-size:20pt;line-height:1;text-align:right}
.row small{display:block;font-family:Figtree,sans-serif;font-size:7.5pt;font-weight:700;color:rgba(14,15,17,.52);letter-spacing:0}
.flag{margin:3mm 0 0;padding:3mm 4mm;border-radius:10px;background:#fff7ef;border:1px solid rgba(255,138,0,.35);font-size:9.5pt}
.salary{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm}
.salary b{display:block;margin-top:1.5mm;font-size:18pt;line-height:1}
.salary p{margin:2mm 0 0;font-size:8.5pt;color:rgba(14,15,17,.52)}
.card.jd{break-inside:auto}
.jd div{display:grid;grid-template-columns:38mm 1fr;gap:4mm;padding:2.5mm 0;border-bottom:1px solid rgba(14,15,17,.1);break-inside:avoid}
.jd div:last-child{border-bottom:0}
.jd p{margin:0}
.tl{padding:5mm 6mm 3mm}
.tlRow{display:grid;grid-template-columns:28mm 1fr;align-items:center;height:7mm}
.tlLabel{font-size:9pt;font-weight:700}
.tlTrack{position:relative;height:100%;border-bottom:1px solid rgba(14,15,17,.08)}
.tlTrack i{position:absolute;top:2mm;height:3mm;border-radius:99px}
.tlTrack.ticks{border:0}
.tlTrack.ticks em{position:absolute;top:1.5mm;transform:translateX(-50%);font-style:normal;font-size:7.5pt;color:rgba(14,15,17,.52);white-space:nowrap}
.tlTrack.ticks b{position:absolute;top:-6mm;bottom:5mm;border-left:1.5px solid #0e0f11;padding-left:1mm;font-size:7.5pt;font-family:Figtree,sans-serif}
.adSec{break-before:page}
.ad{font-size:10.5pt;line-height:1.6;color:#2a2a2e;break-inside:auto}
.ad .adTitle{margin:0 0 2mm;font-size:22pt;line-height:1.05;color:#0e0f11}
.ad h3{margin:5mm 0 1.5mm;font-size:13pt;color:#0e0f11}
.ad p{margin:0 0 1.5mm}
.ad ul{margin:0 0 1.5mm;padding-left:5mm}
.ad li{margin:0.6mm 0}
.ad li::marker{color:#ff5d00}
.solo .adTitle{font-size:28pt;margin-bottom:3mm}
</style></head><body>${parts.join("")}</body></html>`;
}
