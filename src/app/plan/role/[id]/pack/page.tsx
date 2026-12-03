"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useWorkspace } from "@/lib/plan/model";
import { buildPack, type Pack } from "@/lib/plan/pack";
import { day, KINDS, type Kind } from "@/lib/compare";
import { getLead } from "@/lib/lead";
import { AdEditor } from "../../../AdEditor";
import { downloadPlanPdf } from "../../../download";
import { PDF_SECTIONS } from "@/lib/plan/pdf";
import type { Company, Role } from "@/lib/plan/model";
import f from "./fullplan.module.css";

/* The full hiring plan (rebuilt 2026-12-03 on the makersforge-ui skill): one idea
   per section, centred headers, paper cards, alternating grounds, one heat CTA. */
const NAV = [
  ["timeline", "Timeline"],
  ["hire", "The hire"],
  ["applicants", "Applicants"],
  ["interviews", "Interviews"],
  ["salary", "Salary"],
  ["jd", "Job description"],
  ["ad", "Job ad"],
] as const;

const LANE_COLOUR: Record<string, string> = { referral: "#ffb347", ads: "#ff7a2b", screen: "#ffd3b0", mf: "#ff3c00", interviews: "#3b82f6" };
const fmt = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function Timeline({ p }: { p: Pack }) {
  const lanes = p.route.lanes;
  const from = Math.min(...lanes.map((l) => l.from));
  const to = Math.max(p.route.hireTs, p.route.deadline ?? 0, ...lanes.map((l) => l.to)) + 3 * 864e5;
  const pct = (t: number) => `${(((t - from) / (to - from)) * 100).toFixed(2)}%`;
  const ticks: number[] = [];
  for (let t = from; t <= to; t += 7 * 864e5) ticks.push(t);
  return (
    <div className={f.tl}>
      <div className={f.tlLabels}>
        {lanes.map((l) => (
          <span key={l.id + l.from}>{l.label}</span>
        ))}
      </div>
      <div className={f.tlTrack}>
        {p.route.deadline != null && (
          <span className={f.tlDeadline} style={{ left: pct(p.route.deadline) }}>
            <em>Your date</em>
          </span>
        )}
        <span className={f.tlHire} style={{ left: pct(p.route.hireTs) }}>
          <em>Offer</em>
        </span>
        {lanes.map((l) => (
          <div key={l.id + l.from} className={f.tlRow}>
            <span className={f.tlBar} style={{ left: pct(l.from), width: `max(6px, calc(${pct(l.to)} - ${pct(l.from)}))`, background: LANE_COLOUR[l.id], opacity: l.free ? 0.7 : 1 }} title={`${day(new Date(l.from))} to ${day(new Date(l.to))}`} />
          </div>
        ))}
        <div className={f.tlTicks}>
          {ticks.map((t) => (
            <span key={t} style={{ left: pct(t) }}>
              {fmt(t)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Download: the job ad on its own, or the plan with the sections they tick. */
function DownloadMenu({ company, role }: { company: Company; role: Role }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>(PDF_SECTIONS.map((s) => s.id));
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  const get = async (which: string, sections: string[]) => {
    setBusy(which);
    setErr("");
    try {
      await downloadPlanPdf(company, role, sections);
      setOpen(false);
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy("");
  };
  return (
    <div className={f.dl} ref={box}>
      <button className={f.ghost} aria-expanded={open} onClick={() => setOpen(!open)}>
        Download <span className={f.dlChev} aria-hidden />
      </button>
      {open && (
        <div className={f.dlMenu}>
          <button className={f.dlAd} disabled={!!busy} onClick={() => get("ad", ["ad"])}>
            <b>{busy === "ad" ? "Making your PDF…" : "Just the job ad"}</b>
            <span>Ready to post</span>
          </button>
          <p className={f.dlLabel}>Or pick what goes in your plan</p>
          {PDF_SECTIONS.map((s) => (
            <label key={s.id} className={f.dlRow}>
              <input type="checkbox" checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} />
              {s.label}
            </label>
          ))}
          <button className={f.heat} disabled={!!busy || !picked.length} onClick={() => get("plan", PDF_SECTIONS.map((s) => s.id).filter((id) => picked.includes(id)))}>
            {busy === "plan" ? "Making your PDF…" : "Download PDF"}
          </button>
          {err && <p className={f.err}>{err}</p>}
        </div>
      )}
    </div>
  );
}

function Head({ title, lede }: { title: string; lede?: React.ReactNode }) {
  return (
    <header className={f.head}>
      <h2>{title}</h2>
      {lede && <p className={f.lede}>{lede}</p>}
    </header>
  );
}

export default function FullPlan() {
  const { id } = useParams<{ id: string }>();
  const { ws, ready, setRole, setCompany } = useWorkspace();
  const role = ws.roles.find((r) => r.id === id);
  const [kind, setKind] = useState<Kind>("recommended");
  const p = useMemo(() => (role ? buildPack(role, ws.company, kind) : null), [role, ws.company, kind]);
  const [state, setState] = useState<"" | "sending" | "sent">("");
  const [err, setErr] = useState("");
  const [sentTo, setSentTo] = useState("");
  // The PDF shows every timeline step opened up.
  useEffect(() => {
    const open = () => document.querySelectorAll("details").forEach((d) => (d.open = true));
    window.addEventListener("beforeprint", open);
    return () => window.removeEventListener("beforeprint", open);
  }, []);
  if (!ready) return null;
  if (!role || !p)
    return (
      <div className={f.page} style={{ padding: 40 }}>
        Finish the role first. <Link href={role ? `/plan/role/${role.id}` : "/plan/start"}>Back</Link>
      </div>
    );

  const send = async () => {
    setState("sending");
    setErr("");
    // Goes to the email that unlocked the planner (the server checks the token).
    const r = await fetch("/api/plan/email", { method: "POST", headers: { "Content-Type": "application/json", "x-mf-lead": getLead()?.token ?? "" }, body: JSON.stringify({ company: ws.company, role }) }).then((x) => x.json()).catch(() => null);
    if (r?.ok) {
      setState("sent");
      setSentTo(r.dev ? "" : r.to || "");
      if (r.dev) setErr("This is the test server, so the email was saved locally rather than sent.");
    } else {
      setState("");
      setErr(r?.error || "Couldn't send just now.");
    }
  };

  const cap = p.capacity;
  const busiest = cap.stages.find((x) => x.name === cap.tight);

  return (
    <div className={f.page} data-plan-full>
      <header className={f.bar}>
        <Link href={`/plan/role/${role.id}`} className={f.back}>
          ← Back to the chat
        </Link>
        <div className={f.actions}>
          <DownloadMenu company={ws.company} role={role} />
          <button className={f.heat} disabled={state !== ""} onClick={send}>
            {state === "sent" ? "Emailed" : state === "sending" ? "Sending…" : "Email it to me"}
          </button>
        </div>
      </header>
      {(state === "sent" || err) && <div className={f.emailRow}>{state === "sent" && sentTo ? <span>Sent to {sentTo}. Check your inbox.</span> : <span className={f.err}>{err}</span>}</div>}
      <nav className={f.nav} aria-label="Sections">
        {NAV.map(([k, label]) => (
          <a key={k} href={`#${k}`}>
            {label}
          </a>
        ))}
      </nav>

      {/* At a glance */}
      <section className={`${f.band} ${f.top}`}>
        <div className={f.inner}>
          <header className={f.hero}>
            <h1>{p.title}</h1>
            <p className={f.lede}>{p.sentence}</p>
          </header>
          <dl className={f.stats}>
            <div>
              <dt>Accepted offer by</dt>
              <dd>{p.route.hire}</dd>
            </div>
            <div>
              <dt>Stop the ad at</dt>
              <dd>{cap.cap} applicants</dd>
            </div>
            <div>
              <dt>Salary</dt>
              <dd>{p.salary}</dd>
            </div>
            <div>
              <dt>Job ad</dt>
              <dd>{p.adScore} out of 100</dd>
            </div>
          </dl>
        </div>
      </section>

      <section id="timeline" className={`${f.band} ${f.deep}`}>
        <div className={f.inner}>
          <Head title="Your timeline" lede={`${p.route.onTime ? "On track for your date." : "Tight for your date, so start now."} ${p.route.trade}.`} />
          <div className={f.kinds} role="tablist" aria-label="Route">
            {KINDS.map((x) => (
              <button key={x.id} role="tab" aria-selected={kind === x.id} className={kind === x.id ? f.kindOn : ""} onClick={() => setKind(x.id)}>
                {x.label}
              </button>
            ))}
          </div>
          <div className={f.card}>
            <Timeline p={p} />
          </div>
          {/* Steps as a list: number, what, when, and a chevron to read the how (Andre 2026-12-03) */}
          <ol className={f.steps}>
            {p.route.steps.map((st, i) => (
              <li key={st.title + i}>
                <details className={f.step} open={i === 0}>
                  <summary>
                    <span className={f.stepNum}>{i + 1}</span>
                    <b>{st.title}</b>
                    <span className={f.when}>{st.when}</span>
                    <span className={f.chev} aria-hidden />
                  </summary>
                  <ul>
                    {st.tips.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="hire" className={f.band}>
        <div className={f.inner}>
          <Head title="Who you're hiring" lede={p.verdict.text} />
          <div className={f.card}>
            <dl className={f.facts}>
              {Object.entries(p.facts).map(([k, v]) => (
                <div key={k}>
                  <dt>{k[0].toUpperCase() + k.slice(1)}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <p className={f.body}>{p.why}</p>
            <h3 className={f.h3}>What they must bring</h3>
            <ul className={f.list}>
              {p.musts.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="applicants" className={`${f.band} ${f.deep}`}>
        <div className={f.inner}>
          <Head
            title="How many applicants to take"
            lede={`Go through new applicants every day, and take the ad down once you have 10 you'd be happy to interview. If you reach ${cap.cap} applicants first, take it down anyway: that's about two weeks of reading at ${cap.screenHours} hours a week.`}
          />
          <div className={f.rows}>
            {cap.stages.map((x) => (
              <div key={x.name} className={`${f.row} ${x.name === cap.tight ? f.pick : ""}`}>
                <div>
                  <b>{x.name}</b>
                  <span>
                    {x.who}, {x.minutes} minutes each, {x.hoursFree} hours a week
                  </span>
                </div>
                <strong>
                  {x.max}
                  <small>a week</small>
                </strong>
              </div>
            ))}
          </div>
          {busiest && (
            <p className={f.note}>
              {busiest.name} has the least room, so it decides your pace: {busiest.max} people a week.
            </p>
          )}
        </div>
      </section>

      <section id="interviews" className={f.band}>
        <div className={f.inner}>
          <Head title="Your interview process" lede={`${p.interviews.stages.length} stages, with a decision within ${p.interviews.days} days of the first interview.`} />
          <ol className={f.stageList}>
            {p.interviews.stages.map((x, i) => (
              <li key={i} className={f.card}>
                <span className={f.stepNum}>{i + 1}</span>
                <div>
                  <h3>{x.name}</h3>
                  <p className={f.meta}>
                    {x.minutes} minutes with {x.who.charAt(0).toLowerCase() + x.who.slice(1)}
                  </p>
                  {x.tests && <p className={f.body}>{x.tests}</p>}
                </div>
              </li>
            ))}
          </ol>
          {p.interviews.flags.map((x) => (
            <p key={x} className={f.flag}>
              {x}
            </p>
          ))}
        </div>
      </section>

      <section id="salary" className={`${f.band} ${f.deep}`}>
        <div className={f.inner}>
          <Head title="Salary" />
          <dl className={f.salary}>
            <div className={`${f.card} ${f.pick}`}>
              <dt>Your range</dt>
              <dd>{p.salary}</dd>
            </div>
            <div className={f.card}>
              <dt>The surveys</dt>
              <dd>{p.market}</dd>
              <p>{p.salaryNote}</p>
            </div>
            {p.ours && (
              <div className={f.card}>
                <dt>Our candidates</dt>
                <dd>{p.ours.range}</dd>
                <p>{p.ours.note}</p>
              </div>
            )}
          </dl>
        </div>
      </section>

      <section id="jd" className={f.band}>
        <div className={f.inner}>
          <Head title="Job description" />
          <dl className={`${f.card} ${f.jd}`}>
            {p.jd.map((x) => (
              <div key={x.k}>
                <dt>{x.k}</dt>
                <dd>{x.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="ad" className={`${f.band} ${f.deep}`}>
        <div className={f.inner}>
          <Head title="Your job ad" lede="Written from your plan. Fix any gaps below, or edit it yourself." />
          <AdEditor r={role} c={ws.company} onRole={(x) => setRole(role.id, x)} onCompany={setCompany} />
        </div>
      </section>

      <section className={f.band}>
        <div className={`${f.inner} ${f.closeWrap}`}>
          <div className={`heat-glow ${f.close}`}>
            <h2>Want help finding them?</h2>
            <p>We take your plan and go direct to the people who aren&apos;t looking, with a shortlist within a week.</p>
            <Link href="/start" className={f.white}>
              Talk to us →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
