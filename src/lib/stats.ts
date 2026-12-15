// In-site statistics. The distribution functions come from the course regression
// skill's TypeScript port (src/lib/course-skills/linalg.ts), unchanged.
import { tSfAbs, tCdf } from "./course-skills/linalg";

export function mean(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
export function variance(xs: number[]) {
  const m = mean(xs);
  return xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
}

/** Welch two-sample t-test on per-punt values (unequal variances). */
export function welch(a: number[], b: number[]) {
  const na = a.length, nb = b.length;
  const va = variance(a), vb = variance(b);
  const se = Math.sqrt(va / na + vb / nb);
  const diff = mean(a) - mean(b);
  const t = diff / se;
  const df = (va / na + vb / nb) ** 2 / ((va / na) ** 2 / (na - 1) + (vb / nb) ** 2 / (nb - 1));
  return { diff, se, t, df, pTwo: tSfAbs(t, df), pOne: 1 - tCdf(t, df), na, nb, ma: mean(a), mb: mean(b) };
}

export function pearson(x: number[], y: number[]) {
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

/** One-sample t-test of a mean against mu (two-sided). */
export function oneSample(xs: number[], mu = 0) {
  const n = xs.length, m = mean(xs), sd = Math.sqrt(variance(xs));
  const t = (m - mu) / (sd / Math.sqrt(n));
  return { n, mean: m, sd, t, df: n - 1, pTwo: tSfAbs(t, n - 1) };
}

/** Poisson probability of exactly k events when lambda are expected. */
function poissonPmf(k: number, lambda: number) {
  let lp = -lambda + k * Math.log(lambda);
  for (let i = 2; i <= k; i++) lp -= Math.log(i);
  return Math.exp(lp);
}

/**
 * Count test for rare events (blocks, return touchdowns): how surprising is k events in n tries when the
 * league rate is `rate`? One-sided in the direction of the observation: P(X ≥ k) if k is above the
 * expected count, otherwise P(X ≤ k).
 */
export function poissonTest(k: number, n: number, rate: number) {
  const lambda = n * rate;
  let below = 0;
  for (let i = 0; i < k; i++) below += poissonPmf(i, lambda);
  const atLeast = 1 - below;
  const atMost = below + poissonPmf(k, lambda);
  const high = k > lambda;
  return { k, n, lambda, high, p: Math.min(1, high ? atLeast : atMost) };
}
