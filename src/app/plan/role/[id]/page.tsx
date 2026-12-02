"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useWorkspace, type Role, type Stage } from "@/lib/plan/model";
import { adGrade, briefFor, capacity, interviewPlan, jobAd, progress, roleTitle, routeFor, SECTIONS, verdict, type SectionId } from "@/lib/plan/logic";
import { regionFor, REGIONS, salaryGuide, SALARY_NOTE, type Region } from "@/lib/plan/salary";
import { AREAS, HAVE, HOURS, LENGTH, PROBLEMS, SKILLS } from "@/lib/hiringNeeds";
import { HISTORY, STAKES, day } from "@/lib/compare";
import s from "../../plan.module.css";
import { AdText } from "../../AdText";

const CUR = { GBP: "£", EUR: "€", USD: "$" } as const;
const k = (n: number) => `${Math.round(n / 1000)}k`;

function Ring({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setP((value / max) * 100), 80);
    return () => clearTimeout(t);
  }, [value, max]);
  return (
    <div className={s.ring} style={{ ["--p" as string]: p }} aria-label={label}>
      <b>{value}</b>
    </div>
  );
}

export default function RolePage() {
  const { id } = useParams<{ id: string }>();
  const { ws, ready, setRole } = useWorkspace();
  const [cur, setCur] = useState<SectionId>("trigger");
  const [justDone, setJustDone] = useState<SectionId | null>(null);
  const role = ws.roles.find((r) => r.id === id);
  const c = ws.company;
  const [region, setRegion] = useState<Region>("west");
  useEffect(() => setRegion(regionFor(`${c.hq} ${c.locations}`)), [c.hq, c.locations]);
  const b = useMemo(() => (role ? briefFor(role, c) : null), [role, c]);

  if (!ready) return null;
  if (!role)
    return (
      <div className={s.wrap}>
        <p>That role isn't here. <Link href="/plan">Back to your roles</Link></p>
      </div>
    );

  const r = role;
  const set = (p: Partial<Role>) => setRole(r.id, p);
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const isDone = (sid: SectionId) => r.done.includes(sid);
  const idx = SECTIONS.findIndex((x) => x.id === cur);
  const complete = () => {
    if (!isDone(cur)) set({ done: [...r.done, cur] });
    setJustDone(cur);
  };
  const next = () => {
    setJustDone(null);
    const n = SECTIONS[idx + 1];
    if (n) setCur(n.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const pct = progress(r);
  const shown = justDone === cur || isDone(cur);

  const v = verdict(r, b ?? undefined);
  const cap = capacity(r);
  const iv = interviewPlan(r);
  const route = b?.kind === "hire" ? routeFor(r, c) : null;
  const guide = b?.kind === "hire" ? salaryGuide(r.skills.find((x) => (r.have[x] ?? "none") !== "yes"), b.level, region) : null;
  const g = isDone("salary") || cur === "ad" ? adGrade(r, c) : null;

  const canComplete: Record<SectionId, boolean> = {
    trigger: !!r.task && !!r.revenue && !!r.now,
    brief: b?.kind === "hire" || b?.kind === "none",
    capacity: r.stages.length > 0 && r.screenHours > 0,
    interviews: r.stages.length > 0,
    route: !!r.needBy,
    salary: r.salaryMax > 0,
    ad: b?.kind === "hire",
  };
  const setStage = (i: number, p: Partial<Stage>) => set({ stages: r.stages.map((x, j) => (j === i ? { ...x, ...p } : x)) });

  return (
    <div className={s.wrap}>
      <div className={s.noPrint} style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 22 }}>
        <div style={{ flex: 1 }}>
          <p className={s.kicker}>Hiring pack</p>
          <h1 className={s.h} style={{ marginBottom: 12 }}>{roleTitle(r, c)}</h1>
          <div className={s.bar}>
            <i style={{ width: `${Math.max(3, pct)}%` }} />
          </div>
        </div>
        <span className={s.pct}>{pct}%</span>
      </div>

      <div className={s.layout}>
        <nav className={s.rail} aria-label="Sections">
          {SECTIONS.map((x, i) => (
            <button key={x.id} className={`${s.railItem} ${cur === x.id ? s.cur : ""}`} onClick={() => { setJustDone(null); setCur(x.id); }}>
              <span className={`${s.dot} ${isDone(x.id) ? s.dotDone : ""}`}>{isDone(x.id) ? "✓" : i + 1}</span>
              {x.title}
            </button>
          ))}
          {pct === 100 && (
            <Link href={`/plan/role/${r.id}/pack`} className={`${s.btn} ${s.heatBtn}`} style={{ marginTop: 10 }}>
              Open your pack
            </Link>
          )}
        </nav>

        <section>
          <h2 className={s.h2}>{SECTIONS[idx].title}</h2>

          {/* 1. Triggers to hire */}
          {cur === "trigger" && (
            <div className={s.card}>
              <label className={s.field}>
                <span>What needs doing?</span>
                <em>The work, not the job title.</em>
                <textarea className={s.textarea} placeholder="e.g. Scale paid UA on our new puzzle game profitably" value={r.task} onChange={(e) => set({ task: e.target.value })} />
              </label>
              <div className={s.field}>
                <span>Is it revenue critical?</span>
                <div className={s.chips}>
                  {(["yes", "no"] as const).map((x) => (
                    <button key={x} className={`${s.chip} ${r.revenue === x ? s.on : ""}`} onClick={() => set(x === "no" ? { revenue: x, now: "no" } : { revenue: x, now: r.now === "no" ? "" : r.now })}>
                      {x === "yes" ? "Yes" : "No"}
                    </button>
                  ))}
                </div>
              </div>
              {r.revenue === "yes" && (
                <div className={s.field}>
                  <span>Is it revenue critical right now?</span>
                  <div className={s.chips}>
                    {(["yes", "no"] as const).map((x) => (
                      <button key={x} className={`${s.chip} ${r.now === x ? s.on : ""}`} onClick={() => set({ now: x })}>
                        {x === "yes" ? "Yes, now" : "Not yet"}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. What am I hiring for */}
          {cur === "brief" && (
            <div className={s.card}>
              <div className={s.field}>
                <span>What's the problem behind it?</span>
                <div className={s.opts}>
                  {PROBLEMS.map((p) => (
                    <button key={p.id} className={`${s.opt} ${r.problem === p.id ? s.on : ""}`} onClick={() => set({ problem: p.id, skills: r.skills.length ? r.skills : p.skills, have: r.skills.length ? r.have : {} })}>
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className={s.field}>
                <span>What does success look like?</span>
                <em>The outcome you're hiring for, in a sentence.</em>
                <input className={s.input} placeholder="e.g. scale spend to £100k a month at 110% D90 ROAS" value={r.outcome} onChange={(e) => set({ outcome: e.target.value })} />
              </label>
              <div className={s.field}>
                <span>What expertise does it take?</span>
                {AREAS.map((a) => (
                  <div key={a.id} style={{ marginTop: 6 }}>
                    <p className={s.muted} style={{ margin: "4px 0 6px", fontWeight: 800 }}>{a.label}</p>
                    <div className={s.chips}>
                      {SKILLS.filter((x) => x.area === a.id).map((x) => (
                        <button key={x.id} className={`${s.chip} ${r.skills.includes(x.id) ? s.on : ""}`} onClick={() => set({ skills: toggle(r.skills, x.id) })}>
                          {x.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {r.skills.map((sk) => (
                <div key={sk} className={s.field}>
                  <span>Does someone in the team have {SKILLS.find((x) => x.id === sk)?.label.toLowerCase()}, and the time?</span>
                  <div className={s.chips}>
                    {HAVE.map((h) => (
                      <button key={h.id} className={`${s.chip} ${(r.have[sk] ?? "") === h.id ? s.on : ""}`} onClick={() => set({ have: { ...r.have, [sk]: h.id } })}>
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div className={s.grid2}>
                <div className={s.field}>
                  <span>How much work is there?</span>
                  <div className={s.chips}>
                    {HOURS.map((h) => (
                      <button key={h.id} className={`${s.chip} ${r.hours === h.id ? s.on : ""}`} onClick={() => set({ hours: h.id })}>
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className={s.field}>
                  <span>For how long?</span>
                  <div className={s.chips}>
                    {LENGTH.map((l) => (
                      <button key={l.id} className={`${s.chip} ${r.length === l.id ? s.on : ""}`} onClick={() => set({ length: l.id })}>
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. Capacity */}
          {cur === "capacity" && (
            <div className={s.card}>
              <p className={s.muted} style={{ marginTop: 0 }}>The tightest stage sets your limit. Add the time each person can really give in a week.</p>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Stage</th>
                    <th>Who</th>
                    <th>Minutes each</th>
                    <th>Hours free a week</th>
                    <th>Max a week</th>
                  </tr>
                </thead>
                <tbody>
                  {cap.perStage.map((st, i) => (
                    <tr key={i} className={st === cap.tight ? s.tight : ""}>
                      <td><input value={st.name} onChange={(e) => setStage(i, { name: e.target.value })} /></td>
                      <td><input value={st.who} onChange={(e) => setStage(i, { who: e.target.value })} /></td>
                      <td><input type="number" min={5} value={st.minutes} onChange={(e) => setStage(i, { minutes: +e.target.value })} /></td>
                      <td><input type="number" min={0} value={st.hoursFree} onChange={(e) => setStage(i, { hoursFree: +e.target.value })} /></td>
                      <td><b>{st.max}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className={s.nav} style={{ marginTop: 10 }}>
                <button className={s.link} onClick={() => set({ stages: [...r.stages, { name: "New stage", who: "", minutes: 45, hoursFree: 3 }] })}>+ Add a stage</button>
                {r.stages.length > 1 && <button className={s.link} onClick={() => set({ stages: r.stages.slice(0, -1) })}>Remove last</button>}
              </div>
              <label className={s.field} style={{ marginTop: 12 }}>
                <span>Hours a week someone can give to reading CVs</span>
                <input className={s.input} type="number" min={1} value={r.screenHours} onChange={(e) => set({ screenHours: +e.target.value })} />
              </label>
            </div>
          )}

          {/* 4. Interview plan */}
          {cur === "interviews" && (
            <div className={s.card}>
              <ol className={s.steps}>
                {r.stages.map((st, i) => (
                  <li key={i} className={s.step}>
                    <p>Stage {i + 1} · {st.who || "Who?"}</p>
                    <h4>{st.name} · {st.minutes} minutes</h4>
                  </li>
                ))}
              </ol>
              <label className={s.field} style={{ marginTop: 16 }}>
                <span>Days from first interview to offer: {r.daysTarget}</span>
                <input type="range" min={5} max={45} value={r.daysTarget} onChange={(e) => set({ daysTarget: +e.target.value })} />
              </label>
              <p className={s.muted}>Edit the stages in "How many can you handle?".</p>
            </div>
          )}

          {/* 5. Route */}
          {cur === "route" && (
            <div className={s.card}>
              <label className={s.field}>
                <span>When do you need an accepted offer by?</span>
                <input className={s.input} type="date" value={r.needBy} onChange={(e) => set({ needBy: e.target.value })} />
              </label>
              <div className={s.field}>
                <span>How important is this hire?</span>
                <div className={s.chips}>
                  {STAKES.map((x) => (
                    <button key={x.id} className={`${s.chip} ${r.stakes === x.id ? s.on : ""}`} onClick={() => set({ stakes: x.id })}>
                      {x.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className={s.field}>
                <span>Have you hired a role like this before?</span>
                <div className={s.chips}>
                  {HISTORY.map((x) => (
                    <button key={x.id} className={`${s.chip} ${r.history === x.id ? s.on : ""}`} onClick={() => set({ history: x.id })}>
                      {x.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. Salary */}
          {cur === "salary" && (
            <div className={s.card}>
              {guide ? (
                <>
                  <div className={s.field}>
                    <span>Where are you hiring?</span>
                    <div className={s.chips}>
                      {REGIONS.map((x) => (
                        <button key={x.id} className={`${s.chip} ${region === x.id ? s.on : ""}`} onClick={() => setRegion(x.id)}>
                          {x.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className={s.kicker}>Market range, {b?.kind === "hire" ? b.level.toLowerCase() : ""}</p>
                  <div className={s.big}>
                    {CUR[guide.cur]}{k(guide.min)} to {CUR[guide.cur]}{k(guide.max)}
                  </div>
                  <p className={s.muted}>{SALARY_NOTE}</p>
                  <div className={s.grid2} style={{ marginTop: 14 }}>
                    <label className={s.field}>
                      <span>Your range from ({c.currency})</span>
                      <input className={s.input} type="number" step={1000} value={r.salaryMin || ""} placeholder={String(guide.min)} onChange={(e) => set({ salaryMin: +e.target.value })} />
                    </label>
                    <label className={s.field}>
                      <span>To</span>
                      <input className={s.input} type="number" step={1000} value={r.salaryMax || ""} placeholder={String(guide.max)} onChange={(e) => set({ salaryMax: +e.target.value })} />
                    </label>
                  </div>
                  {!r.salaryMax && (
                    <button className={s.link} onClick={() => set({ salaryMin: guide.min, salaryMax: guide.max })}>
                      Use the market range
                    </button>
                  )}
                </>
              ) : (
                <p>Finish "What you're hiring for" first.</p>
              )}
            </div>
          )}

          {/* 7. JD + job ad */}
          {cur === "ad" && (
            <div className={s.card}>
              {b?.kind === "hire" ? (
                <>
                  <p className={s.muted} style={{ marginTop: 0 }}>
                    Built from your studio profile and this role. Edit it anywhere you post it.
                  </p>
                  <AdText className={s.pre} text={jobAd(r, c)} />
                </>
              ) : (
                <p>Finish "What you're hiring for" first.</p>
              )}
            </div>
          )}

          {/* Payoffs */}
          {shown && cur === "trigger" && v.kind !== "open" && (
            <div className={s.payoff}>
              <p className={s.kicker}>Verdict</p>
              <h3>{v.title}</h3>
              <p>{v.text}</p>
            </div>
          )}
          {shown && cur === "brief" && b && (
            <div className={s.payoff}>
              {b.kind === "hire" ? (
                <>
                  <p className={s.kicker}>Your hire</p>
                  <h3>{b.sentence}</h3>
                  <p style={{ marginTop: 6 }}>{b.why}</p>
                  {b.more.length > 0 && <p className={s.muted} style={{ marginTop: 8 }}>Next gap after this one: {b.more.join(", ")}.</p>}
                </>
              ) : (
                <>
                  <p className={s.kicker}>No hire needed yet</p>
                  <p>{b.reason}</p>
                </>
              )}
            </div>
          )}
          {shown && cur === "capacity" && (
            <div className={s.payoff}>
              <p className={s.kicker}>Your applicant cap</p>
              <div className={s.big}>{cap.cap}</div>
              <p>
                Take any ad down at {cap.cap} applicants: that's what you can read in two weeks ({cap.cvsPerWeek} CVs a week). Your tightest stage is{" "}
                <b>{cap.tight.name.toLowerCase()}</b>, at {cap.interviewsPerWeek} a week.
              </p>
            </div>
          )}
          {shown && cur === "interviews" && (
            <div className={s.payoff} style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
              <Ring value={iv.score} max={5} label="Process score out of 5" />
              <div style={{ flex: 1, minWidth: 240 }}>
                <p className={s.kicker}>Process score, out of 5</p>
                {iv.flags.length ? iv.flags.map((f) => <p key={f} className={s.flag}>{f}</p>) : <p>A tight, candidate-friendly process. Keep it that way.</p>}
                <p className={s.kicker} style={{ marginTop: 14 }}>KPIs to track</p>
                {iv.kpis.map((x) => (
                  <p key={x.k} style={{ margin: "4px 0" }}>
                    <b>{x.k}:</b> {x.v}. <span className={s.muted}>{x.why}</span>
                  </p>
                ))}
              </div>
            </div>
          )}
          {shown && cur === "route" && route && (
            <div className={s.payoff}>
              <p className={s.kicker}>{route.onTime ? "On track for your date" : "Tight for your date"}</p>
              <div className={s.big}>{day(new Date(route.hire))}</div>
              <p style={{ marginBottom: 12 }}>Accepted offer by this date. {route.trade}.</p>
              <ol className={s.steps}>
                {route.steps.map((st) => (
                  <li key={st.id + st.title} className={s.step}>
                    <p>{st.when}</p>
                    <h4>{st.title}</h4>
                    <ul>{st.tips.map((t) => <li key={t}>{t}</li>)}</ul>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {shown && cur === "salary" && r.salaryMax > 0 && guide && (
            <div className={s.payoff}>
              <p className={s.kicker}>Your range</p>
              <h3>
                {CUR[c.currency]}{k(r.salaryMin)} to {CUR[c.currency]}{k(r.salaryMax)}
              </h3>
              <p>
                {r.salaryMax < guide.min
                  ? "Below the market range. Expect fewer of the right people to reply, or hire a level down."
                  : r.salaryMin > guide.max
                    ? "Above the market range. You'll stand out, so make the ad say so."
                    : "In line with the market."}
              </p>
            </div>
          )}
          {shown && cur === "ad" && g && (
            <div className={s.payoff} style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
              <Ring value={g.score} label="Job ad score out of 100" />
              <div style={{ flex: 1, minWidth: 240 }}>
                <p className={s.kicker}>Job ad score</p>
                <h3>{g.band.label}</h3>
                {g.fixes.map((f) => (
                  <p key={f.label} className={s.flag}>
                    <b>{f.label}</b> (+{f.lost}): {f.fix}
                  </p>
                ))}
              </div>
            </div>
          )}

          <div className={`${s.nav} ${s.noPrint}`}>
            <span />
            {!shown ? (
              <button className={`${s.btn} ${s.heatBtn}`} disabled={!canComplete[cur]} onClick={complete}>
                Done
              </button>
            ) : idx < SECTIONS.length - 1 ? (
              <button className={s.btn} onClick={next}>
                Next: {SECTIONS[idx + 1].title}
              </button>
            ) : pct === 100 ? (
              <Link href={`/plan/role/${r.id}/pack`} className={`${s.btn} ${s.heatBtn}`}>
                Your pack is ready
              </Link>
            ) : (
              <span className={s.muted}>Finish the sections without a tick to complete your pack.</span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
