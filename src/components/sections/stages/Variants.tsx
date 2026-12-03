import Link from "next/link";
import { STAGES } from "./data";
import { StageLink } from "./StageLink";
import s from "./stages.module.css";

/* Three treatments of the three stages, for Andre to compare (2026-12-02). */

function Head() {
  return (
    <header className={s.head}>
      <h2 className={s.h2}>
        Every hire has <span className="gr">three stages.</span>
      </h2>
      <p className={s.lede}>We help with all three.</p>
    </header>
  );
}

/** A · Spectrum core: the paid card wears the rotating spectrum ring; free cards get a stamp and a full-width heat button; hover opens "What you get". */
export function StagesA() {
  return (
    <section className={s.section}>
      <div className="container">
        <Head />
        <ol className={s.aRow}>
          {STAGES.map((x) => (
            <li key={x.name} className={`${s.aCard} ${x.core ? s.aCore : ""}`} tabIndex={0}>
              {x.core ? <span className={s.aRibbon}>Our core service</span> : <span className={s.aStamp}>Free</span>}
              <span className={s.num}>{x.n}</span>
              <h3 className={s.aName}>{x.name}</h3>
              <p className={s.stageLine}>{x.stage}</p>
              <div className={s.aSwap}>
              <div className={s.aOffer}>
                <b>{x.offer}</b>
                {x.core && <span className={s.aPrice}>{x.price}</span>}
                <p>{x.what}</p>
              </div>
              <div className={s.aMore}>
                <div>
                  <p className={s.moreTitle}>What you get</p>
                  <ul className={s.ticks}>
                    {x.included.map((i, j) => (
                      <li key={i} style={{ ["--j" as string]: j }}>{i}</li>
                    ))}
                  </ul>
                  <p className={s.best}>Best for: {x.bestFor}</p>
                </div>
              </div>
              </div>
              <Link href={x.cta.href} className={x.core ? s.spectrumBtn : s.heatBtn}>
                {x.cta.label} →
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** B · Expanding row: the hovered stage grows and opens; the core one starts open under a spectrum banner. */
export function StagesB() {
  return (
    <section className={s.section}>
      <div className="container">
        <Head />
        <ol className={s.bRow}>
          {STAGES.map((x) => (
            <li key={x.name} className={`${s.bCard} ${x.core ? s.bCore : ""}`} tabIndex={0}>
              <div className={s.bTop}>
                <span className={x.core ? `${s.bStamp} ${s.bPremium}` : s.bStamp}>{x.core ? "Premium" : x.soon ? "Free*" : "Free"}</span>
              </div>
              <h3 className={s.bName}>{x.name}</h3>
              <p className={s.stageLine}>{x.stage}</p>
              <div className={s.bMore}>
                <div>
                  <p className={s.bOffer}>{x.offer}</p>
                  <ul className={s.ticks}>
                    {x.included.map((i, j) => (
                      <li key={i} style={{ ["--j" as string]: j }}>{i}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className={s.bCtas}>
                {x.soon ? (
                  <span className={`${s.heatBtn} ${s.soonBtn}`} aria-disabled="true">
                    {x.cta.label}
                  </span>
                ) : (
                  <StageLink href={x.cta.href} stage={x.name} className={x.core ? s.spectrumBtn : s.heatBtn}>
                    {x.cta.label}
                  </StageLink>
                )}
                {x.alt && (
                  <StageLink href={x.alt.href} stage={x.name} className={s.altLink}>
                    {x.alt.label}
                  </StageLink>
                )}
              </div>
            </li>
          ))}
        </ol>
        <p className={s.hint}>Hover a stage to see what&apos;s included.</p>
        {STAGES.some((x) => x.soon) && <p className={s.footnote}>*Free once it&apos;s live.</p>}
      </div>
    </section>
  );
}

/** C · Plan cards: price-led like a pricing table; hover slides the details up over the card. */
export function StagesC() {
  return (
    <section className={s.section}>
      <div className="container">
        <Head />
        <ol className={s.cRow}>
          {STAGES.map((x) => (
            <li key={x.name} className={`${s.cCard} ${x.core ? s.cCore : ""}`} tabIndex={0}>
              <div className={s.cFace}>
                <p className={s.cStage}>
                  <span>{x.n}</span> {x.name}
                </p>
                <div className={s.cPrice}>{x.priceBig}</div>
                <p className={s.cOffer}>{x.offer}</p>
                <p className={s.stageLine}>{x.what}</p>
                <Link href={x.cta.href} className={x.core ? s.spectrumBtn : s.heatBtn}>
                  {x.cta.label} →
                </Link>
                <span className={s.cPeek}>What&apos;s included ↑</span>
              </div>
              <div className={s.cDetail}>
                <p className={s.moreTitle}>{x.name}</p>
                <p className={s.cDetailLine}>{x.stage}</p>
                <ul className={s.ticks}>
                  {x.included.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
                <Link href={x.cta.href} className={x.core ? s.spectrumBtn : s.heatBtn}>
                  {x.cta.label} →
                </Link>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
