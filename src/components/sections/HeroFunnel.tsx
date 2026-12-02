import styles from "./HeroFunnel.module.css";

/**
 * Direct reach (motion pass v2, 2026-12-02): a field of people; lines go
 * straight from us to the right ones, one at a time, and they light up.
 * D2C shown, not said. Positions are seeded, so server and client match.
 */
const W = 560;
const H = 330;
const SRC = { x: 70, y: 250 }; // us
const PICK = [21, 38, 56, 73, 90, 104]; // the right people

function rand(i: number) {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const COLS = 14;
const ROWS = 8;
const DOTS = Array.from({ length: COLS * ROWS }, (_, i) => {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  return {
    x: 150 + (c / (COLS - 1)) * (W - 170) + (rand(i) - 0.5) * 18,
    y: 18 + (r / (ROWS - 1)) * (H - 40) + (rand(i + 50) - 0.5) * 16,
    d: rand(i + 9) * 0.8,
    k: PICK.indexOf(i),
  };
});
// Hexagon for us
const hex = Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 3) * i - Math.PI / 2;
  return `${SRC.x + Math.cos(a) * 20},${SRC.y + Math.sin(a) * 20}`;
}).join(" ");

export function HeroFunnel() {
  return (
    <svg className={styles.reach} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {DOTS.filter((p) => p.k < 0).map((p, i) => (
        <circle key={i} className={styles.dot} cx={p.x} cy={p.y} r={3.2} style={{ ["--d" as string]: `${p.d}s` }} />
      ))}
      {DOTS.filter((p) => p.k >= 0).map((p) => (
        <g key={p.k} style={{ ["--k" as string]: p.k }}>
          <line className={styles.beam} x1={SRC.x} y1={SRC.y} x2={p.x} y2={p.y} pathLength={1} />
          <circle className={styles.halo} cx={p.x} cy={p.y} r={6} />
          <circle className={styles.target} cx={p.x} cy={p.y} r={3.2} />
        </g>
      ))}
      <circle className={styles.pulse} cx={SRC.x} cy={SRC.y} r={22} />
      <polygon className={styles.hex} points={hex} />
    </svg>
  );
}
