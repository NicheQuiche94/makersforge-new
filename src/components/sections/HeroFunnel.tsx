import styles from "./HeroFunnel.module.css";

/**
 * Hero hex (motion pass v3, Andre 2026-12-02): like the video stinger. The
 * hexagon spins in drawing itself in the spectrum, the MF mark drops and
 * presses in, then it all turns white and floats. Shapes from the Logo mark.
 * (File name kept from the earlier hero animation it replaces.)
 */
const HEX = "193.25 157.74 193.25 55.23 98.38 3.98 3.5 55.23 3.5 157.74 98.38 209 193.25 157.74";
const MF = "140.93 90.75 140.93 103.83 157.95 103.83 174.97 116.91 140.93 116.91 140.93 129.99 123.91 116.91 123.91 90.75 72.84 90.75 106.89 116.91 89.86 129.99 140.93 129.99 140.93 143.06 55.82 143.06 89.86 116.91 72.84 103.83 55.82 103.83 21.78 77.67 174.97 77.67 174.97 103.83 157.95 90.75 140.93 90.75";

export function HeroFunnel() {
  return (
    <div className={styles.wrap} aria-hidden="true">
      <span className={styles.shock} />
      <div className={styles.spin}>
        <div className={styles.float}>
          <svg className={styles.svg} viewBox="-12 -12 221 237">
            <defs>
              <linearGradient id="hero-spectrum" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ff5d00" />
                <stop offset="20%" stopColor="#f5b300" />
                <stop offset="40%" stopColor="#22c55e" />
                <stop offset="60%" stopColor="#3b82f6" />
                <stop offset="80%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
            </defs>
            <polygon className={styles.hexColour} points={HEX} pathLength={1} />
            <polygon className={styles.hexWhite} points={HEX} />
            <g className={styles.mark}>
              <polygon className={styles.mfWhite} points={MF} />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
