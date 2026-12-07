"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EmailNotice } from "@/components/legal/EmailNotice";
import { DROPS, EVENT, rarity, slowDown, spinUp } from "@/lib/crystalEvent";
import { CURRENCIES, CURRENCY_SYMBOLS, type Currency } from "@/lib/currency";
import { priceList } from "@/lib/plans";
import { useCurrency } from "@/lib/useCurrency";
import s from "./crystals.module.css";

/**
 * /crystals (Andre 2026-12-07). Open first, claim after:
 *   1. land, tap the crystal: it spins up and a reel of every reward runs underneath
 *   2. tap again: the reel slows and lands (the roll is already done on the server),
 *      the crystal shatters in the reward's colour
 *   3. claim it with a work email. We check the studio, then email the code
 *   4. gift the second crystal to another studio
 * On arrival there are two crystals side by side: theirs and one to gift, each
 * with its own button, so gifting reads as just as important as opening.
 * ?t= is their crystal, ?g= a gift link. Draft copy, for Andre's approval.
 */
type State = {
  token: string;
  studio: string | null;
  opened: boolean;
  claimed: boolean;
  prefill: string | null;
  gbp: number | null;
  powerUp: number;
  total: number;
  status: "pending" | "approved" | "declined";
  code: string | null;
  used: boolean;
  giftedBy: string | null;
  giftsLeft: number;
  gifts: { to: string; opened: boolean }[];
};
type StageApi = import("./CrystalStage").CrystalStage;
const KEY = "mf_crystal";
const useBy = new Date(`${EVENT.useBy}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
/** Rewards are set in pounds; shown in the visitor's £ / € / $ (the site-wide choice), rounded to 100. */
function useMoney() {
  const [cur, setCur] = useCurrency();
  const L = priceList(cur);
  return {
    cur,
    setCur,
    fmt: (gbp: number) => L.fmt(L.convert(gbp, 100)),
    short: (gbp: number) => `${CURRENCY_SYMBOLS[cur]}${+(L.convert(gbp, 100) / 1000).toFixed(1)}k`,
  };
}

/* ---------- the 3D stage ---------- */

function Stage({ onReady, onTap, label }: { onReady: (s: StageApi | null) => void; onTap?: (e?: React.PointerEvent) => void; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let stage: StageApi | null = null;
    let dead = false;
    import("./CrystalStage")
      .then(({ CrystalStage }) => {
        if (dead || !ref.current) return;
        try {
          stage = new CrystalStage(ref.current, { reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches });
          onReady(stage);
        } catch {
          setFailed(true);
          onReady(null);
        }
      })
      .catch(() => {
        setFailed(true);
        onReady(null);
      });
    return () => {
      dead = true;
      stage?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={s.canvasWrap} onPointerDown={onTap} role={onTap ? "button" : "img"} aria-label={label} tabIndex={onTap ? 0 : -1} onKeyDown={(e) => onTap && (e.key === "Enter" || e.key === " ") && onTap()}>
      {failed ? (
        <svg className={s.fallback} viewBox="0 0 100 160" aria-hidden="true">
          <defs>
            <linearGradient id="cg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffe0b8" />
              <stop offset="0.5" stopColor="#ff8a3c" />
              <stop offset="1" stopColor="#c72e00" />
            </linearGradient>
          </defs>
          <polygon points="50,4 84,40 84,112 50,156 16,112 16,40" fill="url(#cg)" />
          <polygon points="50,4 50,156 16,112 16,40" fill="#fff" opacity="0.18" />
        </svg>
      ) : (
        <canvas ref={ref} className={s.canvas} />
      )}
    </div>
  );
}

/* ---------- the reel of rewards ---------- */

const ITEM = 84; // px per slot, gap included
const REEL_MAX = 2100; // px a second at full speed
/** A repeating run of every reward, the common ones more often, like the odds. */
const RUN = [1000, 2000, 3000, 1000, 5000, 2000, 4000, 1000, 7000, 3000, 2000, 6000, 1000, 9000, 2000, 4000, 1000, 8000, 3000, 5000, 1000, 2000, 10000, 3000];
const STRIP = Array.from({ length: 12 }, () => RUN).flat();

function Gem({ gbp, label }: { gbp: number; label?: string }) {
  const r = rarity(gbp);
  return (
    <span className={s.gem} style={{ ["--c" as string]: r.glow, ["--d" as string]: r.deep }}>
      <svg viewBox="0 0 40 46" aria-hidden="true">
        <polygon points="20,1 38,12 38,34 20,45 2,34 2,12" fill="var(--d)" />
        <polygon points="20,1 38,12 20,23 2,12" fill="var(--c)" opacity="0.85" />
        <polygon points="20,23 38,12 38,34 20,45" fill="#000" opacity="0.18" />
      </svg>
      {label && <b>{label}</b>}
    </span>
  );
}

/** land() calls onStart with how long the slow-down takes, so the crystal slows with it. */
type ReelApi = { spin: () => void; land: (gbp: number, onStart?: (seconds: number) => void) => Promise<void> };

function Reel({ api, reduced, on }: { api: React.MutableRefObject<ReelApi | null>; reduced: boolean; on: boolean }) {
  const { short } = useMoney();
  const strip = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState(STRIP);
  const [won, setWon] = useState<number | null>(null);
  const st = useRef({ x: 0, v: 0, last: 0, raf: 0, mode: "still" as "still" | "spin" | "land", start: 0, spun: 0, from: 0, to: 0, dur: 0, done: null as null | (() => void) });

  useEffect(() => {
    const k = st.current;
    const tick = (now: number) => {
      k.raf = requestAnimationFrame(tick);
      const el = strip.current;
      if (!el) return;
      const dt = k.last ? Math.min(0.05, (now - k.last) / 1000) : 0;
      k.last = now;
      if (k.mode === "spin") {
        k.v = 300 + (REEL_MAX - 300) * spinUp((now - k.spun) / 1000); // full speed with the crystal
        k.x += k.v * dt;
        const period = RUN.length * ITEM;
        if (k.x > period * 6) k.x -= period * 3; // loop, far from the end
      } else if (k.mode === "land") {
        const p = Math.min(1, (now - k.start) / k.dur);
        // Fast, then a long slow crawl, a hair past the line, and it settles back onto it.
        const e = slowDown(p);
        const settle = 14 * Math.sin(Math.PI * Math.max(0, Math.min(1, (p - 0.72) / 0.28)));
        k.x = k.from + (k.to - k.from) * e + settle;
        if (p >= 1) {
          k.mode = "still";
          k.done?.();
          k.done = null;
        }
      }
      const w = el.parentElement?.clientWidth ?? 0;
      el.style.transform = `translate3d(${w / 2 - ITEM / 2 - k.x}px,0,0)`;
    };
    k.raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(k.raf);
  }, []);

  // eslint-disable-next-line react-hooks/immutability -- the parent drives the reel through this handle
  api.current = {
    spin: () => {
      const k = st.current;
      k.mode = "spin";
      k.spun = performance.now();
      k.v = 300;
    },
    land: (gbp, onStart) =>
      new Promise<void>((done) => {
        const k = st.current;
        // Land about 3 seconds on at the current speed, so the slow-down starts at that speed (no jump),
        // on a slot showing their reward, with a rarer one just past it.
        const v = Math.max(300, k.v);
        const at = reduced ? Math.round(k.x / ITEM) + 3 : Math.round((k.x + (v * 3) / 4) / ITEM);
        const next = items.slice();
        const i = DROPS.findIndex((d) => d.gbp === gbp);
        next[at] = gbp;
        next[at + 1] = DROPS[Math.min(DROPS.length - 1, i + 1 + Math.floor(Math.random() * 3))].gbp;
        next[at - 1] = DROPS[Math.max(0, i - 1)].gbp;
        setItems(next);
        k.from = k.x;
        k.to = at * ITEM; // dead on the line
        k.start = performance.now();
        // The quartic's starting speed is 4 × distance / time: pick the time that matches the speed now.
        k.dur = reduced ? 300 : Math.max(1800, ((k.to - k.from) * 4 * 1000) / v);
        k.mode = "land";
        onStart?.(k.dur / 1000);
        k.done = () => {
          setWon(at);
          setTimeout(done, reduced ? 100 : 700);
        };
      }),
  };

  return (
    <div className={`${s.reel} ${on ? s.reelOn : ""}`} aria-hidden="true">
      <div ref={strip} className={s.strip}>
        {items.map((g, i) => (
          <span key={i} className={`${s.slot} ${won === i ? s.slotWon : ""}`}>
            <Gem gbp={g} label={short(g)} />
          </span>
        ))}
      </div>
      <i className={s.marker} />
    </div>
  );
}

/* ---------- the page ---------- */

export function CrystalsApp({ live, opensOn, preview }: { live: boolean; opensOn: string; preview: boolean }) {
  const [state, setState] = useState<State | null | undefined>(undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const g = q.get("g");
    let t = q.get("t");
    if (!t && !g) {
      try {
        t = localStorage.getItem(KEY);
      } catch {}
    }
    if (!t && !g) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the URL once on load
      setState(null);
      return;
    }
    fetch(`/api/crystals/state?${g ? `g=${encodeURIComponent(g)}` : `t=${encodeURIComponent(t!)}`}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) {
          if (g) setError(d.error);
          else setState(null); // a stale saved crystal: start fresh
        } else {
          setState(d);
          window.history.replaceState(null, "", `/crystals?t=${encodeURIComponent(d.token)}`);
        }
      })
      .catch(() => setState(null));
  }, []);

  if (error)
    return (
      <div className={s.page}>
        <div className={s.inner}>
          <div className={s.card}>
            <h1 className={s.h2}>{error}</h1>
            <Link href="/crystals" className={s.ghost}>
              Open a crystal
            </Link>
          </div>
        </div>
      </div>
    );
  if (state === undefined) return <div className={s.stage} aria-busy="true" />;
  return <Experience initial={state} live={live} opensOn={opensOn} preview={preview} />;
}

