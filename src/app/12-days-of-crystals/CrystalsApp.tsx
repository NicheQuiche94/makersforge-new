"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Invite } from "@/lib/crystalInvites";
import { EmailNotice } from "@/components/legal/EmailNotice";
import { DROPS, EVENT, gbpText, rarity, slowDown, spinUp } from "@/lib/crystalEvent";
import { bookingUrl } from "@/lib/site";
import { CURRENCIES, CURRENCY_SYMBOLS, type Currency } from "@/lib/currency";
import { priceList } from "@/lib/plans";
import { useCurrency } from "@/lib/useCurrency";
import s from "./crystals.module.css";

/**
 * /12-days-of-crystals (Andre 2026-12-07; was /crystals, which redirects here). Open first, claim after:
 *   1. land, tap the crystal: it spins up and a reel of every reward runs underneath
 *   2. tap again: the reel slows and lands (the roll is already done on the server),
 *      the crystal shatters in the reward's colour
 *   3. claim it with a work email. The code is emailed straight away (no approval step since 9 Dec)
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
  gifts: { token: string; to: string | null; opened: boolean; claimed: boolean }[];
};
type StageApi = import("./CrystalStage").CrystalStage;
const KEY = "mf_crystal";
/** Who's behind this, for anyone arriving from an ad (Andre 2026-12-09, approved). */
const CONTEXT = "MakersForge recruits for mobile game studios only. Whatever you pull comes off your next hire with us.";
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

export function CrystalsApp({ live, before, startsAt, opensOn, preview, invite }: { live: boolean; before: boolean; startsAt: string; opensOn: string; preview: boolean; invite?: Invite }) {
  const [state, setState] = useState<State | null | undefined>(undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // A personal page always opens its own gift link (the studio's crystal), whatever this browser saved before.
    const g = invite?.token ?? q.get("g");
    let t = invite ? null : q.get("t");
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
          if (!invite) window.history.replaceState(null, "", `/12-days-of-crystals?t=${encodeURIComponent(d.token)}`);
        }
      })
      .catch(() => setState(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error)
    return (
      <div className={s.page}>
        <div className={s.inner}>
          <div className={s.card}>
            <h1 className={s.h2}>{error}</h1>
            <Link href="/12-days-of-crystals" className={s.ghost}>
              Open a crystal
            </Link>
          </div>
        </div>
      </div>
    );
  if (state === undefined) return <div className={s.stage} aria-busy="true" />;
  return <Experience initial={state} live={live} before={before} startsAt={startsAt} opensOn={opensOn} preview={preview} invite={invite} />;
}

