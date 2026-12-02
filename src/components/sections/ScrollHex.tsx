"use client";

import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/atoms/Logo";
import styles from "./ScrollHex.module.css";

/**
 * The hex that follows you (Andre 2026-12-02): once you scroll past the hero,
 * a small MakersForge hex keeps you company in the side margins. Every
 * section or so it hops to the other side along a little arc, and it turns as
 * you scroll. Only where the margins are wide enough to never cover content.
 */
export function ScrollHex() {
  const [on, setOn] = useState(false);
  const [side, setSide] = useState<"right" | "left">("right");
  const [hop, setHop] = useState(0);
  const turn = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let lastSide: "right" | "left" = "right";
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const vh = window.innerHeight;
      const hero = (document.querySelector("[data-nav-gradient]") as HTMLElement | null)?.offsetHeight ?? vh;
      const footer = document.querySelector("footer")?.getBoundingClientRect().top ?? Infinity;
      setOn(y > hero * 0.75 && footer > vh * 0.6);
      const next = Math.floor(Math.max(0, y - hero * 0.75) / (vh * 1.1)) % 2 === 0 ? "right" : "left";
      if (next !== lastSide) {
        lastSide = next;
        setSide(next);
        setHop((h) => h + 1);
      }
      if (turn.current) turn.current.style.transform = `rotate(${(y * 0.18) % 360}deg)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className={`${styles.hex} ${on ? styles.on : ""} ${side === "left" ? styles.left : ""}`} aria-hidden="true">
      <div key={hop} className={styles.arc}>
        <div ref={turn} className={styles.turn}>
          <Logo variant="mark" size={54} title="" />
        </div>
      </div>
    </div>
  );
}