function Experience({ initial, live, opensOn, preview }: { initial: State | null; live: boolean; opensOn: string; preview: boolean }) {
  const [st, setSt] = useState<State | null>(initial);
  const [phase, setPhase] = useState<"idle" | "charging" | "landing" | "revealed">(initial?.opened ? "revealed" : "idle");
  const [err, setErr] = useState("");
  const { cur, setCur, fmt } = useMoney();
  // Arrival: both crystals side by side, until they pick one.
  const [view, setView] = useState<"choose" | "own" | "gift">(!initial?.opened && (initial?.giftsLeft ?? 1) > 0 ? "choose" : "own");
  const stage = useRef<StageApi | null>(null);
  const reel = useRef<ReelApi | null>(null);
  const result = useRef<Promise<State | { error: string }> | null>(null);
  const [reduced, setReduced] = useState(false);
  useEffect(() => setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);

  const onReady = useCallback(
    (sg: StageApi | null) => {
      stage.current = sg;
      if (initial?.opened && initial.gbp) sg?.opened(rarity(initial.gbp).glow);
      else if (view === "choose") sg?.choose();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initial],
  );

  const open = () =>
    (result.current ??= fetch("/api/crystals/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: st?.token }) })
      .then((r) => r.json())
      .catch(() => ({ error: "We couldn't open your crystal. Please try again." })));

  const pick = (v: "own" | "gift") => {
    setView(v);
    if (v === "own") stage.current?.focusOwn();
    else stage.current?.focusGift();
  };
  const tap = async (e?: React.PointerEvent) => {
    if (view === "choose") {
      // Tapping a crystal picks it: left is theirs, right is the gift.
      if (e) pick(e.clientX < window.innerWidth / 2 ? "own" : "gift");
      return;
    }
    if (view !== "own") return;
    if (!live) return setErr(`The crystals open on ${opensOn}.`);
    if (phase === "idle") {
      setPhase("charging");
      setErr("");
      stage.current?.start();
      open(); // the roll, done now so it's ready for the second tap
      return;
    }
    if (phase !== "charging") return;
    setPhase("landing");
    const d = await open();
    if ("error" in d) {
      setErr(d.error);
      result.current = null;
      setPhase("idle");
      return;
    }
    try {
      localStorage.setItem(KEY, d.token);
    } catch {}
    window.history.replaceState(null, "", `/crystals?t=${encodeURIComponent(d.token)}`);
    await reel.current?.land(d.gbp ?? 1000, (secs) => stage.current?.land(secs));
    if (stage.current) await stage.current.release(rarity(d.gbp ?? 1000).glow);
    setSt(d);
    setPhase("revealed");
  };
  // The reel mounts with the charging phase, then starts spinning.
  useEffect(() => {
    if (phase === "charging") reel.current?.spin();
  }, [phase]);

  const revealed = phase === "revealed" && !!st?.opened;
  const r = rarity(st?.gbp ?? 1000);
  return (
    <>
      <section className={s.stage} style={{ ["--glow" as string]: r.glow }}>
        <Stage
          onReady={onReady}
          onTap={revealed || view === "gift" ? undefined : tap}
          label={revealed ? "Your opened crystal" : view === "choose" ? "Two crystals: your holiday crystal on the left, a gifting crystal on the right." : "Your crystal. Tap it to spin it up, and tap again to open it."}
        />
        {revealed && <span className={s.burst} aria-hidden="true" />}
        {!revealed ? (
          <>
            <div className={s.stageTop}>
              <h1 className={s.display}>{st?.giftedBy ? `A gift from ${st.giftedBy}.` : "The 12 Days of Crystals."}</h1>
            </div>
            {view === "choose" && (
              <div className={s.choose}>
                <div className={s.pick}>
                  <span>Holiday crystal</span>
                  <button type="button" className={s.pill} onClick={() => pick("own")}>
                    Open yours
                  </button>
                </div>
                <div className={s.pick}>
                  <span>Gifting crystal</span>
                  <button type="button" className={s.pill} onClick={() => pick("gift")}>
                    Gift it
                  </button>
                </div>
              </div>
            )}
            {view === "gift" && (
              <div className={s.giftPanel}>
                <GiftForm
                  st={st}
                  live={live}
                  onDone={(d) => {
                    setSt((x) => ({ ...(x ?? d), ...d }));
                    try {
                      localStorage.setItem(KEY, d.token);
                    } catch {}
                  }}
                  onOpenYours={() => {
                    stage.current?.giftSent();
                    setView("own");
                  }}
                  onBack={() => {
                    stage.current?.choose();
                    setView("choose");
                  }}
                />
              </div>
            )}
            <div className={`${s.stageBottom} ${view === "own" ? "" : s.off2}`}>
              <Reel api={reel} reduced={reduced} on={phase !== "idle"} />
              <p className={s.hint}>{err || (phase === "idle" ? "Tap the crystal." : phase === "charging" ? "Tap again to open it." : "")}</p>
            </div>
          </>
        ) : (
          <>
            <div className={s.reveal}>
              <p className={s.amount}>{fmt(st!.total)}</p>
              <p className={s.off}>off your next hire</p>
              {st!.powerUp > 0 && <p className={s.boost}>Includes +{fmt(st!.powerUp)} from your gift</p>}
              <CurrencyPick cur={cur} setCur={setCur} />
            </div>
            <a href="#next" className={`${s.down} ${st!.claimed ? "" : s.downMain}`}>
              {st!.claimed ? (st!.giftsLeft ? "Your gift crystal" : "Your reward") : "Claim it"}
            </a>
          </>
        )}
      </section>

      <div className={s.page} id="next">
        <div className={s.inner}>
          {revealed && st && (st.claimed ? <Claimed st={st} /> : <Claim st={st} setSt={setSt} />)}
          {revealed && st && (st.giftsLeft > 0 || st.gifts.length > 0) && (
            <section className={`${s.card} ${s.hot}`}>
              <GiftForm st={st} live={live} onDone={(d) => setSt((x) => ({ ...(x ?? d), ...d }))} light />
            </section>
          )}
          {!revealed && <About />}
          {revealed && preview && (
            <button
              type="button"
              className={s.ghost}
              onClick={() => {
                try {
                  localStorage.removeItem(KEY);
                } catch {}
                window.location.href = "/crystals";
              }}
            >
              Preview only: open another
            </button>
          )}
          <p className={s.small}>
            For mobile game studios hiring with MakersForge for the first time. One crystal per studio. We check every studio before a code is sent, and rewards come off a permanent hire booked by {useBy}.
          </p>
        </div>
      </div>
    </>
  );
}

function About() {
  const { fmt } = useMoney();
  return (
    <>
      <section className={s.block}>
        <h2 className={s.h2c}>How it works.</h2>
        <ol className={s.steps}>
          <li>
            <b>Open your crystal.</b>
            <span>Tap it to see how much comes off your next hire.</span>
          </li>
          <li>
            <b>Claim it.</b>
            <span>Add your work email. We check your studio, then email your code.</span>
          </li>
          <li>
            <b>Gift the second one.</b>
            <span>Send it to another studio. When they claim theirs, yours goes up {fmt(EVENT.powerUp)}.</span>
          </li>
        </ol>
      </section>
      <section className={s.block}>
        <h2 className={s.h2c}>The odds.</h2>
        <div className={s.odds}>
          {DROPS.map((d) => (
            <div key={d.gbp}>
              <Gem gbp={d.gbp} />
              <b>{fmt(d.gbp)} off</b>
              <span>{d.per1000 / 10}%</span>
            </div>
          ))}
        </div>
        <p className={s.small}>
          The top prizes are limited. Once one is gone, a crystal that lands on it gives the next one down. A reward never takes a hire below zero, so £10,000 off a £9,000 hire is a free hire.
        </p>
      </section>
    </>
  );
}

function Claim({ st, setSt }: { st: State; setSt: (s: State) => void }) {
  const [form, setForm] = useState({ email: st.prefill ?? "", studio: "", website: "" });
  const { fmt } = useMoney();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await fetch("/api/crystals/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: st.token, ...form }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error || "That didn't go through. Please try again.");
    setSt(d);
  };
  return (
    <section className={`${s.card} ${s.hot}`}>
      <form onSubmit={submit} className={s.form}>
        <h2 className={s.h2}>Claim your {fmt(st.total)}.</h2>
        <p className={s.p}>It&apos;s one per studio. We&apos;ll check yours, then email your code.</p>
        <label className={s.q}>
          <span>Work email</span>
          <input type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@studio.com" />
        </label>
        <label className={s.q}>
          <span>Studio</span>
          <input required autoComplete="organization" value={form.studio} onChange={(e) => setForm({ ...form, studio: e.target.value })} />
        </label>
        <input className={s.trap} tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} aria-hidden="true" />
        <button className={s.submit} disabled={busy}>
          {busy ? "Claiming…" : "Claim it"}
        </button>
        {err && <p className={s.err}>{err}</p>}
        <EmailNotice deliver="your code" about="the crystal event" />
      </form>
    </section>
  );
}

