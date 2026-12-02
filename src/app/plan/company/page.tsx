"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useWorkspace, type Company } from "@/lib/plan/model";
import { GENRES, MODELS } from "@/lib/hiringNeeds";
import s from "../plan.module.css";

const STEPS = ["Your studio", "Your team", "How you hire"];
const SIZES = ["1-10", "11-50", "51-200", "201-500", "500+"];
const STAGES = ["Bootstrapped", "Seed funded", "Series A or later", "Profitable", "Part of a larger group"];

export default function CompanyPage() {
  const { ws, ready, setCompany, save } = useWorkspace();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  if (!ready) return null;
  const c = ws.company;
  const set = (p: Partial<Company>) => setCompany(p);
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const prefill = async () => {
    setLoading(true);
    setErr("");
    const r = await fetch("/api/plan/prefill", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domain }) }).then((x) => x.json()).catch(() => null);
    setLoading(false);
    if (!r || r.error) return setErr(r?.error || "Couldn't reach that site. Fill it in below.");
    set({ domain: r.domain, name: c.name || r.name, about: c.about || r.about });
  };

  const pct = Math.round(((step + (ws.companyDone ? 1 : 0)) / STEPS.length) * 100);
  const finish = () => {
    save((w) => ({ ...w, companyDone: true }));
    router.push("/plan");
  };

  return (
    <div className={s.wrap}>
      <div className={s.narrow}>
        <p className={s.kicker}>
          Studio profile · {step + 1} of {STEPS.length}
        </p>
        <div className={s.bar} style={{ marginBottom: 22 }}>
          <i style={{ width: `${Math.max(8, pct)}%` }} />
        </div>
        <h1 className={s.h}>{STEPS[step]}</h1>
        <p className={s.lede}>You only fill this in once. Every role you plan uses it.</p>

        {step === 0 && (
          <div className={s.card}>
            {!c.name && (
              <div className={s.field}>
                <span>Your website</span>
                <div style={{ display: "flex", gap: 8 }}>
                  <input className={s.input} placeholder="studio.com" value={domain} onChange={(e) => setDomain(e.target.value)} onKeyDown={(e) => e.key === "Enter" && prefill()} />
                  <button className={s.btn} onClick={prefill} disabled={!domain || loading}>
                    {loading ? "Looking…" : "Fill it in"}
                  </button>
                </div>
                {err && <em>{err}</em>}
              </div>
            )}
            <label className={s.field}>
              <span>Studio name</span>
              <input className={s.input} value={c.name} onChange={(e) => set({ name: e.target.value })} />
            </label>
            <label className={s.field}>
              <span>What you do, in a line</span>
              <textarea className={s.textarea} value={c.about} onChange={(e) => set({ about: e.target.value })} />
            </label>
            <div className={s.grid2}>
              <label className={s.field}>
                <span>Where you're based</span>
                <input className={s.input} placeholder="London, UK" value={c.hq} onChange={(e) => set({ hq: e.target.value })} />
              </label>
              <label className={s.field}>
                <span>Your games</span>
                <input className={s.input} placeholder="Game names, comma separated" value={c.games} onChange={(e) => set({ games: e.target.value })} />
              </label>
            </div>
            <div className={s.field}>
              <span>Team size</span>
              <div className={s.chips}>
                {SIZES.map((x) => (
                  <button key={x} className={`${s.chip} ${c.size === x ? s.on : ""}`} onClick={() => set({ size: x })}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <div className={s.field}>
              <span>Stage</span>
              <div className={s.chips}>
                {STAGES.map((x) => (
                  <button key={x} className={`${s.chip} ${c.stage === x ? s.on : ""}`} onClick={() => set({ stage: x })}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <div className={s.field}>
              <span>Genres</span>
              <div className={s.chips}>
                {GENRES.map((x) => (
                  <button key={x} className={`${s.chip} ${c.genres.includes(x) ? s.on : ""}`} onClick={() => set({ genres: toggle(c.genres, x) })}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <div className={s.field}>
              <span>How you make money</span>
              <div className={s.chips}>
                {MODELS.map((x) => (
                  <button key={x} className={`${s.chip} ${c.model === x ? s.on : ""}`} onClick={() => set({ model: x })}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className={s.card}>
            <div className={s.field}>
              <span>Who's in the team now?</span>
              <em>Roughly, by area.</em>
            </div>
            <div className={s.grid2}>
              {(
                [
                  ["growth", "Growth and marketing"],
                  ["art", "Art and creative"],
                  ["product", "Product and design"],
                  ["eng", "Engineering"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className={s.field}>
                  <span>{label}</span>
                  <input className={s.input} type="number" min={0} value={c.team[k] || ""} onChange={(e) => set({ team: { ...c.team, [k]: +e.target.value || 0 } })} />
                </label>
              ))}
            </div>
            <div className={s.field}>
              <span>Do you have a recruiter, HR or TA person?</span>
              <div className={s.chips}>
                {[true, false].map((v) => (
                  <button key={String(v)} className={`${s.chip} ${c.hasTA === v ? s.on : ""}`} onClick={() => set({ hasTA: v })}>
                    {v ? "Yes" : "No"}
                  </button>
                ))}
              </div>
            </div>
            <div className={s.field}>
              <span>Who runs hiring day to day?</span>
              <div className={s.chips}>
                {(
                  [
                    ["founder", "A founder"],
                    ["manager", "The hiring manager"],
                    ["ta", "Our recruiter or TA"],
                  ] as const
                ).map(([v, l]) => (
                  <button key={v} className={`${s.chip} ${c.runner === v ? s.on : ""}`} onClick={() => set({ runner: v })}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <label className={s.field}>
              <span>Who usually interviews?</span>
              <input className={s.input} placeholder="e.g. CEO, Head of Art, one team member" value={c.interviewers} onChange={(e) => set({ interviewers: e.target.value })} />
            </label>
          </div>
        )}

        {step === 2 && (
          <div className={s.card}>
            <div className={s.field}>
              <span>Where can people work?</span>
              <div className={s.chips}>
                {(
                  [
                    ["remote", "Remote"],
                    ["hybrid", "Hybrid"],
                    ["onsite", "On-site"],
                  ] as const
                ).map(([v, l]) => (
                  <button key={v} className={`${s.chip} ${c.remote === v ? s.on : ""}`} onClick={() => set({ remote: v })}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <label className={s.field}>
              <span>Countries or time zones you hire in</span>
              <input className={s.input} placeholder="e.g. UK and EU, CET ±2" value={c.locations} onChange={(e) => set({ locations: e.target.value })} />
            </label>
            <div className={s.grid2}>
              <div className={s.field}>
                <span>Show salary in job ads?</span>
                <div className={s.chips}>
                  {[true, false].map((v) => (
                    <button key={String(v)} className={`${s.chip} ${c.showSalary === v ? s.on : ""}`} onClick={() => set({ showSalary: v })}>
                      {v ? "Yes" : "No"}
                    </button>
                  ))}
                </div>
                {!c.showSalary && <em>Ads with a salary get far more of the right applicants.</em>}
              </div>
              <div className={s.field}>
                <span>Visa sponsorship?</span>
                <div className={s.chips}>
                  {[true, false].map((v) => (
                    <button key={String(v)} className={`${s.chip} ${c.visa === v ? s.on : ""}`} onClick={() => set({ visa: v })}>
                      {v ? "Yes" : "No"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className={s.field}>
              <span>Currency</span>
              <div className={s.chips}>
                {(["GBP", "EUR", "USD"] as const).map((v) => (
                  <button key={v} className={`${s.chip} ${c.currency === v ? s.on : ""}`} onClick={() => set({ currency: v })}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <label className={s.field}>
              <span>Benefits</span>
              <textarea className={s.textarea} placeholder="One per line: equity, learning budget, flexible hours…" value={c.benefits} onChange={(e) => set({ benefits: e.target.value })} />
            </label>
          </div>
        )}

        <div className={s.nav}>
          {step > 0 ? (
            <button className={s.link} onClick={() => setStep(step - 1)}>
              ← Back
            </button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <button className={s.btn} onClick={() => setStep(step + 1)} disabled={step === 0 && !c.name}>
              Next
            </button>
          ) : (
            <button className={`${s.btn} ${s.heatBtn}`} onClick={finish}>
              Save studio profile
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