function Experience({ initial, live: liveProp, before: beforeProp, startsAt, opensOn, preview, invite }: { initial: State | null; live: boolean; before: boolean; startsAt: string; opensOn: string; preview: boolean; invite?: Invite }) {
  // Before launch: a countdown and a "tell me" box in place of the buttons. ?countdown on a preview shows it.
  const [before] = useState(() => beforeProp || (preview && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("countdown")));
  const live = liveProp && !before;
  // Before launch: who signed up (for pre-gifting), set by the countdown's email box.
  const [signup, setSignup] = useState("");
  const [st, setSt] = useState<State | null>(initial);
  const [phase, setPhase] = useState<"idle" | "charging" | "landing" | "revealed">(initial?.opened ? "revealed" : "idle");
  const [err, setErr] = useState("");
  // The ritual for the RNG gods (Andre 2026-12-09, v2: one step at a time): offered, candles lighting, done or skipped.
  const [ritual, setRitual] = useState<"offer" | "lighting" | "done" | "skipped">("offer");
  const lightAll = () => {
    setRitual("lighting");
    [0, 1, 2].forEach((i) => setTimeout(() => stage.current?.lightCandle(i), 250 + i * 420));
    setTimeout(() => setRitual("done"), 250 + 3 * 420 + 250);
  };
  const skipRitual = () => {
    stage.current?.hideCandles();
    setRitual("skipped");
  };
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
      // The gift tag on the bow (Andre 2026-12-09)
      if (invite) sg?.setTag(invite.studio);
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
      if (before) return;
      // Tapping a crystal picks it: left is theirs, right is the gift.
      if (e) pick(e.clientX < window.innerWidth / 2 ? "own" : "gift");
      return;
    }
    if (view !== "own") return;
    // A candle for the RNG gods (Andre 2026-12-09): a tap on one lights it instead of opening.
    if (phase === "idle" && e) {
      const hit = stage.current?.tapCandle(e.clientX, e.clientY) ?? -1;
      if (hit >= 0) {
        if (hit === 3) setTimeout(() => setRitual("done"), 300);
        return;
      }
    }
    // Tapping the crystal with the ritual still on offer skips it.
    if (phase === "idle" && ritual === "offer") setRitual("skipped");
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
    if (!invite) window.history.replaceState(null, "", `/12-days-of-crystals?t=${encodeURIComponent(d.token)}`);
    await reel.current?.land(d.gbp ?? 1000, (secs) => stage.current?.land(secs));
    if (stage.current) await stage.current.release(rarity(d.gbp ?? 1000).glow);
    setSt(d);
    setPhase("revealed");
  };
  // The reel mounts with the charging phase, then starts spinning.
  useEffect(() => {
    if (phase === "charging") reel.current?.spin();
  }, [phase]);

  // Their studio when we know it (claimed, or a personal page), so the gift form doesn't ask again.
  const knownStudio = (st?.claimed ? st.studio : null) ?? invite?.studio ?? null;
  const revealed = phase === "revealed" && !!st?.opened;
  const r = rarity(st?.gbp ?? 1000);
  return (
    <>
      <section className={s.stage} style={{ ["--glow" as string]: r.glow }}>
        <Stage
          onReady={onReady}
          onTap={revealed || view === "gift" ? undefined : tap}
          label={revealed ? "Your opened crystal" : view === "choose" ? "Your holiday crystal on the left, your gifting crystals on the right." : "Your crystal. Tap it to spin it up, and tap again to open it."}
        />
        {revealed && <span className={s.burst} aria-hidden="true" />}
        {!revealed ? (
          <>
            <div className={`${s.stageTop} ${invite ? s.stageTopInvite : ""}`}>
              <div className={s.titleBlock}>
                {invite ? (
                  /* A studio's own page (Andre 2026-12-09) */
                  <>
                    <div className={s.inviteHead}>
                      {invite.logo && (
                        <span className={s.inviteLogo}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={invite.logo} alt={invite.studio} referrerPolicy="no-referrer" />
                        </span>
                      )}
                      <h1 className={s.display}>Welcome, {invite.studio}.</h1>
                    </div>
                    <p className={s.tagline}>{invite.firstName ? `Hi ${invite.firstName}, your Holiday crystal is waiting.` : "Your Holiday crystal is waiting."}</p>
                    {invite.note && view === "choose" && (
                      <p className={s.inviteNote}>
                        <Image src="/images/andre-chat.jpg" alt="" width={30} height={30} />
                        <span>{invite.note}</span>
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <h1 className={s.display}>{st?.giftedBy ? `A gift from ${st.giftedBy}.` : "The 12 Days of Crystals."}</h1>
                    <p className={s.tagline}>A holiday gift for hiring mobile game studios.</p>
                    <p className={s.context}>{CONTEXT}</p>
                  </>
                )}
                {view === "gift" && (
                  <button
                    type="button"
                    className={s.backBtn}
                    onClick={() => {
                      stage.current?.choose();
                      setView("choose");
                    }}
                  >
                    ← Back
                  </button>
                )}
              </div>
            </div>
            {view === "choose" && before && (
              <Countdown
                startsAt={startsAt}
                preview={preview}
                signup={signup}
                onSignup={setSignup}
                onPreGift={() => {
                  stage.current?.focusGift();
                  setView("gift");
                }}
              />
            )}
            {view === "choose" && !before && (
              <div className={s.choose}>
                <div className={s.pick}>
                  <span>Holiday crystal</span>
                  <button type="button" className={s.pill} onClick={() => pick("own")}>
                    Open yours
                  </button>
                </div>
                <div className={s.pick}>
                  <span>Gifting crystals ×{EVENT.giftsEach}</span>
                  <button type="button" className={s.pill} onClick={() => pick("gift")}>
                    Gift them
                  </button>
                </div>
              </div>
            )}
            {view === "gift" && before && (
              <div className={s.giftPanel}>
                <PreGiftForm
                  st={st}
                  signup={signup}
                  startsAt={startsAt}
                  opensOn={opensOn}
                  onDone={(token, giftsLeft) => {
                    setSt((x) => ({ ...(x ?? ({} as State)), token, giftsLeft }));
                    try {
                      localStorage.setItem(KEY, token);
                    } catch {}
                  }}
                  onBack={() => {
                    stage.current?.choose();
                    setView("choose");
                  }}
                />
              </div>
            )}
            {view === "gift" && !before && (
              <div className={s.giftPanel}>
                <GiftForm
                  st={st}
                  live={live}
                  studio={knownStudio}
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
                />
              </div>
            )}
            <div className={`${s.stageBottom} ${view === "own" ? "" : s.off2}`}>
              <Reel api={reel} reduced={reduced} on={phase !== "idle"} />
              {err && <p className={s.hint}>{err}</p>}
            </div>
            {/* The ritual, one step at a time under the crystal (Andre 2026-12-09, v2): a button lights
                the candles in turn, then the tap prompt appears with a game-style pulse. Skip, or tapping
                the crystal, goes straight to opening. Each step eases in. */}
            {view === "own" && (phase === "idle" || phase === "charging") && !err && (
              <div className={s.ritual}>
                {phase === "idle" && ritual === "offer" && (
                  <div key="offer" className={`${s.ritualStep} ${s.cueIn}`}>
                    <div className={s.ritualRow}>
                      <button type="button" className={s.pill} onClick={lightAll}>
                        Light the candles
                      </button>
                      <button type="button" className={s.skip} onClick={skipRitual}>
                        Skip
                      </button>
                    </div>
                    <p className={s.oddsNote}>For luck. It won&apos;t change your odds.</p>
                  </div>
                )}
                {phase === "idle" && ritual === "done" && (
                  <p key="gods" className={`${s.cueText} ${s.cueIn}`}>
                    The RNG gods are listening.
                  </p>
                )}
                {(phase === "charging" || ritual === "done" || ritual === "skipped") && (
                  <div key={phase} className={`${s.cueIn} ${phase === "idle" && ritual === "done" ? s.cueLate : ""}`}>
                    <p className={`${s.cueText} ${s.cueTap}`}>
                      <span className={s.tapDot} aria-hidden="true" />
                      {phase === "charging" ? "Tap again to open it." : "Tap the crystal."}
                    </p>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <div className={s.reveal}>
              <p className={s.amount}>{fmt(st!.total)}</p>
              <p className={s.off}>off your next hire</p>
              {st!.powerUp > 0 && <p className={s.boost}>Includes +{fmt(st!.powerUp)} from your gifts</p>}
              <CurrencyPick cur={cur} setCur={setCur} />
            </div>
            <a href="#next" className={`${s.down} ${st!.claimed ? "" : s.downMain}`}>
              {st!.claimed ? (st!.giftsLeft ? "Your gifting crystals" : "Your reward") : "Claim it"}
            </a>
          </>
        )}
      </section>

      <div className={s.page} id="next">
        <div className={s.inner}>
          {revealed && st && (st.claimed ? <Claimed st={st} /> : <Claim st={st} setSt={setSt} />)}
          {revealed && st && (st.giftsLeft > 0 || st.gifts.length > 0) && (
            <section className={`${s.card} ${s.hot}`}>
              <GiftForm st={st} live={live} studio={knownStudio} onDone={(d) => setSt((x) => ({ ...(x ?? d), ...d }))} light />
            </section>
          )}
          {!revealed && <PatchNotes />}
          {revealed && preview && (
            <button
              type="button"
              className={s.ghost}
              onClick={() => {
                try {
                  localStorage.removeItem(KEY);
                } catch {}
                window.location.href = "/12-days-of-crystals";
              }}
            >
              Preview only: open another
            </button>
          )}
          <p className={s.small}>
            For mobile game studios hiring with MakersForge for the first time. One crystal per studio, claimed with a work email. Rewards come off a permanent hire booked by {useBy}.
          </p>
        </div>
      </div>
    </>
  );
}

/**
 * How it works, written as game patch notes (Andre 2026-12-07): the format
 * mobile game studios read every week, and the copy for the LinkedIn post.
 * Draft copy, for Andre's approval.
 */
function PatchNotes() {
  const { fmt } = useMoney();
  return (
    <section className={s.notes} aria-labelledby="notes-title">
      <header className={s.notesHead}>
        <h2 id="notes-title" className={s.h2}>
          Patch notes.
        </h2>
        <span>v12.12 · Live Friday 11 December, 9am UK</span>
      </header>

      <h3>New event</h3>
      <ul>
        <li>
          <b>The 12 Days of Crystals.</b> Live 11 to 23 December.
        </li>
        <li>Every mobile game studio gets a holiday crystal. Open it to see how much comes off your next hire.</li>
        <li>
          <b>Pre-gifting is open now.</b> Line up studios before launch and they get their crystals the moment it opens.
        </li>
      </ul>

      <h3>New items</h3>
      <ul>
        <li>
          <b>Holiday crystal ×1.</b> Yours to open. It lands on a reward off your next hire.
        </li>
        <li>
          <b>Gifting crystals ×3.</b> Send them to other studios by email or link. Every one they claim adds {fmt(EVENT.powerUp)} to yours, up to {fmt(EVENT.powerUpCap)}.
        </li>
      </ul>

      <h3>Drop rates</h3>
      <div className={s.odds}>
        {DROPS.map((d) => (
          <div key={d.gbp}>
            <Gem gbp={d.gbp} />
            <b>{fmt(d.gbp)} off</b>
            <span>{d.per1000 / 10}%</span>
          </div>
        ))}
      </div>

      <h3>Balance changes</h3>
      <ul>
        <li>The top rewards are limited. Once one is gone, a crystal that lands on it gives the next one down.</li>
        <li>A reward never takes a hire below zero. {fmt(10000)} off a {fmt(9000)} hire is a free hire.</li>
        <li>One holiday crystal per studio, claimed with a work email.</li>
        <li>Codes work on a permanent hire booked by {useBy}.</li>
      </ul>

      <h3>Bug fixes</h3>
      <ul>
        <li>Fixed job ads bringing in 500 applicants and nobody who fits. You get 5 who do.</li>
        <li>Fixed hiring managers spending Christmas reading CVs.</li>
      </ul>

      <h3>Known issues</h3>
      <ul>
        <li>Opening a crystal may cause a sudden urge to hire.</li>
      </ul>
    </section>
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
        <p className={s.p}>It&apos;s one per studio. Your code comes straight to your inbox.</p>
        {/* Andre 2026-12-09: say up front that the gift links come in the confirmation */}
        <p className={s.p}>The same email has your three gifting crystal links, so you can send them whenever you like.</p>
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
              Your code is <strong>{st.code}</strong>. Book a search online, or book a call with me and I&apos;ll apply it. Either way, book by {useBy} and it comes off your first hire.
            </p>
            {/* Both ways in (Andre 2026-12-09): the call's notes carry the code, so Andre knows it came from a crystal */}
            <div className={s.rewardActions}>
              <Link href={`/start?code=${st.code}`} className={s.submitLink}>
                Book a search
              </Link>
              <a href={bookingUrl(`Crystal ${st.code}, ${gbpText(st.total)} off${st.studio ? `, for ${st.studio}` : ""}`)} target="_blank" rel="noopener noreferrer" className={s.ghost}>
                Book a call
              </a>
            </div>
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
  light,
  studio,
}: {
  st: State | null;
  live: boolean;
  onDone: (d: State) => void;
  onOpenYours?: () => void;
  light?: boolean;
  /** Their studio when we already know it (claimed, or a personal page): no need to ask. */
  studio?: string | null;
}) {
  const [from, setFrom] = useState(studio ?? st?.studio ?? "");
  const { fmt } = useMoney();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"" | "email" | "link">("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState<{ to: string | null } | null>(null);
  // Which gift link was just copied (its token), for the "Copied" label
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (link: string, token: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(token);
    } catch {
      window.prompt?.("Copy your gift link:", link);
      setCopied(null);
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
    if (mode === "email") {
      setSent({ to: email });
      setCopied(null);
      setEmail("");
    }
  };

  const left = st?.giftsLeft ?? EVENT.giftsEach;
  const gifts = st?.gifts ?? [];
  return (
    <div className={`${s.giftForm} ${light ? s.giftLight : ""}`}>
      <h2 className={s.h2}>{left ? "Send your gifting crystals." : "All three gifting crystals claimed."}</h2>
      <p className={s.p}>
        {left
          ? `You've got ${left} of ${EVENT.giftsEach} left. Every one another studio claims adds ${fmt(EVENT.powerUp)} to your reward.`
          : `Every one they claim adds ${fmt(EVENT.powerUp)} to your reward.`}
      </p>

      {/* Two separate ways to send (Andre 2026-12-09: the mixed form felt unfinished): email on one row,
          or a link. Their studio is only asked for when we don't already know it. */}
      {left > 0 && (
        <>
          {!studio && (
            <label className={s.q}>
              <span className={s.sr}>Your studio</span>
              <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Your name or studio" autoComplete="organization" />
            </label>
          )}
          <form
            className={s.giftEmail}
            onSubmit={(e) => {
              e.preventDefault();
              send("email");
            }}
          >
            <label className={s.q}>
              <span className={s.sr}>Their work email</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Their work email" />
            </label>
            <button className={s.submit} disabled={!!busy}>
              {busy === "email" ? "Sending…" : "Send one"}
            </button>
          </form>
          {sent?.to && (
            <div className={s.sentNote}>
              <p>Sent to {sent.to}.</p>
            </div>
          )}
          {err && <p className={s.err}>{err}</p>}
          <div className={s.orRow}>
            <span>or share a link yourself</span>
          </div>
        </>
      )}

      {/* Their three gift links, always the same ones (Andre 2026-12-09): copying doesn't use one up,
          a gift only counts once another studio claims it. Also emailed to them when they claim. */}
      {gifts.length > 0 ? (
        <ul className={s.slots}>
          {gifts.map((g, i) => {
            const link = `${typeof window !== "undefined" ? window.location.origin : ""}/12-days-of-crystals?g=${encodeURIComponent(g.token)}`;
            const status = g.claimed ? `Claimed, +${fmt(EVENT.powerUp)}` : g.opened ? "Opened, not claimed yet" : g.to ? `Sent to ${g.to}` : "Ready to send";
            return (
              <li key={g.token} className={g.claimed ? s.slotDone : ""}>
                <div className={s.slotText}>
                  <b>Gift {i + 1}</b>
                  <span>{status}</span>
                </div>
                {!g.claimed && (
                  <button
                    type="button"
                    className={s.slotCopy}
                    onClick={() => {
                      if (from && from !== st?.studio) send("link"); // records who it's from on the links
                      copy(link, g.token);
                    }}
                  >
                    {copied === g.token ? "Copied" : "Copy link"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        left > 0 && (
          <button type="button" className={`${s.ghost} ${s.linkBtn}`} disabled={!!busy} onClick={() => send("link")}>
            {busy === "link" ? "Getting your links…" : "Get your gift links"}
          </button>
        )
      )}
      {copied && <p className={s.copiedNote}>Link copied. Send it to anyone at another mobile game studio.</p>}

      {onOpenYours && (gifts.some((g) => g.to || g.opened) || sent || copied) && (
        <button type="button" className={s.submit} onClick={onOpenYours}>
          Now open yours
        </button>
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

/**
 * Before launch (Andre 2026-12-07): a countdown to 9am UK on Friday 11 Dec and
 * a box to get the launch email. At zero the page reloads into the event.
 */
function Countdown({ startsAt, preview, signup, onSignup, onPreGift }: { startsAt: string; preview: boolean; signup: string; onSignup: (email: string) => void; onPreGift: () => void }) {
  const target = Date.parse(startsAt);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const n = Date.now();
      setNow(n);
      if (n >= target && !preview) window.location.reload();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target, preview]);
  const left = Math.max(0, target - (now ?? target));
  const parts: [number, string][] = [
    [Math.floor(left / 86_400_000), "days"],
    [Math.floor(left / 3_600_000) % 24, "hours"],
    [Math.floor(left / 60_000) % 60, "mins"],
    [Math.floor(left / 1000) % 60, "secs"],
  ];

  const [email, setEmail] = useState(signup);
  const [trap, setTrap] = useState("");
  const [state, setState] = useState<"" | "busy" | "done">(signup ? "done" : "");
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy");
    setErr("");
    const r = await fetch("/api/crystals/notify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, website: trap }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setState("");
      return setErr(d.error || "That didn't go through. Please try again.");
    }
    setState("done");
    onSignup(email.trim().toLowerCase());
  };

  return (
    <div className={s.countdown}>
      <div className={s.clock} role="timer" aria-label="Time until the crystals open">
        {parts.map(([n, label]) => (
          <div key={label}>
            <b>{now === null ? "··" : String(n).padStart(2, "0")}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>
      {state === "done" ? (
        <>
          <p className={s.notifyDone}>You&apos;re on the list. We&apos;ll email you the moment your crystals are ready.</p>
          <button type="button" className={s.pill} onClick={onPreGift}>
            Pre-gift your crystals
          </button>
        </>
      ) : (
        <form className={s.notify} onSubmit={submit}>
          <label className={s.sr} htmlFor="notify-email">
            Your email
          </label>
          <input id="notify-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your work email" autoComplete="email" />
          <input className={s.trap} tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} aria-hidden="true" />
          <button className={s.pill} disabled={state === "busy"}>
            {state === "busy" ? "Adding you…" : "Pre-register"}
          </button>
        </form>
      )}
      {err && <p className={s.notifyErr}>{err}</p>}
      <EmailNotice kind="alerts" deliver="once, when the crystals go live" className={s.notifyNote} />
    </div>
  );
}

/** "3 days, 21 hours" until launch, for inside the pre-gift card. */
function useUntil(startsAt: string) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the clock starts in the browser
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  if (now === null) return "";
  const left = Math.max(0, Date.parse(startsAt) - now);
  const d = Math.floor(left / 86_400_000);
  const h = Math.floor(left / 3_600_000) % 24;
  const m = Math.floor(left / 60_000) % 60;
  return d ? `${d} ${d === 1 ? "day" : "days"}, ${h} ${h === 1 ? "hour" : "hours"}` : `${h} ${h === 1 ? "hour" : "hours"}, ${m} ${m === 1 ? "min" : "mins"}`;
}

/**
 * Pre-gifting before launch (Andre 2026-12-07): up to three studios they have
 * in mind. Nothing is sent now. At 9am on launch day each one is emailed their
 * crystal, and every claim adds to the sender's reward.
 */
function PreGiftForm({
  st,
  signup,
  startsAt,
  opensOn,
  onDone,
  onBack,
}: {
  st: State | null;
  signup: string;
  startsAt: string;
  opensOn: string;
  onDone: (token: string, giftsLeft: number) => void;
  onBack: () => void;
}) {
  const until = useUntil(startsAt);
  const { fmt } = useMoney();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(["", "", ""]);
  const [shown, setShown] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [lined, setLined] = useState<string[] | null>(null);
  const left = st?.giftsLeft ?? EVENT.giftsEach;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const gifts = to.map((x) => x.trim()).filter(Boolean);
    if (!gifts.length) return setErr("Add at least one email.");
    setBusy(true);
    setErr("");
    const r = await fetch("/api/crystals/notify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: signup, from, gifts, t: st?.token }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error || "That didn't go through. Please try again.");
    onDone(d.token, d.giftsLeft);
    setLined(gifts);
  };
  return (
    <div className={s.giftForm}>
      {lined ? (
        <>
          <h2 className={s.h2}>Lined up.</h2>
          <p className={s.p}>
            {lined.join(", ")} will get {lined.length === 1 ? "their crystal" : "their crystals"} at 9am on {opensOn}, when the event opens. Every one they claim adds {fmt(EVENT.powerUp)} to yours.
          </p>
          <button type="button" className={s.ghost} onClick={onBack}>
            Back to the countdown
          </button>
        </>
      ) : !signup ? (
        <>
          <h2 className={s.h2}>Pre-gift your crystals.</h2>
          <p className={s.p}>Add your email to the countdown first, so we know who they&apos;re from.</p>
        </>
      ) : (
        <>
          <h2 className={s.h2}>Pre-gift your crystals.</h2>
          <p className={s.p}>
            Know a mobile game studio that&apos;s hiring? They get a crystal from you when it opens{until ? ` in ${until}` : ""}. Every one they claim adds {fmt(EVENT.powerUp)} to yours.
          </p>
          <form className={s.form} onSubmit={submit}>
            <label className={s.q}>
              <span className={s.sr}>From</span>
              <input required value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Your name or studio" autoComplete="organization" />
            </label>
            {to.slice(0, Math.min(shown, left)).map((v, i) => (
              <label key={i} className={s.q}>
                <span className={s.sr}>Studio {i + 1} work email</span>
                <input type="email" required={i === 0} value={v} onChange={(e) => setTo(to.map((x, j) => (j === i ? e.target.value : x)))} placeholder={i === 0 ? "Their work email" : "Another studio's work email"} />
              </label>
            ))}
            {shown < left && (
              <button type="button" className={s.back} onClick={() => setShown(shown + 1)}>
                Add another studio ({left - shown} more)
              </button>
            )}
            <button className={s.submit} disabled={busy}>
              {busy ? "Lining them up…" : "Gift them at launch"}
            </button>
            {err && <p className={s.err}>{err}</p>}
          </form>
        </>
      )}
    </div>
  );
}