function Claimed({ st }: { st: State }) {
  if (st.status === "approved" && st.code)
    return (
      <section className={s.card}>
        <h2 className={s.h2}>{st.used ? "You've used your reward." : "Your reward is ready."}</h2>
        {!st.used && (
          <>
            <p className={s.p}>
              Your code is <strong>{st.code}</strong>. Book a search by {useBy} and it comes off your first hire.
            </p>
            <Link href={`/start?code=${st.code}`} className={s.submitLink}>
              Book a search
            </Link>
          </>
        )}
      </section>
    );
  if (st.status === "declined")
    return (
      <section className={s.card}>
        <h2 className={s.h2}>We couldn&apos;t confirm this one.</h2>
        <p className={s.p}>The event is for mobile game studios new to MakersForge. If we&apos;ve got that wrong, reply to our email and we&apos;ll take another look.</p>
      </section>
    );
  return (
    <section className={s.card}>
      <h2 className={s.h2}>Reserved for {st.studio}.</h2>
      <p className={s.p}>We&apos;re checking your studio now. Your code will be in your inbox soon.</p>
    </section>
  );
}

/**
 * The gift crystal: email it to someone at another studio, or copy a link to
 * share however they like. On the stage (dark) before opening, or in a card
 * (light) after. A gift sent before they open their own still powers up theirs.
 */
