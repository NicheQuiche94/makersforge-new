/** The hiring pack as data (shared by the pack page and the email). */
import { day, type Kind } from "@/lib/compare";
import { adGrade, adText, briefFor, capacity, interviewPlan, jobDescription, routeFor, verdict } from "./logic";
import { candidateGuide, regionFor, salaryGuide, SALARY_NOTE } from "./salary";
import type { Company, Role } from "./model";

const CUR = { GBP: "£", EUR: "€", USD: "$" } as const;

export function buildPack(r: Role, c: Company, kind: Kind = "recommended") {
  const b = briefFor(r, c);
  if (b.kind !== "hire") return null;
  const cap = capacity(r);
  const iv = interviewPlan(r);
  const route = routeFor(r, c, kind);
  const g = adGrade(r, c);
  const guide = salaryGuide(r.skills.find((x) => (r.have[x] ?? "none") !== "yes"), b.level, regionFor(`${c.hq} ${c.locations}`));
  const v = verdict(r, b);
  const ours = candidateGuide(r.skills.find((x) => (r.have[x] ?? "none") !== "yes"), b.level, regionFor(`${c.hq} ${c.locations}`));
  return {
    title: b.title,
    company: c.name,
    verdict: { title: v.title, text: v.text },
    sentence: b.sentence,
    why: b.why,
    facts: { level: b.level, type: b.type, hours: b.hours, length: b.length },
    musts: b.musts,
    jd: jobDescription(r, c),
    capacity: { cap: cap.cap, cvsPerWeek: cap.cvsPerWeek, tight: cap.tight.name, perWeek: cap.interviewsPerWeek, stages: cap.perStage.map((x) => ({ name: x.name, who: x.who, minutes: x.minutes, hoursFree: x.hoursFree, max: x.max })), screenHours: r.screenHours },
    interviews: { stages: r.stages, days: r.daysTarget, flags: iv.flags, kpis: iv.kpis, score: iv.score },
    route: {
      hire: day(new Date(route.hire)),
      hireTs: route.hire,
      deadline: route.deadline,
      onTime: route.onTime,
      trade: route.trade,
      lanes: route.lanes,
      steps: route.steps.map((st) => ({ title: st.title, when: st.when, tips: st.tips, line: st.line })),
    },
    salary: `${CUR[c.currency]}${Math.round(r.salaryMin / 1000)}k to ${CUR[c.currency]}${Math.round(r.salaryMax / 1000)}k`,
    market: `${CUR[guide.cur]}${Math.round(guide.min / 1000)}k to ${CUR[guide.cur]}${Math.round(guide.max / 1000)}k`,
    salaryNote: SALARY_NOTE,
    ours: ours ? { range: `${CUR[ours.cur]}${Math.round(ours.min / 1000)}k to ${CUR[ours.cur]}${Math.round(ours.max / 1000)}k`, note: `What ${ours.n} candidates in ${ours.where} we've spoken to are asking for.` } : null,
    ad: adText(r, c),
    adScore: g?.score ?? 0,
    adBand: g?.band.label ?? "",
    adFixes: g?.fixes ?? [],
  };
}
export type Pack = NonNullable<ReturnType<typeof buildPack>>;

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const h = (t: string) => `<h2 style="font-family:Georgia,serif;font-weight:400;font-size:22px;margin:28px 0 8px;color:#0e0f11">${esc(t)}</h2>`;

/** Plain, robust email HTML (inline styles only). */
export function packEmail(p: Pack) {
  const rows = p.jd.map((x) => `<tr><td style="padding:6px 12px 6px 0;color:#6b6b6b;font-weight:700;vertical-align:top;width:150px">${esc(x.k)}</td><td style="padding:6px 0">${esc(x.v)}</td></tr>`).join("");
  const steps = p.route.steps.map((s) => `<p style="margin:12px 0 2px;font-weight:800">${esc(s.title)} <span style="color:#6b6b6b;font-weight:600">· ${esc(s.when)}</span></p><ul style="margin:0;padding-left:18px">${s.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`).join("");
  const stages = p.interviews.stages.map((s, i) => `<li>Stage ${i + 1}: ${esc(s.name)}, ${s.minutes} minutes, ${esc(s.who)}${s.tests ? `. Tests: ${esc(s.tests)}` : ""}</li>`).join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;color:#0e0f11;line-height:1.5;font-size:15px">
<p style="color:#e14b00;font-weight:800;margin:0">Your hiring pack${p.company ? ` · ${esc(p.company)}` : ""}</p>
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px;margin:6px 0 10px">${esc(p.title)}</h1>
<p style="margin:0 0 6px">${esc(p.sentence)}</p>
<p style="margin:0;color:#555">${esc(p.why)}</p>
${h("Job description")}<table style="border-collapse:collapse;width:100%">${rows}</table>
${h("How many you can handle")}<p>Applicant cap: <b>${p.capacity.cap}</b> (${p.capacity.cvsPerWeek} CVs a week). Tightest stage: ${esc(p.capacity.tight)}, ${p.capacity.perWeek} a week.</p>
${h("Interview plan")}<ul style="padding-left:18px">${stages}</ul><p>Decision within ${p.interviews.days} days of the first interview.</p>
${h(`How you'll find them: accepted offer by ${p.route.hire}`)}<p style="color:#555">${esc(p.route.trade)}.</p>${steps}
${h("Salary")}<p>${esc(p.salary)}. The surveys: ${esc(p.market)}.${p.ours ? ` Our candidates: ${esc(p.ours.range)}.` : ""}</p>
${h(`Job ad · scores ${p.adScore}/100`)}<pre style="white-space:pre-wrap;font-family:Arial,Helvetica,sans-serif;font-size:14px;background:#f5f1ea;padding:16px;border-radius:10px">${esc(p.ad)}</pre>
<p style="margin-top:28px;color:#6b6b6b;font-size:13px">Built with the MakersForge hiring plan. Reply to this email if you'd like us to run the search.</p>
</div>`;
}
