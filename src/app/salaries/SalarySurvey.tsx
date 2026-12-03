"use client";

import { useState } from "react";
import { CURRENCIES, CURRENCY_SYMBOLS, type Currency } from "@/lib/currency";
import { useCurrency } from "@/lib/useCurrency";
import { track } from "@/lib/analytics";
import { DISC_COLOUR, DISC_NAME, DISCS, LEVEL_NAME, money, SORTS, specialisms, SURVEY, updatedLabel, type Band, type Disc, type Sort } from "@/lib/salarySurvey";
import s from "./salaries.module.css";

/* One scale for the four discipline tables, so their bars compare. */
const shown = SURVEY.disciplines.flatMap((d) => d.levels.map((l) => l.band).filter(Boolean)) as Band[];
const LO = Math.floor(Math.min(...shown.map((b) => b.low)) / 10000) * 10000;
const HI = Math.ceil(Math.max(...shown.map((b) => b.high)) / 10000) * 10000;
const pc = (v: number, lo = LO, hi = HI) => `${(((v - lo) / (hi - lo)) * 100).toFixed(2)}%`;

function Range({ b, colour, lo, hi, dot }: { b: Band; colour: string; lo?: number; hi?: number; dot?: boolean }) {
  return (
    <div className={dot ? s.rangeDot : s.range} style={{ ["--c" as string]: colour }}>
      <i style={{ left: pc(b.low, lo, hi), width: `calc(${pc(b.high, lo, hi)} - ${pc(b.low, lo, hi)})` }} />
      <b style={{ left: pc(b.mid, lo, hi) }} />
    </div>
  );
}