function GiftForm({
  st,
  live,
  onDone,
  onOpenYours,
  onBack,
  light,
}: {
  st: State | null;
  live: boolean;
  onDone: (d: State) => void;
  onOpenYours?: () => void;
  onBack?: () => void;
  light?: boolean;
}) {
  const [from, setFrom] = useState(st?.studio ?? "");
  const { fmt } = useMoney();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"" | "email" | "link">("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState<{ to: string | null; link: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const send = async (mode: "email" | "link") => {
    if (!live) return setErr("The crystal event isn't running right now.");
    setBusy(mode);
    setErr("");
    const r = await fetch("/api/crystals/gift", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ t: st?.token, from, ...(mode === "link" ? { link: true } : { email }) }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) return setErr(d.error || "That didn't go through. Please try again.");
    onDone(d);
    setSent({ to: mode === "email" ? email : null, link: d.giftLink });
    if (mode === "link") copy(d.giftLink);
  };

  const done = sent || (st && st.giftsLeft === 0);
  return (
    <div className={`${s.giftForm} ${light ? s.giftLight : ""}`}>
      {done ? (
        <>
          <h2 className={s.h2}>{sent?.to ? "Your gift is on its way." : sent ? "Your gift link is ready." : "Your gift is on its way."}</h2>
          {sent && !sent.to && (
            <>
              <p className={s.p}>{copied ? "Copied. Send it to anyone at another mobile game studio." : "Send it to anyone at another mobile game studio."}</p>
              <button type="button" className={s.linkBox} onClick={() => copy(sent.link)}>
                <span>{sent.link.replace(/^https?:\/\//, "")}</span>
                <b>{copied ? "Copied" : "Copy"}</b>
              </button>
            </>
          )}
          {sent?.to && <p className={s.p}>We&apos;ve emailed {sent.to}. When they claim it, yours goes up {fmt(EVENT.powerUp)}.</p>}
          {!sent && st && (
            <ul className={s.giftList}>
              {st.gifts.map((g, i) => (
                <li key={i}>
                  <span>{g.to}</span>
                  <b className={g.opened ? s.giftOpened : ""}>{g.opened ? `Claimed, +${fmt(EVENT.powerUp)}` : "Not claimed yet"}</b>
                </li>
              ))}
            </ul>
          )}
          {onOpenYours && (
            <button type="button" className={s.submit} onClick={onOpenYours}>
              Now open yours
            </button>
          )}
        </>
      ) : (
        <>
          <h2 className={s.h2}>Gift it to another studio.</h2>
          <p className={s.p}>When they claim it, yours goes up {fmt(EVENT.powerUp)}.</p>
          <form
            className={s.form}
            onSubmit={(e) => {
              e.preventDefault();
              send("email");
            }}
          >
            <label className={s.q}>
              <span className={s.sr}>From</span>
              <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Your name or studio" autoComplete="organization" />
            </label>
            <label className={s.q}>
              <span className={s.sr}>Their work email</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Their work email" />
            </label>
            <div className={s.giftActions}>
              <button className={s.submit} disabled={!!busy}>
                {busy === "email" ? "Sending…" : "Send it"}
              </button>
              <button type="button" className={s.ghost} disabled={!!busy} onClick={() => send("link")}>
                {busy === "link" ? "Making a link…" : "Copy a link"}
              </button>
            </div>
            {err && <p className={s.err}>{err}</p>}
          </form>
          {onBack && (
            <button type="button" className={s.back} onClick={onBack}>
              Back to both crystals
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** £ / € / $ after opening (Andre 2026-12-07): the reward in their currency. */
function CurrencyPick({ cur, setCur }: { cur: Currency; setCur: (c: Currency) => void }) {
  return (
    <div className={s.curPick} role="group" aria-label="Currency">
      {CURRENCIES.map((c) => (
        <button key={c} type="button" className={c === cur ? s.curOn : ""} aria-pressed={c === cur} onClick={() => setCur(c)}>
          {CURRENCY_SYMBOLS[c]}
        </button>
      ))}
    </div>
  );
}
