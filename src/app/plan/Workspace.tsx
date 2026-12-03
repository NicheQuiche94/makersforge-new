"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/atoms/Logo";
import { useWorkspace, type Company, type Msg, type Role } from "@/lib/plan/model";
import { adGrade, briefFor, capacity, interviewPlan, jobAd, ROLE_COLOURS, roleInitials, roleTitle, routeFor, SECTIONS, verdict, type SectionId } from "@/lib/plan/logic";
import { COMPANY_FIELDS, companyMissing, companyPct, rolePct, sectionStatus } from "@/lib/plan/status";
import { candidateGuide, regionFor, salaryGuide, SALARY_NOTE } from "@/lib/plan/salary";
import { day } from "@/lib/compare";
import { getLead } from "@/lib/lead";
import { useDictation } from "./useDictation";
import { AdEditor } from "./AdEditor";
import { GAME_PICKER, Picker, pickerFor, type PickApply, type PickerSpec } from "./Picker";
import s from "./app.module.css";

const CUR = { GBP: "£", EUR: "€", USD: "$" } as const;
const k = (n: number) => `${Math.round(n / 1000)}k`;

/* ---------- Animated rings ---------- */
function Ring({ value, max = 100, cls, children }: { value: number; max?: number; cls: string; children: React.ReactNode }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setP((value / max) * 100), 60);
    return () => clearTimeout(t);
  }, [value, max]);
  return (
    <div className={cls} style={{ ["--p" as string]: p }}>
      {children}
    </div>
  );
}

