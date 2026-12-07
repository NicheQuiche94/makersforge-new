"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { useDictation } from "@/app/plan/useDictation";
import { AVAILABILITY, DISCIPLINES, MAX_CV_BYTES, OPEN_TO, PAY_CURRENCIES, PAY_PERIOD, SENIORITY, WORKING } from "@/lib/talentApply";
import s from "./join.module.css";

/* Draft answers stay in this browser while they write (the long ones take a while). */
const DRAFT = "mf-join-draft";
type Vals = Record<string, string>;
const read = (): Vals => {
  try {
    return JSON.parse(localStorage.getItem(DRAFT) || "{}");
  } catch {
    return {};
  }
};

function Chips({ name, options, value, onChange, multi = false }: { name: string; options: readonly string[]; value: string; onChange: (v: string) => void; multi?: boolean }) {
  const on = value ? value.split("|") : [];
  return (
    <div className={s.chips} role={multi ? "group" : "radiogroup"} aria-label={name}>
      {options.map((o) => {
        const sel = on.includes(o);
        return (
          <button
            key={o}
            type="button"
            role={multi ? "checkbox" : "radio"}
            aria-checked={sel}
            className={sel ? s.chipOn : ""}
            onClick={() => onChange(multi ? (sel ? on.filter((x) => x !== o) : [...on, o]).join("|") : o)}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

/** A free-text box with a dictate button (Andre 2026-12-03). The mic glows softly a few
    times the first time the box scrolls into view, so people notice they can talk instead. */
function Talk({ value, onChange, rows, required }: { value: string; onChange: (v: string) => void; rows: number; required?: boolean }) {
  const d = useDictation(onChange);
  const btn = useRef<HTMLButtonElement>(null);
  const [hello, setHello] = useState(false);
  useEffect(() => {
    const el = btn.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setHello(true);
        io.disconnect();
      }
    }, { threshold: 1 });
    io.observe(el);
    return () => io.disconnect();
  }, [d.supported]);
  return (
    <span className={s.talk}>
      <textarea required={required} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} placeholder={d.listening ? "Listening… speak now" : undefined} />
      {d.supported && (
        <button
          ref={btn}
          type="button"
          className={`${s.mic} ${d.listening ? s.micOn : hello ? s.micHello : ""}`}
          onClick={() => (d.listening ? d.stop() : d.start(value))}
          aria-label={d.listening ? "Stop dictating" : "Dictate your answer"}
          title={d.listening ? "Stop dictating" : "Dictate your answer"}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>
      )}
    </span>
  );
}

/** One question. Chip questions use a div: inside a label, clicking the text would press the first chip. */
function Q({ label, hint, optional, group, children }: { label: string; hint?: string; optional?: boolean; group?: boolean; children: React.ReactNode }) {
  const Tag = group ? "div" : "label";
  return (
    <Tag className={s.q}>
      <span className={s.label}>
        {label} {optional && <em>Optional</em>}
      </span>
      {hint && <span className={s.hint}>{hint}</span>}
      {children}
    </Tag>
  );
}

export function JoinForm() {
  const [v, setV] = useState<Vals>({});
  const [cv, setCv] = useState<File | null>(null);
  const [state, setState] = useState<"" | "sending" | "done">("");
  const [err, setErr] = useState("");
  const [queue, setQueue] = useState(0);
  const loaded = useRef(false);
  useEffect(() => {
    setV(read());
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    try {
      const { consent: _c, ...keep } = v;
      void _c;
      localStorage.setItem(DRAFT, JSON.stringify(keep));
    } catch {}
  }, [v]);
  const set = (k: string) => (x: string) => setV((p) => ({ ...p, [k]: x }));
  const field = (k: string) => ({ value: v[k] ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k)(e.target.value) });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    for (const [k, label] of [["discipline", "your discipline"], ["seniority", "your seniority"], ["openTo", "what you're open to"], ["availability", "your availability"]] as const)
      if (!v[k]) return setErr(`Please choose ${label}.`);
    if (v.consent !== "yes") return setErr("Please tick the box at the bottom so we can store your details.");
    if (cv && cv.size > MAX_CV_BYTES) return setErr("Your CV needs to be under 4MB. You can also email it to andre@makersforge.gg.");
    setState("sending");
    const fd = new FormData();
    for (const [k, x] of Object.entries(v)) for (const part of x.split("|")) if (part) fd.append(k, part);
    if (cv) fd.append("cv", cv);
    fd.append("website", (document.getElementById("website") as HTMLInputElement | null)?.value || "");
    // Read the status too: a request that's too big never reaches our code and comes back as a non-JSON 413.
    const res = await fetch("/api/join", { method: "POST", body: fd }).catch(() => null);
    const r = res ? await res.json().catch(() => null) : null;
    if (!r?.ok) {
      setState("");
      const why =
        res?.status === 413
          ? "Your CV is too big to send. Please use a file under 4MB, or email it to andre@makersforge.gg."
          : r?.error || "That didn't go through. Please try again, or email andre@makersforge.gg and we'll sort it.";
      // So a failed attempt shows up in analytics with its reason (2026-12-07: one failed with no trace).
      track("talent_apply_failed", { status: res?.status ?? 0, reason: why.slice(0, 120), cv_kb: cv ? Math.round(cv.size / 1024) : 0 });
      return setErr(why);
    }
    track("talent_applied", { discipline: v.discipline || "" });
    try {
      localStorage.removeItem(DRAFT);
    } catch {}
    setQueue(r.queue || 0);
    setState("done");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (state === "done")
    return (
      <section className={s.page}>
        <div className={s.inner}>
          <div className={s.done}>
            <h1>
              Thanks, <span className="gr">that&apos;s in.</span>
            </h1>
            <p>We&apos;ll be in touch as soon as we can. We&apos;re just a one man band, but we&apos;ll try and get through as many as we can, as soon as we can.</p>
            {queue > 0 && <p className={s.queue}>You&apos;re number {queue} in the queue.</p>}
            <p className={s.small}>We&apos;ve emailed you a copy of this. If anything changes, just reply to it.</p>
            <Link href="/line-up" className={s.ghost}>
              Browse the directory
            </Link>
          </div>
        </div>
      </section>
    );

  return (
    <section className={s.page}>
      <div className={s.inner}>
        <header className={s.head}>
          <h1>
            Join the <span className="gr">Talent Directory</span>
          </h1>
          <p className={s.lede}>For people who want to work in mobile games and apps.</p>
        </header>

        {/* A note from Andre. DRAFT, lifted from his own words. Video to come. */}
        <article className={s.note}>
          <div className={s.from}>
            <Image src="/images/andre-chat.jpg" alt="Andre" width={56} height={56} className={s.photo} />
            <div>
              <strong>Andre</strong>
              <span>Founder of MakersForge</span>
            </div>
          </div>
          <p>Thanks for wanting to be part of this.</p>
          <p>
            The goal here isn&apos;t to parse your CV, knock up a rough profile and hope it gets a bite. The goal is for me to spend time with people who are passionate about
            mobile and want to work in mobile gaming, find the best ways to really highlight your experience, and present it in a way that works. And hopefully you get hired as a
            result.
          </p>
          <p>I&apos;m still a one man band, so this won&apos;t be a fast process. I&apos;d like to speak to everyone before they go live.</p>
          <p>
            I know filling out application forms and rewriting your experience is a pain in the ass. But I need it to be able to represent you accurately. I&apos;ll take notes
            when we have a call, but for now please be as detailed as you can.
          </p>
          <p>
            When I get to you, I&apos;ll book a call to go into a bit more detail and ask some more specific questions before your profile goes live in the directory. That&apos;s why
            this takes a little while.
          </p>
        </article>

        <form className={s.form} onSubmit={submit} noValidate={false}>
          {/* Bots fill this in; people never see it. */}
          <input id="website" name="website" tabIndex={-1} autoComplete="off" className={s.trap} aria-hidden="true" />

          <fieldset className={s.card}>
            <legend>About you</legend>
            <div className={s.two}>
              <Q label="Your name">
                <input required autoComplete="name" {...field("name")} />
              </Q>
              <Q label="Email">
                <input required type="email" autoComplete="email" {...field("email")} />
              </Q>
              <Q label="LinkedIn">
                <input required type="url" placeholder="https://www.linkedin.com/in/…" {...field("linkedin")} />
              </Q>
              <Q label="Where you're based" hint="City and country">
                <input required placeholder="Barcelona, Spain" {...field("location")} />
              </Q>
              <Q label="Portfolio or website" optional>
                <input type="url" placeholder="https://" {...field("portfolio")} />
              </Q>
              <Q label="Your CV" optional hint="PDF or Word, up to 4MB">
                <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setCv(e.target.files?.[0] ?? null)} className={s.file} />
              </Q>
            </div>
          </fieldset>

          <fieldset className={s.card}>
            <legend>Your work</legend>
            <Q label="Your discipline" hint="Pick all that fit" group>
              <Chips name="Discipline" options={DISCIPLINES} value={v.discipline ?? ""} onChange={set("discipline")} multi />
            </Q>
            <div className={s.two}>
              <Q label="Your current or most recent role">
                <input required placeholder="Senior UA Manager" {...field("role")} />
              </Q>
              <Q label="Years in your discipline">
                <input required inputMode="numeric" placeholder="6" {...field("years")} />
              </Q>
            </div>
            <Q label="Seniority" group>
              <Chips name="Seniority" options={SENIORITY} value={v.seniority ?? ""} onChange={set("seniority")} />
            </Q>
            <div className={s.two}>
              <Q label="Years in mobile" optional>
                <input inputMode="numeric" placeholder="4" {...field("mobileYears")} />
              </Q>
              <Q label="Tools and skills" optional>
                <input placeholder="Meta, AppLovin, Unity, Figma…" {...field("skills")} />
              </Q>
            </div>
            <Q label="Mobile games or apps you've worked on" optional hint="Say if any are unannounced and I'll keep them private">
              <Talk rows={3} value={v.shipped ?? ""} onChange={set("shipped")} />
            </Q>
          </fieldset>

          <fieldset className={s.card}>
            <legend>Your experience</legend>
            <Q label="Walk me through your last two or three roles" hint="What you owned, what changed because of you, and the numbers if you have them. The more detail, the better.">
              <Talk required rows={10} value={v.experience ?? ""} onChange={set("experience")} />
            </Q>
            <Q label="What are you proudest of?" optional>
              <Talk rows={4} value={v.proudest ?? ""} onChange={set("proudest")} />
            </Q>
          </fieldset>

          <fieldset className={s.card}>
            <legend>What you want next</legend>
            <Q label="Why mobile?" hint="What draws you to mobile games and apps">
              <Talk required rows={4} value={v.whyMobile ?? ""} onChange={set("whyMobile")} />
            </Q>
            <Q label="What would your next role look like?" optional>
              <Talk rows={4} value={v.next ?? ""} onChange={set("next")} />
            </Q>
            <Q label="Open to" group>
              <Chips name="Open to" options={OPEN_TO} value={v.openTo ?? ""} onChange={set("openTo")} />
            </Q>
            <Q label="Availability" group>
              <Chips name="Availability" options={AVAILABILITY} value={v.availability ?? ""} onChange={set("availability")} />
            </Q>
            {v.availability === "Available with notice" && (
              <Q label="How much notice?">
                <input placeholder="1 month" {...field("notice")} />
              </Q>
            )}
            <Q label="How you'd like to work" optional hint="Pick all that fit" group>
              <Chips name="Working" options={WORKING} value={v.working ?? ""} onChange={set("working")} multi />
            </Q>
          </fieldset>

          <fieldset className={s.card}>
            <legend>Pay</legend>
            <p className={s.cardNote}>Only I see your figures. They help me pitch you at the right level.</p>
            <div className={s.three}>
              <Q label="Currency" optional group>
                <Chips name="Currency" options={PAY_CURRENCIES} value={v.currency ?? ""} onChange={set("currency")} />
              </Q>
              <Q label="These figures are" optional group>
                <Chips name="Pay period" options={PAY_PERIOD} value={v.payPeriod ?? ""} onChange={set("payPeriod")} />
              </Q>
            </div>
            <div className={s.three}>
              <Q label="What you earn now" optional>
                <input inputMode="numeric" placeholder="55,000" {...field("payNow")} />
              </Q>
              <Q label="What you'd want" optional>
                <input inputMode="numeric" placeholder="62,000" {...field("payWant")} />
              </Q>
              <Q label="The lowest you'd take" optional>
                <input inputMode="numeric" placeholder="58,000" {...field("payMin")} />
              </Q>
            </div>
            <label className={s.tick}>
              <input type="checkbox" checked={v.surveyConsent === "yes"} onChange={(e) => set("surveyConsent")(e.target.checked ? "yes" : "")} />
              <span>
                You can use my pay figures in the <Link href="/salaries">MakersForge salary survey</Link>, anonymised and grouped with others. Never with my name.
              </span>
            </label>
          </fieldset>

          <fieldset className={s.card}>
            <legend>A bit about you</legend>
            <p className={s.cardNote}>All optional. I use these to make your highlight video feel like you.</p>
            <div className={s.three}>
              <Q label="Favourite game" optional>
                <input {...field("game")} />
              </Q>
              <Q label="Favourite colour" optional>
                <input {...field("colour")} />
              </Q>
              <Q label="Favourite song" optional>
                <input {...field("song")} />
              </Q>
            </div>
          </fieldset>

          <div className={s.send}>
            <label className={s.tick}>
              <input type="checkbox" checked={v.consent === "yes"} onChange={(e) => set("consent")(e.target.checked ? "yes" : "")} />
              <span>
                I&apos;m happy for MakersForge to keep these details and contact me about representing me. Nothing goes live in the directory until we&apos;ve spoken and I&apos;ve
                approved my profile. <Link href="/legal/privacy">Privacy policy</Link>
              </span>
            </label>
            {err && <p className={s.err}>{err}</p>}
            <button className={s.submit} disabled={state === "sending"}>
              {state === "sending" ? "Sending…" : "Send my application"}
            </button>
            <p className={s.small}>Your answers save in this browser as you go, so you can come back to finish.</p>
          </div>
        </form>
      </div>
    </section>
  );
}
