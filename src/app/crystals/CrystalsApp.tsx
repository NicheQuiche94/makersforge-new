"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EmailNotice } from "@/components/legal/EmailNotice";
import { DROPS, EVENT, gbpText, rarity } from "@/lib/crystalEvent";
import s from "./crystals.module.css";

/**
 * /crystals (Andre 2026-12-07). Three views on one page:
 *   no link   the event: the crystal turning, the form, how it works, the odds
 *   ?t=       their crystal: tap it open (the roll happens on the server)
 *   opened    the reward, its status, and the gift crystal to send on
 * ?g= is a gift link: it becomes their own crystal link.
 * Draft copy, for Andre's approval.
 */
type State = {
  token: string;
  studio: string;
  opened: boolean;
  gbp: number | null;
  powerUp: number;
  total: number;
  status: "pending" | "approved" | "declined";
  code: string | null;
  used: boolean;
  giftedBy: string | null;
  giftsLeft: number;
  gifts: { to: string; opened: boolean }[];
  useBy: string;
};
type StageApi = import("./CrystalStage").CrystalStage;

const useBy = new Date(`${EVENT.useBy}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

function Stage({ onReady, compact, onTap, label }: { onReady: (s: StageApi | null) => void; compact?: boolean; onTap?: () => void; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [flash, setFlash] = useState(0);
  useEffect(() => {
    let stage: StageApi | null = null;
    let dead = false;
    import("./CrystalStage")
      .then(({ CrystalStage }) => {
        if (dead || !ref.current) return;
        try {
          stage = new CrystalStage(ref.current, {
            compact,
            reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
            onFlash: () => setFlash((n) => n + 1),
          });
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
      {flash > 0 && <span key={flash} className={s.flash} aria-hidden="true" />}
    </div>
  );
}

export function CrystalsApp() {
  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const t = q.get("t");
    const g = q.get("g");
    if (!t && !g) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the URL once on load
      setLoading(false);
      return;
    }
    fetch(`/api/crystals/state?${t ? `t=${encodeURIComponent(t)}` : `g=${encodeURIComponent(g!)}`}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else {
          setState(d);
          if (g) window.history.replaceState(null, "", `/crystals?t=${encodeURIComponent(d.token)}`);
        }
      })
      .catch(() => setError("We couldn't load your crystal. Please try the link again."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className={s.stage} aria-busy="true" />;
  if (error)
    return (
      <div className={s.page}>
        <div className={s.inner}>
          <div className={s.card}>
            <h1 className={s.h2}>{error}</h1>
            <Link href="/crystals" className={s.ghost}>
              About the crystals
            </Link>
          </div>
        </div>
      </div>
    );
  if (state) return <Crystal initial={state} />;
  return <Landing />;
}

/* ---------- the event page ---------- */

function Landing() {
  const [form, setForm] = useState({ email: "", studio: "", website: "" });
  const [sent, setSent] = useState<{ email: string; devLink?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await fetch("/api/crystals/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) setErr(d.error || "That didn't go through. Please try again.");
    else setSent({ email: form.email, devLink: d.devLink });
  };
  const start = new Date(EVENT.start);
  const end = new Date(Date.parse(EVENT.end) - 1);
  const dates = `${start.getUTCDate()} to ${end.getUTCDate()} ${end.toLocaleDateString("en-GB", { month: "long" })}`;

  return (
    <>
      <section className={`${s.stage} ${s.stageLanding}`}>
        <Stage onReady={() => {}} compact label="A MakersForge crystal, turning" />
        <div className={s.stageTop}>
          <h1 className={s.display}>Open a crystal.</h1>
          <p className={s.lede}>Up to £10,000 off a hire. Open one, gift the other.</p>
          <a href="#get" className={s.cta}>
            Get your crystals
          </a>
          <span className={s.dates}>{dates}</span>
        </div>
      </section>

      <div className={s.page}>
        <div className={s.inner}>
          <section id="get" className={s.card}>
            {sent ? (
              <div className={s.sent}>
                <h2 className={s.h2}>Your crystal is in your inbox.</h2>
                <p className={s.p}>We&apos;ve sent it to {sent.email}. Open the email on any device to open your crystal.</p>
                {sent.devLink && (
                  <a href={sent.devLink} className={s.ghost}>
                    Preview only: open it here
                  </a>
                )}
              </div>
            ) : (
              <form onSubmit={submit} className={s.form}>
                <h2 className={s.h2}>Get your crystals.</h2>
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
                  {busy ? "Sending…" : "Send my crystals"}
                </button>
                {err && <p className={s.err}>{err}</p>}
                <EmailNotice deliver="your crystal" about="the crystal event" />
              </form>
            )}
          </section>

          <section className={s.block}>
            <h2 className={s.h2c}>How it works.</h2>
            <ol className={s.steps}>
              <li>
                <b>Open your crystal.</b>
                <span>Tap it open to see how much comes off your next hire.</span>
              </li>
              <li>
                <b>Gift the second one.</b>
                <span>Send it to another studio. When they open it, your reward goes up {gbpText(EVENT.powerUp)}.</span>
              </li>
              <li>
                <b>Book a search.</b>
                <span>We confirm your studio, email your code, and it comes off your first hire. Book by {useBy}.</span>
              </li>
            </ol>
          </section>

          <section className={s.block}>
            <h2 className={s.h2c}>The odds.</h2>
            <div className={s.odds}>
              {DROPS.map((d) => (
                <div key={d.gbp}>
                  <i style={{ background: rarity(d.gbp).deep }} />
                  <b>{gbpText(d.gbp)} off</b>
                  <span>{d.per1000 / 10}%</span>
                </div>
              ))}
            </div>
            <p className={s.small}>
              The top prizes are limited for the event. Once one is gone, a crystal that lands on it gives the next one down. A reward never takes a hire below zero, so £10,000 off a £9,000 hire is a free hire.
            </p>
          </section>

          <p className={s.small}>
            For mobile game studios hiring with MakersForge for the first time. One crystal per studio, and anyone at the studio can open it. Open yours by {end.getUTCDate()} December. We check every studio before a reward goes live. Rewards come off a permanent hire.
          </p>
        </div>
      </div>
    </>
  );
}

/* ---------- their crystal ---------- */

function Crystal({ initial }: { initial: State }) {
  const [st, setSt] = useState(initial);
  const [taps, setTaps] = useState(0);
  const [revealed, setRevealed] = useState(initial.opened);
  const [err, setErr] = useState("");
  const stage = useRef<StageApi | null>(null);
  const result = useRef<Promise<State | { error: string }> | null>(null);
  const releasing = useRef(false);

  const onReady = useCallback(
    (sg: StageApi | null) => {
      stage.current = sg;
      if (initial.opened && initial.gbp) sg?.opened(rarity(initial.gbp).glow);
    },
    [initial],
  );

  const open = () =>
    (result.current ??= fetch("/api/crystals/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: st.token }) })
      .then((r) => r.json())
      .catch(() => ({ error: "We couldn't open your crystal. Please try again." })));

  const tap = async () => {
    if (revealed || releasing.current) return;
    const n = stage.current ? stage.current.tap() : taps + 1;
    setTaps(n);
    open(); // roll on the first tap, so it's ready by the third
    if (n < 3) return;
    releasing.current = true;
    const d = await open();
    if ("error" in d) {
      setErr(d.error);
      result.current = null;
      releasing.current = false;
      return;
    }
    if (stage.current) await stage.current.release(rarity(d.gbp ?? 1000).glow);
    setSt((x) => ({ ...x, ...d }));
    setRevealed(true);
  };

  const r = rarity(st.gbp ?? 1000);
  return (
    <>
      <section className={`${s.stage} ${revealed ? s.stageOpen : ""}`} style={{ ["--glow" as string]: r.glow }}>
        <Stage onReady={onReady} onTap={revealed ? undefined : tap} label={revealed ? "Your opened crystal" : "Your crystal. Tap it three times to open it."} />
        {!revealed ? (
          <>
            <div className={s.stageTop}>
              <p className={s.for}>{st.giftedBy ? `${st.giftedBy} sent you a crystal.` : `For ${st.studio}.`}</p>
            </div>
            <div className={s.stageBottom}>
              <p className={s.hint}>{err || (taps === 0 ? "Tap the crystal to open it." : taps === 1 ? "Again." : "Once more.")}</p>
              <span className={s.pips} aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <i key={i} className={i < taps ? s.pipOn : ""} />
                ))}
              </span>
            </div>
          </>
        ) : (
          <div className={s.reveal}>
            <p className={s.amount}>{gbpText(st.total)}</p>
            <p className={s.off}>off your next hire</p>
            {st.powerUp > 0 && <p className={s.boost}>Includes +{gbpText(st.powerUp)} from your gift</p>}
          </div>
        )}
        {revealed && (
          <a href="#next" className={s.down}>
            {st.giftsLeft ? "Your gift crystal" : "Your reward"}
          </a>
        )}
      </section>

      {revealed && (
        <div className={s.page} id="next">
          <div className={s.inner}>
            <section className={s.card}>
              {st.status === "approved" && st.code ? (
                <>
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
                </>
              ) : st.status === "declined" ? (
                <>
                  <h2 className={s.h2}>We couldn&apos;t confirm this one.</h2>
                  <p className={s.p}>The event is for mobile game studios new to MakersForge. If we&apos;ve got that wrong, reply to our email and we&apos;ll take another look.</p>
                </>
              ) : (
                <>
                  <h2 className={s.h2}>Reserved for {st.studio}.</h2>
                  <p className={s.p}>We&apos;re checking your studio now. Your code will be in your inbox soon, ready to use on a search booked by {useBy}.</p>
                </>
              )}
            </section>
            <Gift st={st} setSt={setSt} />
          </div>
        </div>
      )}
    </>
  );
}