/** Tracks which ids just became done, for the light-up animation. */
function useJustDone(doneIds: string[]) {
  const prev = useRef<Set<string> | null>(null);
  const [lit, setLit] = useState<string[]>([]);
  const key = doneIds.join(",");
  useEffect(() => {
    if (prev.current) {
      const fresh = doneIds.filter((d) => !prev.current!.has(d));
      if (fresh.length) {
        setLit(fresh);
        const t = setTimeout(() => setLit([]), 1500);
        prev.current = new Set(doneIds);
        return () => clearTimeout(t);
      }
    }
    prev.current = new Set(doneIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return lit;
}

/* ---------- Sidebar ---------- */
function Sidebar({ company, roles, active, onNewRole, onJump, onReset }: { company: Company; roles: Role[]; active: string; onNewRole: () => void; onJump: (id: SectionId) => void; onReset: () => void }) {
  // Progress as a quiet count, not a bar (a bar reads like a control).
  const doneOf = (done: number, total: number, colour: string) =>
    done >= total ? (
      <span className={s.doneMark} style={{ background: colour }} aria-label="Complete">
        ✓
      </span>
    ) : (
      <span className={s.count}>
        {done} of {total}
      </span>
    );
  const studioDone = COMPANY_FIELDS.filter((f) => f.ok(company)).length;
  return (
    <aside className={s.side}>
      <Link href="/plan" className={s.brand} aria-label="MakersForge">
        <Logo size={40} />
      </Link>
      <p className={s.group}>Studio</p>
      <Link href="/plan/studio" className={`${s.item} ${s.studioItem} ${active === "studio" ? s.active : ""}`}>
        <span className={s.studioHex}>{(company.name || "S").trim()[0]?.toUpperCase()}</span>
        <span className={s.itemName}>{company.name || "Your studio"}</span>
        {doneOf(studioDone, COMPANY_FIELDS.length, "var(--heat)")}
      </Link>
      <p className={s.group}>Roles</p>
      {roles.map((r, i) => {
        const on = active === r.id;
        const st = sectionStatus(r, company);
        const colour = ROLE_COLOURS[i % ROLE_COLOURS.length];
        const title = roleTitle(r, company);
        return (
          <div key={r.id} style={{ ["--role" as string]: colour }}>
            <Link href={`/plan/role/${r.id}`} className={`${s.item} ${s.roleItem} ${on ? s.active : ""}`}>
              <span className={s.roleTile}>{roleInitials(title)}</span>
              <span className={s.itemName}>{title}</span>
              {doneOf(SECTIONS.filter((x) => st[x.id].done).length, SECTIONS.length, colour)}
            </Link>
            {on && (
              <div className={s.sections}>
                {SECTIONS.map((x) => (
                  <button key={x.id} className={`${s.sec} ${!st[x.id].done && SECTIONS.find((y) => !st[y.id].done)?.id === x.id ? s.secNow : ""}`} onClick={() => onJump(x.id)}>
                    <span className={`${s.tick} ${st[x.id].done ? s.tickRole : ""}`}>{st[x.id].done ? "✓" : ""}</span>
                    {x.short}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <button className={s.add} onClick={onNewRole} disabled={companyMissing(company).length > 0} title={companyMissing(company).length ? "Finish your studio profile first" : ""}>
        + Plan a new role
      </button>
      <p className={s.sideFoot}>
        Your plans are saved to your email, so you can open them on any device.
        <button
          className={s.reset}
          onClick={() => {
            if (window.confirm("Start over? This clears your studio and every role in this browser.")) onReset();
          }}
        >
          Start over
        </button>
      </p>
    </aside>
  );
}

/* ---------- Click the role title to rename it ---------- */
function TitleEdit({ title, onRename }: { title: string; onRename: (t: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(title);
  const done = () => {
    setEditing(false);
    if (v.trim() !== title) onRename(v.trim());
  };
  return editing ? (
    <input
      className={s.titleInput}
      autoFocus
      value={v}
      placeholder="Name this role"
      onChange={(e) => setV(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => {
        if (e.key === "Enter") done();
        if (e.key === "Escape") {
          setV(title);
          setEditing(false);
        }
      }}
    />
  ) : (
    <h1>
      <button className={s.titleBtn} title="Rename this role" onClick={() => { setV(title); setEditing(true); }}>
        {title}
        <span className={`${s.pencil} ${s.pencilHint}`} aria-hidden>✎</span>
      </button>
    </h1>
  );
}

/* ---------- Conversation ---------- */
function Chat({ title, sub, messages, onSend, busy, picker, onRename, notice }: { title: string; sub: string; messages: Msg[]; onSend: (t: string, apply?: PickApply) => void; busy: boolean; picker?: PickerSpec; onRename?: (t: string) => void; notice?: React.ReactNode }) {
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const dictation = useDictation(setText);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, busy]);
  const last = messages.at(-1);
  const send = (t: string, apply?: PickApply) => {
    if (!t.trim() || busy) return;
    if (dictation.listening) dictation.stop();
    onSend(t.trim(), apply);
    setText("");
  };
  return (
    <section className={s.main} data-chat-lane>
      <header className={s.head}>
        <div>
          {onRename ? <TitleEdit title={title} onRename={onRename} /> : <h1>{title}</h1>}
          <p>{sub}</p>
        </div>
      </header>
      {notice}
      <div className={s.thread}>
        {messages.map((m, i) => (
          <div key={i} className={`${s.row} ${m.role === "user" ? s.rowUser : ""}`}>
            {m.role === "assistant" && (
              <span className={s.avatar}>
                <Logo size={16} variant="mark" />
              </span>
            )}
            <div className={s.bubble}>{m.text}</div>
          </div>
        ))}
        {busy && (
          <div className={s.row}>
            <span className={s.avatar}>
              <Logo size={16} variant="mark" />
            </span>
            <div className={`${s.bubble} ${s.typing}`}>
              <i />
              <i />
              <i />
            </div>
          </div>
        )}
        <div ref={end} />
      </div>
      {!busy && last?.role === "assistant" && picker ? (
        <Picker key={messages.length} spec={picker} onSend={send} />
      ) : !busy && last?.role === "assistant" && last.chips?.length ? (
        <div className={s.chips}>
          {last.chips.map((c) => (
            <button key={c} className={s.chip} onClick={() => send(c)}>
              {c}
            </button>
          ))}
        </div>
      ) : null}
      <div className={s.composer}>
        <textarea
          rows={1}
          placeholder={dictation.listening ? "Listening… speak now" : dictation.supported ? "Type or dictate your answer…" : "Type your answer…"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
        />
        {dictation.supported && (
          <button
            type="button"
            className={`${s.mic} ${dictation.listening ? s.micOn : ""}`}
            onClick={() => (dictation.listening ? dictation.stop() : dictation.start(text))}
            aria-label={dictation.listening ? "Stop dictating" : "Dictate your answer"}
            title={dictation.listening ? "Stop dictating" : "Dictate your answer"}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
          </button>
        )}
        <button className={s.send} disabled={!text.trim() || busy} onClick={() => send(text)} aria-label="Send">
          ↑
        </button>
      </div>
    </section>
  );
}

/* ---------- Inspector: studio ---------- */
function StudioInspector({ c, onNewRole }: { c: Company; onNewRole: () => void }) {
  const pct = companyPct(c);
  const done = COMPANY_FIELDS.filter((f) => f.ok(c)).map((f) => f.key);
  const lit = useJustDone(done);
  return (
    <aside className={s.insp}>
      <div className={s.inspHead}>
        <Ring value={pct} cls={s.pctRing}>
          <em>{pct}%</em>
        </Ring>
        <div>
          <b>Studio profile</b>
          <span>Filled once, used for every role</span>
        </div>
      </div>
      <div className={s.blocks}>
        {COMPANY_FIELDS.map((f) => {
          const ok = f.ok(c);
          return (
            <div key={f.key} className={`${s.block} ${ok ? "" : s.pending} ${lit.includes(f.key) ? s.justDone : ""}`}>
              {lit.includes(f.key) && <Confetti />}
              <h3>
                <span className={`${s.tick} ${ok ? s.tickOn : ""}`}>{ok ? "✓" : ""}</span>
                {f.label}
              </h3>
              {/* Fills in live as the parts arrive, ticks when the group is complete */}
              {f.show(c) ? <p className={s.lead}>{f.show(c)}</p> : null}
              {!ok && <div className={s.skel} style={{ width: f.show(c) ? "35%" : "60%" }} />}
            </div>
          );
        })}
      </div>
      {pct === 100 && (
        // Creates the role and opens it directly (no redirect page in between).
        <button className={s.cta} onClick={onNewRole} style={{ border: 0, font: "inherit", cursor: "pointer", width: "calc(100% - 40px)" }}>
          Plan your first role
        </button>
      )}
    </aside>
  );
}

/* ---------- Confetti: a small burst when a section completes ---------- */
const BITS = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.2;
  const d = 60 + (i % 5) * 22;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8 - 20, r: (i * 47) % 360, delay: (i % 4) * 0.04, c: ["#ffb347", "#ff7a2b", "#ff5d00", "#c72e00", "#0e0f11"][i % 5] };
});
function Confetti() {
  return (
    <span className={s.confetti} aria-hidden>
      {BITS.map((b, i) => (
        <i key={i} style={{ background: b.c, ["--x" as string]: `${b.x}px`, ["--y" as string]: `${b.y}px`, ["--r" as string]: `${b.r}deg`, animationDelay: `${b.delay}s` }} />
      ))}
    </span>
  );
}

/* What each section's block will hold, shown before it's built (so they know what's coming). */
const PREVIEW: Record<SectionId, string> = {
  trigger: "A straight answer. Hire, give it to the team, or plan it for later.",
  brief: "What you're really hiring for, with the level, hours, contract or permanent, and must-haves.",
  capacity: "How many applicants your team can handle, so the ad comes down in time.",
  interviews: "Your stages, who runs them and what each one covers.",
  route: "A dated timeline from today to an accepted offer.",
  salary: "Your range against the market, from 2026 games salary surveys and our placements.",
  ad: "Your job description and a job ad, scored out of 100.",
};

/* ---------- Inspector: the pack ---------- */
function PackBlock({ id, ok, missing, lit, children }: { id: SectionId; ok: boolean; missing?: string; lit: boolean; children: React.ReactNode }) {
  const x = SECTIONS.find((y) => y.id === id)!;
  return (
    <div id={`blk-${id}`} className={`${s.block} ${ok ? "" : s.pending} ${lit ? s.justDone : ""}`}>
      {lit && <Confetti />}
      <h3>
        <span className={`${s.tick} ${ok ? s.tickOn : ""}`}>{ok ? "✓" : ""}</span>
        {x.title}
      </h3>
      {ok ? (
        children
      ) : (
        <>
          <p className={s.preview}>{PREVIEW[id]}</p>
          {missing && missing !== "no hire needed yet" && <p className={s.waiting}>Needs: {missing.replace(/ \(.*$/, "").replace(/:.*$/, "")}</p>}
          <div className={s.skel} style={{ width: "70%" }} />
        </>
      )}
    </div>
  );
}

function PackInspector({ r, c, onRole, onCompany }: { r: Role; c: Company; onRole: (p: Partial<Role>) => void; onCompany: (p: Partial<Company>) => void }) {
  const st = sectionStatus(r, c);
  const pct = rolePct(r, c);
  const doneIds = SECTIONS.filter((x) => st[x.id].done).map((x) => x.id as string);
  const lit = useJustDone(doneIds);
  const b = briefFor(r, c);
  const v = verdict(r, b);
  const hire = b.kind === "hire" ? b : null;

  const cap = capacity(r);
  const iv = interviewPlan(r);
  const route = st.route.done && hire ? routeFor(r, c) : null;
  const guide = hire ? salaryGuide(r.skills.find((x) => (r.have[x] ?? "none") !== "yes"), hire.level, regionFor(`${c.hq} ${c.locations}`)) : null;
  const ours = hire ? candidateGuide(r.skills.find((x) => (r.have[x] ?? "none") !== "yes"), hire.level, regionFor(`${c.hq} ${c.locations}`)) : null;
  const g = st.ad.done ? adGrade(r, c) : null;

  return (
    <aside className={s.insp}>
      {/* One answer, several sections done: a combo (Andre 2026-12-03) */}
      {lit.length > 1 && (
        <div key={lit.join()} className={s.combo} aria-live="polite">
          <Confetti />
          <Confetti />
          <b>×{lit.length}</b>
          <span>in one go</span>
        </div>
      )}
      <div className={s.inspHead}>
        <Ring value={pct} cls={s.pctRing}>
          <em>{pct}%</em>
        </Ring>
        <div>
          <b>Hiring pack</b>
          <span>{pct === 100 ? "Ready to open and email" : "Builds as you answer"}</span>
        </div>
      </div>
      {pct === 100 && (
        <Link className={s.cta} href={`/plan/role/${r.id}/pack`} style={{ marginTop: 16 }}>
          Open your plan full screen
        </Link>
      )}
      <div className={s.blocks}>
        <PackBlock id="trigger" ok={st.trigger.done} missing={st.trigger.missing[0]} lit={lit.includes("trigger")}>
          <p className={s.lead}>{v.title}</p>
          <p className={s.note}>{v.text}</p>
        </PackBlock>
        <PackBlock id="brief" ok={st.brief.done} missing={st.brief.missing[0]} lit={lit.includes("brief")}>
          {hire ? (
            <>
              <p className={s.lead}>{hire.sentence}</p>
              <dl className={s.facts}>
                <div><dt>Level</dt><dd>{hire.level}</dd></div>
                <div><dt>Type</dt><dd>{hire.type}</dd></div>
                <div><dt>Hours</dt><dd>{hire.hours}</dd></div>
                <div><dt>Length</dt><dd>{hire.length}</dd></div>
              </dl>
              <ul className={s.list}>{hire.musts.map((m) => <li key={m}>{m}</li>)}</ul>
            </>
          ) : (
            <p className={s.note}>{b.kind === "none" ? b.reason : ""}</p>
          )}
        </PackBlock>
        <PackBlock id="capacity" ok={st.capacity.done} missing={st.capacity.missing[0]} lit={lit.includes("capacity")}>
          <p className={s.note} style={{ marginTop: 0 }}>Applicant cap</p>
          <div className={s.big}>{cap.cap}</div>
          <p className={s.note}>
            Take the ad down once you have 10 you&apos;d interview, or at {cap.cap} applicants. Your {cap.tight.name.toLowerCase()} sets the pace: {cap.interviewsPerWeek} a week.
          </p>
        </PackBlock>
        <PackBlock id="interviews" ok={st.interviews.done} missing={st.interviews.missing[0]} lit={lit.includes("interviews")}>
          <div className={s.score}>
            <Ring value={iv.score} max={5} cls={s.ring}>
              <b>{iv.score}</b>
            </Ring>
            <div>
              <p className={s.lead}>Process score out of 5</p>
              <p className={s.note}>Decision within {r.daysTarget} days of the first interview.</p>
            </div>
          </div>
          <div className={s.steps}>
            {r.stages.map((x, i) => (
              <div key={i} className={s.step}>
                <span>Stage {i + 1} · {x.who}</span>
                <b>{x.name} · {x.minutes} minutes</b>
                {x.tests && <span>Tests: {x.tests}</span>}
              </div>
            ))}
          </div>
          {iv.flags.map((f) => <p key={f} className={s.note}>{f}</p>)}
        </PackBlock>
        <PackBlock id="route" ok={st.route.done} missing={st.route.missing[0]} lit={lit.includes("route")}>
          {route && (
            <>
              <p className={s.note} style={{ marginTop: 0 }}>{route.onTime ? "Accepted offer by" : "Tight for your date. Earliest offer"}</p>
              <div className={s.big}>{day(new Date(route.hire))}</div>
              <div className={s.steps}>
                {route.steps.map((x) => (
                  <div key={x.id + x.title} className={s.step}>
                    <span>{x.when}</span>
                    <b>{x.title}</b>
                  </div>
                ))}
              </div>
            </>
          )}
        </PackBlock>
        <PackBlock id="salary" ok={st.salary.done} missing={st.salary.missing[0]} lit={lit.includes("salary")}>
          <p className={s.note} style={{ marginTop: 0 }}>Your range</p>
          <div className={s.big}>
            {CUR[c.currency]}{k(r.salaryMin)} to {CUR[c.currency]}{k(r.salaryMax)}
          </div>
          {guide && (
            <p className={s.note}>
              Surveys: {CUR[guide.cur]}{k(guide.min)} to {CUR[guide.cur]}{k(guide.max)}.{ours && ` Our candidates: ${CUR[ours.cur]}${k(ours.min)} to ${CUR[ours.cur]}${k(ours.max)}.`}
            </p>
          )}
        </PackBlock>
        <PackBlock id="ad" ok={st.ad.done} missing={st.ad.missing[0]} lit={lit.includes("ad")}>
          {g && <AdEditor r={r} c={c} onRole={onRole} onCompany={onCompany} compact />}
        </PackBlock>
        {!st.salary.done && guide && st.route.done && (
          <div className={s.block}>
            <h3>Salary for this role</h3>
            <p className={s.note} style={{ marginTop: 0 }}>The surveys</p>
            <div className={s.big}>
              {CUR[guide.cur]}{k(guide.min)} to {CUR[guide.cur]}{k(guide.max)}
            </div>
            <p className={s.note}>{SALARY_NOTE}</p>
            {ours && (
              <>
                <p className={s.note}>Our candidates</p>
                <div className={s.big}>
                  {CUR[ours.cur]}{k(ours.min)} to {CUR[ours.cur]}{k(ours.max)}
                </div>
                <p className={s.note}>
                  From candidates we&apos;ve represented for {hire?.title} roles.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

/* ---------- The workspace ---------- */
export function PlanWorkspace({ view }: { view: "studio" | string }) {
  const { ws, ready, locked, save, addRole, reset, setRole, setCompany } = useWorkspace();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const started = useRef<string | null>(null);
  const role = view === "studio" ? undefined : ws.roles.find((r) => r.id === view);
  const messages = role ? role.chat : ws.companyChat;

  /** Sends the conversation on. `base` is the studio/role after anything a dropdown saved directly. */
  const ask = async (msgs: Msg[], base: { company: Company; role?: Role } = { company: ws.company, role }) => {
    // Show their message (and anything the dropdowns saved) straight away, with the typing dots under it.
    save((w) => {
      const company = base.company;
      const companyDone = companyMissing(company).length === 0;
      if (!role) return { ...w, company, companyDone, companyChat: msgs.length ? msgs : w.companyChat };
      return { ...w, company, companyDone, roles: w.roles.map((r) => (r.id === role.id ? { ...r, ...(base.role || {}), chat: msgs.length ? msgs : r.chat } : r)) };
    });
    setBusy(true);
    const res = await fetch("/api/plan/chat", { method: "POST", headers: { "Content-Type": "application/json", "x-mf-lead": getLead()?.token ?? "" }, body: JSON.stringify({ company: base.company, role: base.role, messages: msgs }) })
      .then((x) => x.json())
      .catch(() => null);
    setBusy(false);
    const reply: Msg = { role: "assistant", text: res?.say || "Sorry, I lost that. Could you say it again?", chips: res?.chips || [], picker: res?.asking };
    save((w) => {
      const company = { ...w.company, ...(res?.company || {}) };
      const companyDone = companyMissing(company).length === 0;
      if (!role) return { ...w, company, companyDone, companyChat: [...msgs, reply] };
      return { ...w, company, companyDone, roles: w.roles.map((r) => (r.id === role.id ? { ...r, ...(res?.role || {}), chat: [...msgs, reply] } : r)) };
    });
  };

  /** Adding more games after the studio is done (optional, one at a time): handled here, no AI call needed. */
  const say = (msgs: Msg[], company: Company = ws.company) =>
    save((w) => ({ ...w, company, companyDone: companyMissing(company).length === 0, companyChat: msgs }));
  const WELCOME: Msg = { role: "assistant", text: "Welcome back.\n\nWant to add your other games? It helps every role you plan. One at a time, and you can stop whenever you like.", chips: ["Add a game", "Not now"] };

  // The planner is unlocked with a work email: without one, go to the gate.
  useEffect(() => {
    if (ready && !getLead()) router.replace("/plan/start");
  }, [ready, router]);

  // Open with a greeting the first time a thread is seen.
  useEffect(() => {
    if (!ready || busy || started.current === view || !getLead()) return;
    if (view !== "studio" && !role) return;
    started.current = view;
    // Back in a finished studio: offer to add their other games.
    if (!role && ws.companyDone) {
      if (messages.at(-1)?.text !== WELCOME.text) say([...messages, WELCOME]);
    } else if (!messages.length) ask([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, view, role?.id]);

  if (!ready) return null;
  if (view !== "studio" && !role) {
    return (
      <div className={s.shell} style={{ display: "grid", placeItems: "center", gridTemplateColumns: "1fr" }}>
        <p>
          That role isn&apos;t here. <Link href="/plan">Back</Link>
        </p>
      </div>
    );
  }

  // In a finished studio, the conversation is just "add another game?".
  const addingGames = !role && ws.companyDone;
  const send = (t: string, apply?: PickApply) => {
    const msgs: Msg[] = [...messages, { role: "user", text: t }];
    const company = apply?.company ? { ...ws.company, ...apply.company(ws.company) } : ws.company;
    const nextRole = role && apply?.role ? { ...role, ...apply.role(role, company) } : role;
    if (addingGames) {
      if (apply?.company) return say([...msgs, { role: "assistant", text: "Added.\n\nAnother one?", chips: ["Add a game", "That's all"] }], company);
      if (/^(add a game|add another|yes)/i.test(t)) return say([...msgs, { role: "assistant", text: "Tell me about it.", picker: "game" }]);
      return say([...msgs, { role: "assistant", text: "No problem. Plan a role whenever you're ready, or come back to add more games any time." }]);
    }
    ask(msgs, { company, role: nextRole });
  };
  const newRole = () => router.push(`/plan/role/${addRole()}`);
  const jump = (id: SectionId) => document.getElementById(`blk-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  // Quick dropdowns for the studio questions with too many options for chips.
  // Shown only when the question just asked is the one the dropdown answers.
  const due = addingGames ? GAME_PICKER : pickerFor(ws.company, role);
  const picker = due && messages.at(-1)?.picker === due.id ? due : undefined;
  const title = role ? roleTitle(role, ws.company) : "Your studio";
  const sub = role ? "Answer in your own words. Your plan builds on the right." : "About five minutes, once. Every role you plan uses it.";

  return (
    <Resizable>
      <Sidebar company={ws.company} roles={ws.roles} active={role ? role.id : "studio"} onNewRole={newRole} onJump={jump} onReset={() => { reset(); window.location.assign("/plan/studio"); }} />
      <Chat title={title} sub={sub} messages={messages} onSend={send} busy={busy} picker={picker} onRename={role ? (name) => setRole(role.id, { title: name }) : undefined} notice={locked ? <LockedNotice /> : undefined} />
      {role ? <PackInspector r={role} c={ws.company} onRole={(x) => setRole(role.id, x)} onCompany={setCompany} /> : <StudioInspector c={ws.company} onNewRole={newRole} />}
      {role && <ReadyPrompt r={role} c={ws.company} />}
    </Resizable>
  );
}

/* Their plans are saved under this email, but this browser came in without the inbox link. */
function LockedNotice() {
  const [state, setState] = useState<"" | "sending" | "sent" | "err">("");
  const send = async () => {
    setState("sending");
    const r = await fetch("/api/plan/workspace", { method: "POST", headers: { "x-mf-lead": getLead()?.token ?? "" } }).catch(() => null);
    setState(r?.ok ? "sent" : "err");
  };
  return (
    <div className={s.locked}>
      <p>{state === "sent" ? "Sent. Open the link in your inbox to bring your saved plans here." : "Your plans are saved under your email. Open the link we email you to bring them here."}</p>
      {state !== "sent" && (
        <button type="button" onClick={send} disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : state === "err" ? "Try again" : "Email me the link"}
        </button>
      )}
    </div>
  );
}

/* ---------- Drag the line between the chat and the plan ---------- */
function Resizable({ children }: { children: React.ReactNode[] }) {
  const [w, setW] = useState(440);
  const drag = useRef(false);
  useEffect(() => {
    try {
      const v = +(localStorage.getItem("mf-plan-insp") || 0);
      if (v) setW(v);
    } catch {}
    const move = (e: PointerEvent) => {
      if (!drag.current) return;
      const next = Math.min(Math.max(window.innerWidth - e.clientX, 320), window.innerWidth - 292 - 380);
      setW(next);
    };
    const up = () => {
      if (!drag.current) return;
      drag.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setW((v) => {
        try {
          localStorage.setItem("mf-plan-insp", String(Math.round(v)));
        } catch {}
        return v;
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []);
  const [side, chat, insp, ...rest] = children;
  return (
    <div className={s.shell} data-plan-full style={{ ["--insp" as string]: `${w}px` }}>
      {side}
      {chat}
      <div
        className={s.divider}
        role="separator"
        aria-orientation="vertical"
        aria-label="Drag to resize"
        onPointerDown={() => {
          drag.current = true;
          document.body.style.cursor = "col-resize";
          document.body.style.userSelect = "none";
        }}
        onDoubleClick={() => setW(440)}
      />
      {insp}
      {rest}
    </div>
  );
}

/* ---------- When the plan completes: offer the full-screen view ---------- */
function ReadyPrompt({ r, c }: { r: Role; c: Company }) {
  const pct = rolePct(r, c);
  const prev = useRef(pct);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (prev.current < 100 && pct === 100) setOpen(true);
    prev.current = pct;
  }, [pct]);
  if (!open) return null;
  return (
    <div className={s.modalBack} onClick={() => setOpen(false)}>
      <div className={s.modal} onClick={(e) => e.stopPropagation()}>
        <Confetti />
        <h2>Your hiring plan is ready</h2>
        <p>Open it full screen to read it through, then download it or have it emailed.</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <Link className={s.btnHeat} href={`/plan/role/${r.id}/pack`}>
            Open your plan
          </Link>
          <button className={s.btnGhost} onClick={() => setOpen(false)}>
            Keep chatting
          </button>
        </div>
      </div>
    </div>
  );
}
