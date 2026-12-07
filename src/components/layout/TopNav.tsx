"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/atoms/Logo";
import { menuResources } from "@/lib/resources";
import { EVENT } from "@/lib/crystalEvent";
import styles from "./TopNav.module.css";

/* `hide`: homepage shortcuts that step aside on smaller laptops so the pill
   never overflows (2026-11-11). */
const LINKS: { href: string; label: string; hide?: "lg" | "md" }[] = [
  { href: "/resources", label: "Resources" },
  { href: "/line-up", label: "Talent Directory" },
  { href: "/#proof", label: "Case study", hide: "md" },
  { href: "/pricing", label: "Plans & pricing" },
];

/**
 * Site nav — Variant E per Andre's call after seeing F live.
 *
 * Structure: two distinct chips edge-anchored.
 *   - Left  : white logo card with normal-colour logo (gradient hex
 *             + ink MF mark + ink wordmark). White surface lets the
 *             logo keep its branded colours instead of going monochrome.
 *   - Right : pill containing links + CTA.
 *
 * The right pill is SCROLL-AWARE — it has two visual modes that
 * swap based on whether the nav is currently floating over a
 * gradient surface (homepage hero) or a cream surface (everywhere
 * else, including homepage after scrolling past the hero):
 *
 *   - "gradient" mode (E original) : glass background +
 *     white links + solid white CTA. Looks E-on-hero.
 *   - "light"    mode (cream-safe) : white pill + ink links +
 *     gradient CTA. Works on cream sections.
 *
 * Detection: HeroPanel marks itself with [data-nav-gradient]. The
 * nav checks whether that element's bottom is still below the
 * pill (~60px from viewport top) on every scroll/resize. When
 * absent (other pages) or scrolled past, light mode kicks in.
 *
 * The logo card on the left stays white in both modes — gives the
 * logo a consistent surface to live on regardless of what's behind.
 */
export function TopNav({ activeHref }: { activeHref?: string }) {
  const [mode, setMode] = useState<"gradient" | "light">("light");
  const [menu, setMenu] = useState(false);
  // The 12 Days of Crystals pill, from now until the event ends (Andre 2026-12-07). Set after load so server and browser agree.
  const [crystals, setCrystals] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the date check runs once in the browser
  useEffect(() => setCrystals(Date.now() < Date.parse(EVENT.end)), []);
  const resources = menuResources();
  const inResources = !!activeHref && (activeHref === "/resources" || resources.some((r) => r.href === activeHref));

  useEffect(() => {
    if (typeof window === "undefined") return;

    const checkMode = () => {
      const anchor = document.querySelector("[data-nav-gradient]");
      if (!anchor) {
        setMode("light");
        return;
      }
      const rect = anchor.getBoundingClientRect();
      // Nav pill sits at top: 14, pill height ~46px → nav extends to ~60.
      // We're "over" the gradient if the anchor's bottom is still
      // below the nav bottom edge.
      setMode(rect.bottom > 60 ? "gradient" : "light");
    };

    checkMode();
    window.addEventListener("scroll", checkMode, { passive: true });
    window.addEventListener("resize", checkMode);

    return () => {
      window.removeEventListener("scroll", checkMode);
      window.removeEventListener("resize", checkMode);
    };
  }, []);

  return (
    <div
      className={`${styles.wrap} ${
        mode === "gradient" ? styles.modeGradient : styles.modeLight
      }`}
      data-nav-mode={mode}
    >
      <nav className={styles.nav} aria-label="Primary">
        {/* Logo card — always white, normal-colour logo */}
        <div className={styles.leftCluster}>
        <div className={styles.logoCard}>
          <Link
            href="/"
            className={styles.logoLink}
            aria-label="MakersForge home"
          >
            {/* Phones get the hex mark only, so the bar fits (Andre 2026-12-03). */}
            <Logo size={38} className={styles.logoFull} />
            <Logo size={36} variant="mark" className={styles.logoMark} />
          </Link>
        </div>
        {crystals && (
          <Link href="/crystals" className={`${styles.eventPill} ${activeHref === "/crystals" ? styles.activeLink : ""}`} aria-label="The 12 Days of Crystals">
            <svg viewBox="0 0 40 46" width="18" height="21" aria-hidden="true">
              <polygon points="20,1 38,12 38,34 20,45 2,34 2,12" fill="#15803d" />
              <polygon points="20,1 38,12 20,23 2,12" fill="#4ade80" opacity="0.8" />
              <rect x="2" y="20" width="36" height="6" fill="#c8102e" />
            </svg>
            <span className={styles.eventText}>12 Days of Crystals</span>
          </Link>
        )}
        </div>

        {/* Right cluster. The standalone Job board pill (.jobsPill) is pulled
            while the board is reworked (Andre 2026-10-23); its styles are
            kept in the CSS module for when it comes back. */}
        <div className={styles.rightCluster}>
          {/* Main nav pill — adaptive */}
          <div className={styles.rightPill}>
            <ul className={styles.links}>
              {LINKS.map((link) =>
                link.href === "/resources" ? (
                  /* Resources dropdown (Andre 2026-12-03): every free tool, the salary data and the guides. */
                  <li
                    key={link.href}
                    className={styles.menuItem}
                    onMouseEnter={() => setMenu(true)}
                    onMouseLeave={() => setMenu(false)}
                    onFocus={() => setMenu(true)}
                    onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setMenu(false)}
                  >
                    <button
                      type="button"
                      className={`${styles.menuBtn} ${inResources ? styles.activeLink : ""}`}
                      aria-expanded={menu}
                      aria-haspopup="true"
                      onClick={() => setMenu(!menu)}
                    >
                      Resources <i className={styles.menuChev} aria-hidden="true" />
                    </button>
                    {menu && (
                      <div className={styles.menu}>
                        {resources.map((x) => (
                          <Link key={x.href + x.title} href={x.href} className={styles.menuLink} onClick={() => setMenu(false)}>
                            <strong>{x.title}</strong>
                            <span>{x.tag}</span>
                          </Link>
                        ))}
                        <Link href="/resources" className={styles.menuAll} onClick={() => setMenu(false)}>
                          See all
                        </Link>
                      </div>
                    )}
                  </li>
                ) : (
                <li key={link.href} className={link.hide === "lg" ? styles.hideLg : link.hide === "md" ? styles.hideMd : undefined}>
                  <Link
                    href={link.href}
                    className={activeHref === link.href || (link.href === "/resources" && inResources) ? styles.activeLink : ""}
                  >
                    {link.label}
                  </Link>
                </li>
                ),
              )}
            </ul>
            {/* The way back into the client portal (Andre 2026-11-04); stays visible on phones. */}
            <Link href="/account" className={`${styles.login} ${activeHref === "/account" ? styles.activeLink : ""}`}>
              Client login
            </Link>
            {/* Self-onboarding is the nav action (Andre 2026-11-02). */}
            <Link href="/start" className={styles.cta}>
              Get started
            </Link>
          </div>
        </div>
      </nav>
    </div>
  );
}
