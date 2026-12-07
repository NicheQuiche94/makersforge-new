/**
 * Crystal event config that the browser can see too (dates, the drop table,
 * the colour of each reward). The server side is lib/crystals.
 */
export const EVENT = {
  id: "xmas26",
  /** Live Friday 11 Dec at 9am UK time (Andre: no weekend start or end), last day Wednesday 23 Dec. */
  start: "2026-12-11T09:00:00Z",
  end: "2026-12-24T00:00:00Z",
  /** A reward can be booked with until this day. */
  useBy: "2027-02-28",
  /** Each opened gift adds this to the gifter's reward. */
  powerUp: 500,
  powerUpCap: 1500,
  /** Gifting crystals each (Andre 2026-12-07: 3, at £500 a claim, so up to £1,500 extra). */
  giftsEach: 3,
};

/** Odds per 1,000 opens and the event caps (a capped prize falls to the next one down). */
export const DROPS: { gbp: number; per1000: number; cap?: number }[] = [
  { gbp: 1000, per1000: 350 },
  { gbp: 2000, per1000: 250 },
  { gbp: 3000, per1000: 150 },
  { gbp: 4000, per1000: 100 },
  { gbp: 5000, per1000: 70 },
  { gbp: 6000, per1000: 40 },
  { gbp: 7000, per1000: 20, cap: 8 },
  { gbp: 8000, per1000: 10, cap: 5 },
  { gbp: 9000, per1000: 6, cap: 3 },
  { gbp: 10000, per1000: 4, cap: 2 },
];

/** Reward colours, brightest for the rarest: ember, gold, green, blue, violet (the brand tones). */
export function rarity(gbp: number): { glow: string; deep: string } {
  if (gbp >= 9000) return { glow: "#c4a5ff", deep: "#8b5cf6" };
  if (gbp >= 7000) return { glow: "#7fb2ff", deep: "#3b82f6" };
  if (gbp >= 5000) return { glow: "#6ee79a", deep: "#22c55e" };
  if (gbp >= 3000) return { glow: "#ffd25c", deep: "#f5b300" };
  return { glow: "#ffad66", deep: "#ff5d00" };
}

export const gbpText = (n: number) => `£${n.toLocaleString("en-GB")}`;

/**
 * The crystal and the reel move as one (Andre 2026-12-07): both reach top
 * speed together on the first tap, on this curve, then slow together.
 */
export const SPIN_UP_S = 1.2;
export const spinUp = (seconds: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, seconds / SPIN_UP_S)), 2);
/** How the reel (and the crystal with it) slows to a stop: ease-out quartic over the landing. */
export const slowDown = (p: number) => 1 - Math.pow(1 - p, 4);
