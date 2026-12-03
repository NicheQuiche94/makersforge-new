/**
 * The salary survey as an A4 PDF, in the state the visitor left the page:
 * their currency, and the specialisms filtered and sorted their way.
 * Server only (rendered by lib/onboarding/pdf). makersforge-ui skill styling.
 */
import { logoSvg } from "@/lib/brand/logoSvg";
import type { Currency } from "@/lib/currency";
import { DISC_COLOUR, DISC_NAME, DISCS, LEVEL_NAME, money, specialisms, SURVEY, updatedLabel, type Disc, type Sort } from "./salarySurvey";

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const SORT_LABEL: Record<Sort, string> = { high: "highest first", low: "lowest first", az: "A to Z" };

export function salaryPdfHtml({ cur, disc, sort }: { cur: Currency; disc: Disc | "all"; sort: Sort }) {
  const m = (n: number) => money(n, cur);
  const tables = DISCS.map((key) => {
    const d = SURVEY.disciplines.find((x) => x.disc === key)!;
    const rows = d.levels
      .map((l) =>
        l.band
          ? `<tr><td>${LEVEL_NAME[l.level]}</td><td>${m(l.band.low)}</td><td class="med">${m(l.band.mid)}</td><td>${m(l.band.high)}</td></tr>`
          : `<tr><td>${LEVEL_NAME[l.level]}</td><td colspan="3" class="soon">Not enough data yet</td></tr>`,
      )
      .join("");
    return `<div class="card" style="--c:${DISC_COLOUR[key]}"><div class="dhead"><h3>${DISC_NAME[key]}</h3>${d.all ? `<div class="typ"><b>${m(d.all.mid)}</b><span>median, all levels</span></div>` : ""}</div>
      <table><thead><tr><th>Seniority</th><th>Low</th><th>Median</th><th>High</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }).join("");

  const list = specialisms(disc, sort);
  const lo = Math.floor(Math.min(...list.map((x) => x.low)) / 10000) * 10000;
  const hi = Math.ceil(Math.max(...list.map((x) => x.high)) / 10000) * 10000;
  const pc = (v: number) => (((v - lo) / (hi - lo)) * 100).toFixed(2);
  const spec = list
    .map((x) => `<div class="rk" style="--c:${DISC_COLOUR[x.disc]}"><div class="n">${esc(x.tag)}<small>${DISC_NAME[x.disc]}</small></div><div class="t"><i style="left:${pc(x.low)}%;width:${(+pc(x.high) - +pc(x.low)).toFixed(2)}%"></i><b style="left:${pc(x.mid)}%"></b></div><div class="v">${m(x.low)} to ${m(x.high)}</div><div class="v med">${m(x.mid)}</div></div>`)
    .join("");
  const xpMax = Math.max(...SURVEY.experience.map((x) => x.band?.mid ?? 0));
  const xp = SURVEY.experience
    .map((x) => `<div class="st">${x.band ? `<div class="col" style="height:${Math.round((x.band.mid / xpMax) * 46)}mm;opacity:${(0.55 + (x.band.mid / xpMax) * 0.45).toFixed(2)}">${m(x.band.mid)}</div>` : `<div class="col soon">Not enough yet</div>`}<span>${x.label}</span></div>`)
    .join("");

  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap">
<style>
@font-face{font-family:"Cal Sans";src:url("https://cdn.jsdelivr.net/npm/@fontsource/cal-sans@5.2.3/files/cal-sans-latin-400-normal.woff2") format("woff2")}
*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font-family:Figtree,Helvetica,Arial,sans-serif;font-size:10pt;line-height:1.5;color:#0e0f11}
h1,h2,h3,.typ b{font-family:"Cal Sans",Figtree,sans-serif;font-weight:400}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:9mm}
.top span{font-size:9pt;font-weight:600;color:rgba(14,15,17,.52)}
h1{margin:0 0 3mm;font-size:30pt;line-height:1;letter-spacing:-.035em}
h1 em{font-style:normal;color:#ff5d00}
.lede{margin:0 0 7mm;font-size:11pt;color:rgba(14,15,17,.72)}
h2{margin:0 0 1.5mm;font-size:18pt;letter-spacing:-.03em;break-after:avoid}
.sub{margin:0 0 4mm;font-size:9.5pt;color:rgba(14,15,17,.6)}
section{margin-bottom:8mm}
.four{display:grid;grid-template-columns:1fr 1fr;gap:4mm}
.card{padding:4.5mm 5mm;border:1px solid rgba(14,15,17,.1);border-radius:10px;break-inside:avoid}
.dhead{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:2.5mm;border-bottom:1px solid rgba(14,15,17,.1)}
.dhead h3{margin:0;font-size:14pt;display:flex;align-items:center;gap:2mm;letter-spacing:-.02em}
.dhead h3::before{content:"";width:3mm;height:3mm;border-radius:1mm;background:var(--c)}
.typ{text-align:right}.typ b{display:block;font-size:16pt;line-height:1}.typ span{font-size:7.5pt;font-weight:700;color:rgba(14,15,17,.52)}
table{width:100%;border-collapse:collapse;margin-top:1mm}
th{text-align:right;font-size:7.5pt;font-weight:700;color:rgba(14,15,17,.52);padding:2mm 0 1mm}
th:first-child,td:first-child{text-align:left}
td{text-align:right;padding:2mm 0;border-top:1px solid rgba(14,15,17,.08);font-variant-numeric:tabular-nums}
td:first-child{font-weight:700}.med{font-weight:800}.soon{color:rgba(14,15,17,.5);font-size:8.5pt}
.rk{display:grid;grid-template-columns:42mm 1fr 32mm 14mm;gap:4mm;align-items:center;padding:2mm 0;border-top:1px solid rgba(14,15,17,.08);break-inside:avoid}
.rk:first-child{border-top:0}
.n{font-weight:700}.n small{display:block;font-size:7.5pt;font-weight:600;color:rgba(14,15,17,.52)}
.t{position:relative;height:2.2mm;border-radius:99px;background:#faf6ef}
.t i{position:absolute;top:0;bottom:0;border-radius:99px;background:var(--c);opacity:.3}
.t b{position:absolute;top:-1mm;width:4.2mm;height:4.2mm;border-radius:50%;background:var(--c);transform:translateX(-2.1mm)}
.v{text-align:right;font-variant-numeric:tabular-nums;font-size:9pt;color:rgba(14,15,17,.72)}.v.med{color:#0e0f11;font-size:10pt}
.steps{display:grid;grid-template-columns:repeat(5,1fr);gap:3mm;align-items:end;padding:5mm}
.st{display:grid;gap:2mm;justify-items:center;text-align:center}
.col{width:100%;border-radius:6px 6px 3px 3px;background:linear-gradient(135deg,#ff8a00,#ff3d00);color:#fff;font-weight:800;padding-top:2mm;text-align:center}
.col.soon{height:16mm;background:#faf6ef;color:rgba(14,15,17,.5);font-size:7.5pt;font-weight:700}
.st span{font-size:8.5pt;font-weight:700;color:rgba(14,15,17,.72)}
.how{font-size:8.5pt;color:rgba(14,15,17,.6);border-top:1px solid rgba(14,15,17,.1);padding-top:3mm}
.brk{break-before:page}
</style></head><body>
<div class="top">${logoSvg({ height: 24 })}<span>Updated ${updatedLabel()} · makersforge.gg/salaries</span></div>
<h1>Mobile games salaries, <em>from the people we place.</em></h1>
<p class="lede">What engineers, designers, artists and UA and growth people across Europe are asking for, by seniority. Taken from more than 200 candidates we've represented. Annual base salary in ${cur === "GBP" ? "pounds" : cur === "EUR" ? "euros" : "US dollars"}.</p>
<section><h2>By discipline and seniority</h2><p class="sub">The middle half of people sit between low and high. A figure only shows when at least eight people are behind it.</p><div class="four">${tables}</div></section>
<section class="brk"><h2>Which specialisms ask for more</h2><p class="sub">Senior and lead people${disc === "all" ? "" : ` in ${DISC_NAME[disc].toLowerCase()}`}, ${SORT_LABEL[sort]}. The dot is the median, the shading is low to high.</p><div class="card">${spec || `<p class="soon">Not enough data yet.</p>`}</div></section>
<section><h2>What experience is worth</h2><p class="sub">Median salary asked for by years in the discipline, all four disciplines together.</p><div class="card steps">${xp}</div></section>
<p class="how">How we made it: candidates MakersForge has represented for mobile games roles across Europe, from our own records and conversations. The base salary each person asked for to move, a year. Low, median and high are the 25th, 50th and 75th percentiles.${cur === "GBP" ? "" : " Converted from pounds."} This is a live survey, updated as we speak to more people: makersforge.gg/salaries</p>
</body></html>`;
}