function Gift({ st, setSt }: { st: State; setSt: (s: State) => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [devLink, setDevLink] = useState("");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await fetch("/api/crystals/gift", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: st.token, email }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error || "That didn't go through. Please try again.");
    setSt({ ...st, ...d });
    if (d.devLink) setDevLink(d.devLink);
  };
  return (
    <section className={`${s.card} ${s.giftCard}`}>
      <h2 className={s.h2}>{st.giftsLeft ? "Gift your second crystal." : "Your gift is on its way."}</h2>
      {st.giftsLeft > 0 ? (
        <form onSubmit={send} className={s.form}>
          <p className={s.p}>Send it to someone at another mobile game studio. When they open it, your reward goes up {gbpText(EVENT.powerUp)}.</p>
          <label className={s.q}>
            <span>Their work email</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@theirstudio.com" />
          </label>
          <button className={s.submit} disabled={busy}>
            {busy ? "Sending…" : "Send the gift"}
          </button>
          {err && <p className={s.err}>{err}</p>}
          <p className={s.small}>We&apos;ll email them once, from Andre, with their crystal. Nothing else unless they ask.</p>
        </form>
      ) : (
        <ul className={s.giftList}>
          {st.gifts.map((g) => (
            <li key={g.to}>
              <span>{g.to}</span>
              <b className={g.opened ? s.giftOpened : ""}>{g.opened ? `Opened, +${gbpText(EVENT.powerUp)}` : "Not opened yet"}</b>
            </li>
          ))}
        </ul>
      )}
      {devLink && (
        <a href={devLink} className={s.ghost}>
          Preview only: open their gift
        </a>
      )}
    </section>
  );
}
