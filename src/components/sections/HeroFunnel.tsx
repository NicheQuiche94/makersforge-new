import styles from "./HeroFunnel.module.css";

/**
 * 500 → 5 (motion pass, 2026-12-02): a field of candidates; most fade back,
 * five light up and glide into a row. The D2C idea shown, not said.
 * Positions are fixed (seeded), so server and client render the same.
 */
const COLS = 15;
const ROWS = 8;
const PICK = [18, 41, 67, 86, 103]; // the five
const ROW_Y = 86; // where the five line up (% of the box)

function rand(i: number) {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const DOTS = Array.from({ length: COLS * ROWS }, (_, i) => {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  const x = (c / (COLS - 1)) * 100 + (rand(i) - 0.5) * 4;
  const y = (r / (ROWS - 1)) * 62 + (rand(i + 99) - 0.5) * 4;
  const k = PICK.indexOf(i);
  return { x, y, k, d: rand(i + 7) * 0.9 };
});

export function HeroFunnel() {
  return (
    <div className={styles.funnel} aria-hidden="true">
      {DOTS.map((p, i) =>
        p.k >= 0 ? (
          <i
            key={i}
            className={`${styles.dot} ${styles.pick}`}
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              ["--x1" as string]: `${18 + p.k * 16}%`,
              ["--y1" as string]: `${ROW_Y}%`,
              ["--d" as string]: `${p.d}s`,
              ["--k" as string]: p.k,
            }}
          />
        ) : (
          <i key={i} className={styles.dot} style={{ left: `${p.x}%`, top: `${p.y}%`, ["--d" as string]: `${p.d}s` }} />
        ),
      )}
      <span className={styles.label}>
        <b>500</b> candidates <span>→</span> <b>5</b>
      </span>
    </div>
  );
}
