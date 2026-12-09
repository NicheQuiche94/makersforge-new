"use client";

import { InterviewRequest } from "@/components/sections/InterviewRequest";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BUDGET_LABELS, availabilityLabel, type Profile } from "@/data/roster";
import { useProfile } from "@/data/useProfile";
import { CURRENCIES, CURRENCY_SYMBOLS, type Currency, formatRate, readStoredCurrency, writeStoredCurrency } from "@/lib/currency";
import s from "./profile.module.css";

/**
 * /line-up/[id]: a Talent Directory profile on the web (Andre 2026-12-03, the
 * juniors mock-up layout, anonymised: current title, no name). The printable
 * spec at ./spec is unchanged and is still what the PDF download renders.
 */
const TONE: Record<Profile["discipline"], { label: string; g: string }> = {
  ua: { label: "Growth and UA", g: "linear-gradient(135deg, #ff8a00, #ff3d00)" },
  creative: { label: "Art and creative", g: "linear-gradient(135deg, #8b5cf6, #5b21b6)" },
  aso: { label: "ASO", g: "linear-gradient(135deg, #14b8a6, #0f766e)" },
  product: { label: "Product and monetisation", g: "linear-gradient(135deg, #3b82f6, #1d4ed8)" },
  design: { label: "Game design", g: "linear-gradient(135deg, #ec4899, #be185d)" },
  engineering: { label: "Engineering", g: "linear-gradient(135deg, #22c55e, #15803d)" },
};
const initials = (p: Profile) => p.codename.split(/[·.\s-]/)[0].slice(0, 2).toUpperCase();
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const p = useProfile(id);
  const [currency, setCurrency] = useState<Currency>("GBP");
  const [watching, setWatching] = useState(false);
  const [downloading, setDownloading] = useState(false);
  useEffect(() => {
    setCurrency(readStoredCurrency());
    if (new URLSearchParams(window.location.search).get("watch") === "1") setWatching(true);
  }, []);
  useEffect(() => {
    if (!watching) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setWatching(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [watching]);

  if (!p)
    return (
      <div className={s.page}>
        <p className={s.notFound}>
          Profile not found. <Link href="/line-up">Back to the directory</Link>
        </p>
      </div>
    );

  const tone = TONE[p.discipline] ?? { label: cap(p.discipline), g: "var(--tone-heat)" };
  // The PDF stays exactly as before: rendered from the printable spec page.
  async function downloadPdf() {
    if (!p) return;
    setDownloading(true);
    try {
      const res = await fetch(`/line-up/${p.id}/spec/pdf?currency=${currency}`);
      if (!res.ok) throw new Error(String(res.status));
      const href = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement("a"), { href, download: `MakersForge-${p.codename.replace("·", "-")}.pdf` });
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      window.open(`/line-up/${p.id}/spec?currency=${currency}`, "_blank");
    } finally {
      setDownloading(false);
    }
  }

  const rows: [string, string][] = [
    ["Availability", availabilityLabel(p)],
    ["Open to", p.availableFor.map(cap).join(" and ")],
    ...(p.availableFor.includes("contract") ? [["Day rate", p.rateMin ? formatRate(p.rateMin, currency, "day", p.rateMax) : "On request"] as [string, string]] : []),
    ...(p.salaryAnnual !== undefined ? [["Salary", formatRate(p.salaryAnnual, currency, "year", p.salaryAnnualMax)] as [string, string]] : []),
    ["Based in", p.location.label],
    ["Discipline", tone.label],
    ["Works in", p.industries.map((i) => (i === "games" ? "Games" : "Apps")).join(" and ")],
    ...(p.discipline === "ua" && p.budget !== undefined ? [["Budget managed", BUDGET_LABELS[p.budget]] as [string, string]] : []),
  ];

  return (
    <div className={s.page}>
      <div className={s.inner}>
        <Link href="/line-up" className={s.back}>
          ← All profiles
        </Link>
        <div className={s.prof}>
          <div className={s.panel}>
            <div className={s.hero}>
              <span className={s.av} style={{ background: tone.g }} aria-hidden="true">
                {initials(p)}
              </span>
              <div>
                <h1>{p.role}</h1>
                <p>
                  {p.codename} · {p.location.label}
                </p>
              </div>
            </div>
            <p className={s.bg}>{p.background}</p>

            {p.video && (
              <button type="button" className={s.spot} style={{ background: tone.g }} onClick={() => setWatching(true)}>
                {p.video.poster && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.video.poster} alt="" />
                )}
                <span className={s.play}>
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path fill="currentColor" d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.6-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
                  </svg>
                  Watch their highlight
                </span>
              </button>
            )}

            {p.summary && (
              <section className={s.sec}>
                <h2>Summary</h2>
                <p>{p.summary}</p>
              </section>
            )}
            {p.experience && p.experience.length > 0 && (
              <section className={s.sec}>
                <h2>Experience</h2>
                <ul className={s.list}>
                  {p.experience.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </section>
            )}
            {p.motivations && (
              <section className={s.sec}>
                <h2>What they want next</h2>
                <p>{p.motivations}</p>
              </section>
            )}
            {p.recruiterNotes && p.recruiterNotes.length > 0 && (
              <section className={s.sec}>
                <h2>Andre&apos;s take</h2>
                <div className={s.quote}>
                  {p.recruiterNotes.map((x, i) => (
                    <p key={i}>{x}</p>
                  ))}
                </div>
              </section>
            )}
            {p.skills && p.skills.length > 0 && (
              <section className={s.sec}>
                <h2>Skills</h2>
                <div className={s.tags}>
                  {p.skills.map((x) => (
                    <span key={x}>{x}</span>
                  ))}
                </div>
              </section>
            )}
            {p.favourites && (p.favourites.game || p.favourites.colour || p.favourites.song) && (
              <section className={s.sec}>
                <h2>A bit about them</h2>
                <div className={s.favs}>
                  {p.favourites.game && (
                    <div>
                      <b>{p.favourites.game}</b>
                      <span>Favourite game</span>
                    </div>
                  )}
                  {p.favourites.colour && (
                    <div>
                      <b>
                        {p.favourites.colourHex && <i style={{ background: p.favourites.colourHex }} />}
                        {p.favourites.colour}
                      </b>
                      <span>Favourite colour</span>
                    </div>
                  )}
                  {p.favourites.song && (
                    <div>
                      <b>{p.favourites.song}</b>
                      <span>Favourite song</span>
                    </div>
                  )}
                </div>
              </section>
            )}
            <InterviewRequest codename={p.codename} />
          </div>

          <aside className={`${s.panel} ${s.side}`}>
            <Link href={`/pricing?candidate=${p.id}#plans`} className={s.cta}>
              Request an interview
            </Link>
            <button type="button" className={s.ghost} onClick={downloadPdf} disabled={downloading}>
              {downloading ? "Preparing PDF…" : "Download PDF"}
            </button>
            <div className={s.seg} role="group" aria-label="Currency">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={currency === c ? s.on : ""}
                  aria-pressed={currency === c}
                  onClick={() => {
                    setCurrency(c);
                    writeStoredCurrency(c);
                  }}
                >
                  {CURRENCY_SYMBOLS[c]}
                </button>
              ))}
            </div>
            <dl className={s.rows}>
              {rows.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <span className={s.trust}>
              <i>✓</i>Interviewed by MakersForge
            </span>
          </aside>
        </div>
      </div>

      {watching && p.video && (
        <div className={s.lightbox} role="dialog" aria-modal="true" aria-label={`${p.codename} talent highlight`} onClick={() => setWatching(false)}>
          <div className={s.player} onClick={(e) => e.stopPropagation()}>
            <video src={p.video.src} poster={p.video.poster} controls autoPlay playsInline />
            <button type="button" className={s.close} onClick={() => setWatching(false)} aria-label="Close">
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
