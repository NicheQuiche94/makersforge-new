"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useWorkspace } from "@/lib/plan/model";
import { buildPack } from "@/lib/plan/pack";
import { EmailNotice } from "@/components/legal/EmailNotice";
import s from "../../../plan.module.css";
import { AdText } from "../../../AdText";

/* The finish line: a "pack ready" moment, the pack itself, and email delivery. */
const SPARKS = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2;
  const d = 140 + (i % 4) * 40;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.7, delay: (i % 5) * 0.05 };
});

export default function PackPage() {
  const { id } = useParams<{ id: string }>();
  const { ws, ready } = useWorkspace();
  const role = ws.roles.find((r) => r.id === id);
  const pack = useMemo(() => (role ? buildPack(role, ws.company) : null), [role, ws.company]);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"" | "sending" | "sent">("");
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  if (!ready) return null;
  if (!role || !pack)
    return (
      <div className={s.wrap}>
        <p>Finish the role first. <Link href={role ? `/plan/role/${role.id}` : "/plan"}>Back</Link></p>
      </div>
    );

  const send = async () => {
    setState("sending");
    setErr("");
    const r = await fetch("/api/plan/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, company: ws.company, role }) }).then((x) => x.json()).catch(() => null);
    if (r?.ok) setState("sent");
    else {
      setState("");
      setErr(r?.error || "Couldn't send just now.");
    }
  };

  return (
    <div className={s.wrap}>
      <div className={`${s.ready} ${s.noPrint}`}>
        {SPARKS.map((p, i) => (
          <i key={i} className={s.spark} style={{ left: "50%", top: "42%", ["--x" as string]: `${p.x}px`, ["--y" as string]: `${p.y}px`, animationDelay: `${p.delay}s` }} />
        ))}
        <p className={s.kicker} style={{ position: "relative" }}>Pack ready</p>
        <h1 className={s.h} style={{ position: "relative" }}>{pack.title}</h1>
        <p className={s.lede} style={{ margin: "0 auto 22px", position: "relative" }}>
          Everything decided before you go to market. We'll email it to you, so it lives wherever you keep things.
        </p>
        {state === "sent" ? (
          <p style={{ position: "relative", fontWeight: 800 }}>Sent. Check your inbox.</p>
        ) : (
          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", position: "relative" }}>
            <input className={s.input} style={{ maxWidth: 300 }} type="email" placeholder="you@studio.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className={`${s.btn} ${s.heatBtn}`} disabled={!email || state === "sending"} onClick={send}>
              {state === "sending" ? "Sending…" : "Email me the pack"}
            </button>
          </div>
        )}
        {err && <p className={s.muted} style={{ position: "relative" }}>{err}</p>}
        <div style={{ position: "relative", maxWidth: 520, margin: "12px auto 0" }}>
          <EmailNotice deliver="your hiring pack" about="hiring" />
        </div>
        <div style={{ display: "flex", gap: 16, justifyContent: "center", marginTop: 14, position: "relative" }}>
          <button className={s.link} onClick={() => window.print()}>Save as PDF</button>
          <Link className={s.link} href={`/plan/role/${role.id}`}>Edit this role</Link>
          <Link className={s.link} href="/plan">All roles</Link>
        </div>
      </div>

      <div className={s.narrow} style={{ maxWidth: 820, marginTop: 34, display: "grid", gap: 18 }}>
        <div className={s.card}>
          <p className={s.kicker}>The hire</p>
          <h2 className={s.h2}>{pack.sentence}</h2>
          <p className={s.muted}>{pack.why}</p>
        </div>
        <div className={s.card}>
          <p className={s.kicker}>Job description</p>
          <dl className={s.dl}>
            {pack.jd.map((x) => (
              <div key={x.k} style={{ display: "contents" }}>
                <dt>{x.k}</dt>
                <dd>{x.v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={s.grid2}>
          <div className={s.card}>
            <p className={s.kicker}>Applicant cap</p>
            <div className={s.big}>{pack.capacity.cap}</div>
            <p className={s.muted}>
              {pack.capacity.cvsPerWeek} CVs a week. Tightest stage: {pack.capacity.tight.toLowerCase()}, {pack.capacity.perWeek} a week.
            </p>
          </div>
          <div className={s.card}>
            <p className={s.kicker}>Salary</p>
            <div className={s.big} style={{ fontSize: 40 }}>{pack.salary}</div>
          </div>
        </div>
        <div className={s.card}>
          <p className={s.kicker}>Interview plan · decision within {pack.interviews.days} days</p>
          <ol className={s.steps}>
            {pack.interviews.stages.map((st, i) => (
              <li key={i} className={s.step}>
                <p>Stage {i + 1} · {st.who}</p>
                <h4>{st.name} · {st.minutes} minutes</h4>
              </li>
            ))}
          </ol>
          {pack.interviews.kpis.map((x) => (
            <p key={x.k} style={{ margin: "8px 0 0" }}>
              <b>{x.k}:</b> {x.v}
            </p>
          ))}
        </div>
        <div className={s.card}>
          <p className={s.kicker}>How you'll find them · accepted offer by {pack.route.hire}</p>
          <p className={s.muted}>{pack.route.trade}.</p>
          <ol className={s.steps}>
            {pack.route.steps.map((st) => (
              <li key={st.title} className={s.step}>
                <p>{st.when}</p>
                <h4>{st.title}</h4>
                <ul>{st.tips.map((t) => <li key={t}>{t}</li>)}</ul>
              </li>
            ))}
          </ol>
        </div>
        <div className={s.card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <p className={s.kicker}>Job ad · {pack.adScore}/100, {pack.adBand.toLowerCase()}</p>
            <button
              className={`${s.btn} ${s.ghost} ${s.noPrint}`}
              onClick={() => {
                navigator.clipboard?.writeText(pack.ad.replace(/\*\*/g, ""));
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy the ad"}
            </button>
          </div>
          <AdText className={s.pre} text={pack.ad} />
        </div>
      </div>
    </div>
  );
}