export function SalarySurvey() {
  const [cur, setCur] = useCurrency();
  const [disc, setDisc] = useState<Disc | "all">("all");
  const [sort, setSort] = useState<Sort>("high");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const m = (n: number) => money(n, cur);
  const list = specialisms(disc, sort);
  const sLo = Math.floor(Math.min(...SURVEY.specialisms.map((x) => x.low)) / 10000) * 10000;
  const sHi = Math.ceil(Math.max(...SURVEY.specialisms.map((x) => x.high)) / 10000) * 10000;
  const xpMax = Math.max(...SURVEY.experience.map((x) => x.band?.mid ?? 0));

  // The PDF comes out the way they've left the page: currency, discipline and order.
  const download = async () => {
    setBusy(true);
    setErr("");
    track("salary_survey_download", { cur, disc, sort });
    try {
      const r = await fetch(`/api/salaries/pdf?cur=${cur}&disc=${disc}&sort=${sort}`);
      if (!r.ok) throw new Error();
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: `MakersForge mobile games salaries ${cur}.pdf` });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      setErr("Couldn't make the PDF just now. Try again in a moment.");
    }
    setBusy(false);
  };

  return (
    <div className={s.page}>
      <section className={s.band}>
        <div className={s.inner}>
          <header className={s.head}>
            <div className={s.meta}>
              <span className={s.live}>Live, updated as we go</span>
              <span>Updated {updatedLabel()}</span>
            </div>
            <h1>
              Mobile games salaries, <span className="gr">from the people we place.</span>
            </h1>
            <p className={s.lede}>What engineers, designers, artists and UA and growth people across Europe are asking for, by seniority. Taken from more than 200 candidates we&apos;ve represented.</p>
          </header>
          <div className={s.toolbar}>
            <div className={s.seg} role="radiogroup" aria-label="Currency">
              {CURRENCIES.map((c: Currency) => (
                <button key={c} role="radio" aria-checked={cur === c} className={cur === c ? s.on : ""} onClick={() => setCur(c)}>
                  {CURRENCY_SYMBOLS[c]} {c}
                </button>
              ))}
            </div>
            <button className={s.heat} onClick={download} disabled={busy}>
              {busy ? "Making your PDF…" : "Download PDF"}
            </button>
          </div>
          {err && <p className={s.err}>{err}</p>}
          <p className={s.hint}>The download keeps your currency and how you&apos;ve sorted the specialisms.</p>
        </div>
      </section>

      <section className={`${s.band} ${s.deep}`}>
        <div className={s.inner}>
          <header className={s.head}>
            <h2>By discipline and seniority</h2>
            <p className={s.lede}>Annual base salary asked for. The middle half of people sit between low and high.</p>
          </header>
          <div className={s.four}>
            {DISCS.map((key) => {
              const d = SURVEY.disciplines.find((x) => x.disc === key)!;
              return (
                <div key={key} className={s.card} style={{ ["--c" as string]: DISC_COLOUR[key] }}>
                  <div className={s.dhead}>
                    <h3>{DISC_NAME[key]}</h3>
                    {d.all && (
                      <div className={s.typ}>
                        <b>{m(d.all.mid)}</b>
                        <span>median, all levels</span>
                      </div>
                    )}
                  </div>
                  <table className={s.table}>
                    <thead>
                      <tr>
                        <th>Seniority</th>
                        <th>Low</th>
                        <th>Median</th>
                        <th>High</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.levels.map((l) =>
                        l.band ? (
                          <tr key={l.level}>
                            <td>
                              {LEVEL_NAME[l.level]}
                              <Range b={l.band} colour={DISC_COLOUR[key]} />
                            </td>
                            <td>{m(l.band.low)}</td>
                            <td className={s.med}>{m(l.band.mid)}</td>
                            <td>{m(l.band.high)}</td>
                          </tr>
                        ) : (
                          <tr key={l.level}>
                            <td>{LEVEL_NAME[l.level]}</td>
                            <td colSpan={3} className={s.soon}>
                              Not enough data yet
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
          <p className={s.note}>We only show a figure when at least eight people are behind it. Gaps fill in as the survey grows.</p>
        </div>
      </section>

      <section className={s.band}>
        <div className={s.inner}>
          <header className={s.head}>
            <h2>
              Which specialisms <span className="gr">ask for more</span>
            </h2>
            <p className={s.lede}>Senior and lead people, by what they specialise in. The dot is the median, the shading is low to high.</p>
          </header>
          <div className={s.controls}>
            <div className={s.chips} role="radiogroup" aria-label="Discipline">
              {(["all", ...DISCS] as const).map((d) => (
                <button key={d} role="radio" aria-checked={disc === d} className={disc === d ? s.chipOn : ""} style={d === "all" ? undefined : { ["--c" as string]: DISC_COLOUR[d] }} onClick={() => setDisc(d)}>
                  {d === "all" ? "All" : DISC_NAME[d]}
                </button>
              ))}
            </div>
            <div className={s.seg} role="radiogroup" aria-label="Sort">
              {SORTS.map((x) => (
                <button key={x.id} role="radio" aria-checked={sort === x.id} className={sort === x.id ? s.on : ""} onClick={() => setSort(x.id)}>
                  {x.label}
                </button>
              ))}
            </div>
          </div>
          <div className={s.card}>
            {list.length ? (
              list.map((x) => (
                <div key={x.disc + x.tag} className={s.rk} style={{ ["--c" as string]: DISC_COLOUR[x.disc] }}>
                  <div className={s.rkName}>
                    {x.tag}
                    <small>{DISC_NAME[x.disc]}</small>
                  </div>
                  <Range b={x} colour={DISC_COLOUR[x.disc]} lo={sLo} hi={sHi} dot />
                  <div className={s.rkVal}>{m(x.mid)}</div>
                </div>
              ))
            ) : (
              <p className={s.soon}>Not enough data yet for this discipline.</p>
            )}
          </div>
        </div>
      </section>

      <section className={`${s.band} ${s.deep}`}>
        <div className={s.inner}>
          <header className={s.head}>
            <h2>What experience is worth</h2>
            <p className={s.lede}>Median salary asked for by years in the discipline, all four disciplines together.</p>
          </header>
          <div className={`${s.card} ${s.steps}`}>
            {SURVEY.experience.map((x) => (
              <div key={x.label} className={s.step}>
                {x.band ? (
                  <div className={s.col} style={{ height: `${Math.round((x.band.mid / xpMax) * 200)}px`, opacity: 0.55 + (x.band.mid / xpMax) * 0.45 }}>
                    {m(x.band.mid)}
                  </div>
                ) : (
                  <div className={`${s.col} ${s.colSoon}`}>Not enough yet</div>
                )}
                <span>{x.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={s.band}>
        <div className={s.inner}>
          <header className={s.head}>
            <h2>How we made it</h2>
          </header>
          <div className={s.how}>
            <div className={s.card}>
              <b>Who</b>
              <p>Candidates MakersForge has represented for mobile games roles across Europe, from our own records and conversations.</p>
            </div>
            <div className={s.card}>
              <b>What</b>
              <p>The base salary each person asked for to move, a year. Low, median and high are the 25th, 50th and 75th percentiles. Euros and dollars are converted from pounds.</p>
            </div>
            <div className={s.card}>
              <b>When</b>
              <p>This is a live survey. We add people as we speak to them and update the figures as the groups grow.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
