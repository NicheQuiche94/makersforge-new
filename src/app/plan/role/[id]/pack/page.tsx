"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useWorkspace } from "@/lib/plan/model";
import { buildPack, type Pack } from "@/lib/plan/pack";
import { day, KINDS, type Kind } from "@/lib/compare";
import { getLead } from "@/lib/lead";
import { Logo } from "@/components/atoms/Logo";
import { AdText } from "../../../AdText";
import f from "./fullplan.module.css";

/* The full hiring plan: read it through, download it, email it. */
const TOC = [
  ["glance", "At a glance"],
  ["timeline", "Your timeline"],
  ["brief", "The hire"],
  ["capacity", "Capacity"],
  ["interviews", "Interview plan"],
  ["salary", "Salary"],
  ["jd", "Job description"],
  ["ad", "Job ad"],
] as const;

const LANE_COLOUR: Record<string, string> = { referral: "#ffb347", ads: "#ff7a2b", screen: "#ffd3b0", mf: "#ff3c00", interviews: "#0e0f11" };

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
            <span className={f.tlBar} style={{ left: pct(l.from), width: `max(6px, calc(${pct(l.to)} - ${pct(l.from)}))`, background: LANE_COLOUR[l.id], opacity: l.free ? 0.75 : 1 }} title={`${day(new Date(l.from))} to ${day(new Date(l.to))}`} />
          </div>
        ))}
        <div className={f.tlTicks}>
          {ticks.map((t) => (
            <span key={t} style={{ left: pct(t) }}>
              {day(new Date(t))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function FullPlan() {
  const { id } = useParams<{ id: string }>();
  const { ws, ready } = useWorkspace();
  const role = ws.roles.find((r) => r.id === id);
  const [kind, setKind] = useState<Kind>("recommended");
  const p = useMemo(() => (role ? buildPack(role, ws.company, kind) : null), [role, ws.company, kind]);
  const [state, setState] = useState<"" | "sending" | "sent">("");
  const [err, setErr] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [copied, setCopied] = useState(false);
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
      setSentTo(r.to || "");
    } else {
      setState("");
      setErr(r?.error || "Couldn't send just now.");
    }
  };

  return (
    <div className={f.page} data-plan-full>
      <header className={f.bar}>
        <Link href={`/plan/role/${role.id}`} className={f.back}>
          ← Back to the chat
        </Link>
        <span className={f.barTitle}>
          <Logo size={20} variant="mark" /> {p.title}
        </span>
        <div className={f.actions}>
          <button className={f.ghost} onClick={() => window.print()}>
            Download PDF
          </button>
          <button className={f.heat} disabled={state !== ""} onClick={send}>
            {state === "sent" ? "Emailed" : state === "sending" ? "Sending…" : "Email it to me"}
          </button>
        </div>
      </header>

      {(state === "sent" || err) && (
        <div className={f.emailRow}>
          {state === "sent" ? <span>Sent to {sentTo}. Check your inbox.</span> : <span className={f.err}>{err}</span>}
        </div>
      )}

      <div className={f.layout}>
        <nav className={f.toc}>
          {TOC.map(([k, label]) => (
            <a key={k} href={`#${k}`}>
              {label}
            </a>
          ))}
        </nav>

        <main className={f.doc}>
          <section id="glance" className={f.hero}>
            <p className={f.company}>{p.company} · Hiring plan</p>
            <h1>{p.title}</h1>
            <p className={f.sentence}>{p.sentence}</p>
            <div className={f.glance}>
              <div>
                <dt>Accepted offer by</dt>
                <dd>{p.route.hire}</dd>
              </div>
              <div>
                <dt>Applicant cap</dt>
                <dd>{p.capacity.cap}</dd>
              </div>
              <div>
                <dt>Salary</dt>
                <dd>{p.salary}</dd>
              </div>
              <div>
                <dt>Job ad score</dt>
                <dd>{p.adScore}/100</dd>
              </div>
            </div>
          </section>

          <section id="timeline" className={f.sec}>
            <h2>Your timeline</h2>
            <div className={f.kinds} role="tablist">
              {KINDS.map((x) => (
                <button key={x.id} role="tab" aria-selected={kind === x.id} className={kind === x.id ? f.kindOn : ""} onClick={() => setKind(x.id)}>
                  {x.label}
                </button>
              ))}
            </div>
            <p className={f.lede}>
              {p.route.onTime ? "On track for your date." : "Tight for your date: start now."} {p.route.trade}.
            </p>
            <Timeline p={p} />
            <ol className={f.steps}>
              {p.route.steps.map((st, i) => (
                <li key={st.title + i}>
                  <span className={f.stepNum}>{i + 1}</span>
                  <div>
                    <p className={f.when}>{st.when}</p>
                    <h3>{st.title}</h3>
                    <ul>
                      {st.tips.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section id="brief" className={f.sec}>
            <h2>The hire</h2>
            <p className={f.lede}>
              <b>{p.verdict.title}.</b> {p.verdict.text}
            </p>
            <dl className={f.facts}>
              {Object.entries(p.facts).map(([k, v]) => (
                <div key={k}>
                  <dt>{k[0].toUpperCase() + k.slice(1)}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <p className={f.why}>{p.why}</p>
            <h3>Must-haves</h3>
            <ul className={f.list}>
              {p.musts.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </section>

          <section id="capacity" className={f.sec}>
            <h2>How many you can handle</h2>
            <p className={f.lede}>
              Take any ad down at <b>{p.capacity.cap} applicants</b>: that&apos;s what {p.capacity.screenHours} hours a week of screening gets through in two weeks. The tightest stage sets your limit.
            </p>
            <table className={f.table}>
              <thead>
                <tr>
                  <th>Stage</th>
                  <th>Who</th>
                  <th>Minutes each</th>
                  <th>Hours a week</th>
                  <th>Max a week</th>
                </tr>
              </thead>
              <tbody>
                {p.capacity.stages.map((x) => (
                  <tr key={x.name} className={x.name === p.capacity.tight ? f.tight : ""}>
                    <td>{x.name}</td>
                    <td>{x.who}</td>
                    <td>{x.minutes}</td>
                    <td>{x.hoursFree}</td>
                    <td>
                      <b>{x.max}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section id="interviews" className={f.sec}>
            <h2>Interview plan</h2>
            <p className={f.lede}>
              {p.interviews.stages.length} stages, and a decision within <b>{p.interviews.days} days</b> of the first interview.
            </p>
            <ol className={f.stageList}>
              {p.interviews.stages.map((x, i) => (
                <li key={i}>
                  <b>{x.name}</b> · {x.minutes} minutes · {x.who}
                  {x.tests && <p>Tests: {x.tests}</p>}
                </li>
              ))}
            </ol>
            {p.interviews.flags.map((x) => (
              <p key={x} className={f.flag}>
                {x}
              </p>
            ))}
            <h3>KPIs to track</h3>
            <dl className={f.kpis}>
              {p.interviews.kpis.map((x) => (
                <div key={x.k}>
                  <dt>{x.k}</dt>
                  <dd>{x.v}</dd>
                  <p>{x.why}</p>
                </div>
              ))}
            </dl>
          </section>

          <section id="salary" className={f.sec}>
            <h2>Salary</h2>
            <div className={f.salary}>
              <div>
                <dt>Your range</dt>
                <dd>{p.salary}</dd>
              </div>
              <div>
                <dt>Market range</dt>
                <dd>{p.market}</dd>
              </div>
            </div>
            <p className={f.source}>{p.salaryNote}</p>
          </section>

          <section id="jd" className={f.sec}>
            <h2>Job description</h2>
            <dl className={f.jd}>
              {p.jd.map((x) => (
                <div key={x.k}>
                  <dt>{x.k}</dt>
                  <dd>{x.v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section id="ad" className={f.sec}>
            <div className={f.adHead}>
              <h2>Job ad</h2>
              <button
                className={f.ghost}
                onClick={() => {
                  navigator.clipboard?.writeText(p.ad.replace(/\*\*/g, ""));
                  setCopied(true);
                }}
              >
                {copied ? "Copied" : "Copy the ad"}
              </button>
            </div>
            <p className={f.lede}>
              Scores <b>{p.adScore}/100</b>: {p.adBand.toLowerCase()}.
            </p>
            {p.adFixes.length > 0 && (
              <div className={f.fixes}>
                {p.adFixes.map((x) => (
                  <p key={x.label}>
                    <b>{x.label}</b> (+{x.lost}): {x.fix}
                  </p>
                ))}
              </div>
            )}
            <AdText className={f.ad} text={p.ad} />
          </section>

          <section className={f.next}>
            <h2>Want help finding them?</h2>
            <p>Your plan is ready to hand to a MakersForge search: we go direct to the people who aren&apos;t looking, with a shortlist within a week.</p>
            <Link href="/start" className={f.heat}>
              Talk to us
            </Link>
          </section>
        </main>
      </div>
    </div>
  );
}
