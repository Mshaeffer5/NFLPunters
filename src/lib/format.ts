import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Round half up at 1e-7 tolerance, so 48.35 shows as 48.4 regardless of binary float error. */
export function roundTo(x: number, d: number) {
  const f = 10 ** d;
  return Math.round(x * f + 1e-7) / f;
}

export function fmt(x: number | null | undefined, d = 1) {
  if (x == null || Number.isNaN(x)) return "–";
  const v = roundTo(x, d);
  return v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}

/** Signed number with a real minus sign: +0.12 / −0.34. */
export function signed(x: number | null | undefined, d = 2) {
  if (x == null || Number.isNaN(x)) return "–";
  const v = roundTo(x, d);
  if (Object.is(v, -0) || v === 0) return (0).toFixed(d);
  const s = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  return v > 0 ? `+${s}` : `−${s}`;
}

export function pct(x: number | null | undefined, d = 0) {
  if (x == null || Number.isNaN(x)) return "–";
  return `${roundTo(x * 100, d).toFixed(d)}%`;
}

export function pval(p: number | null | undefined) {
  if (p == null || Number.isNaN(p)) return "–";
  if (p < 0.001) return "<0.1%";
  return `${(p * 100).toFixed(1)}%`;
}

/** "own 23" / "opp 40" / "50" from yards from own goal line. */
export function spot(yfog: number) {
  if (yfog === 50) return "50";
  return yfog < 50 ? `own ${yfog}` : `opp ${100 - yfog}`;
}

export const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/** Where the opponent's next snap was, in plain football terms. `own` = yards from the opponent's own goal line. */
export function oppSpot(own: number, kickingTeam: string, opp: string) {
  if (own === 50) return "at midfield";
  return own < 50 ? `at the ${opp} ${own}` : `at the ${kickingTeam} ${100 - own}`;
}

/** Correlation with a true minus sign. */
export const corr = (r: number) => (r < 0 ? "\u2212" : "") + Math.abs(r).toFixed(2);

/** Probability as a percent, capped so near-certainties read ">99%" rather than "100%". */
export const prob = (p: number) => (p > 0.995 ? ">99%" : p < 0.005 ? "<1%" : `${Math.round(p * 100)}%`);

/** "1 return touchdown", "2 return touchdowns", "no return touchdowns". */
export function plural(n: number, word: string, many = `${word}s`) {
  return `${n === 0 ? "no" : n} ${n === 1 ? word : many}`;
}
