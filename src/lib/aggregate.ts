import type { Punt } from "./data";

/**
 * THE punter-season aggregation. The leaderboard, the punter pages and the ESPN
 * data check all call this one function, so the numbers they show cannot drift apart.
 *
 * NFL conventions (match ESPN):
 *   punts      = attempts - blocked
 *   gross avg  = kick yards on unblocked punts / (attempts - blocked)
 *   net avg    = (kick yards - return yards - 20 x touchbacks) / attempts   (blocks stay in the denominator)
 *   punt EPA   = average of (ep_end - b(yfog)) over punts that count toward the metric
 */
export interface PunterSeason {
  key: string;
  season: number;
  pid: string;
  name: string;
  teams: string[];
  att: number;
  blk: number;
  punts: number;
  yds: number;
  gross: number;
  rety: number;
  tb: number;
  in20: number;
  net: number;
  lng: number;
  nMetric: number;
  epa: number; // per punt
  epaTot: number; // points vs. an average punter on the same punts
  leg: number;
  ret: number;
  blkc: number;
  ctx: number;
  retTD: number; // touchdowns on returns of punts that were not blocked
  blkTD: number; // blocked punts returned for a touchdown
  kept: number; // muffs recovered by the kicking team (excluded from punt EPA)
  in10: number; // opponent's next snap inside its own 10
  in20Rate: number;
  tbRate: number;
  epaAll: number; // sensitivity: per-punt value if muff recoveries were counted
  epaDome: number; // per punt, against the quadratic + dome baseline
  indoor: number; // share of metric punts played indoors (dome or closed roof)
  seasons: number[];
}

export type SeasonType = "R" | "P";

export function aggregatePunterSeasons(punts: Punt[], names: Record<string, string>, seasonType: SeasonType = "R"): PunterSeason[] {
  const groups = new Map<string, Punt[]>();
  for (const p of punts) {
    if (p.st !== seasonType) continue;
    const k = `${p.season}|${p.pid}`;
    let g = groups.get(k);
    if (!g) groups.set(k, (g = []));
    g.push(p);
  }
  const out: PunterSeason[] = [];
  for (const [key, g] of groups) {
    out.push(summarize(key, g, names));
  }
  return out;
}

/** Same arithmetic for any set of punts (a season, a career, a game). */
export function summarize(key: string, g: Punt[], names: Record<string, string>): PunterSeason {
  const teams: string[] = [];
  let att = 0, blk = 0, yds = 0, rety = 0, tb = 0, in20 = 0, lng = 0;
  let nM = 0, sEpa = 0, sLeg = 0, sRet = 0, sBlk = 0, sCtx = 0, retTD = 0, blkTD = 0, kept = 0, in10 = 0, sAll = 0, sDome = 0, nIn = 0;
  const seasons: number[] = [];
  for (const p of g) {
    if (!teams.includes(p.team)) teams.push(p.team);
    if (!seasons.includes(p.season)) seasons.push(p.season);
    att++;
    if (p.blk) blk++;
    else {
      yds += p.kd ?? 0;
      rety += p.rety;
      tb += p.tb;
      if ((p.kd ?? 0) > lng) lng = p.kd ?? 0;
    }
    in20 += p.in20;
    if (p.retd && p.blk) blkTD++;
    else if (p.retd) retTD++;
    if (p.flag === "retained" || p.flag === "pos_td" || p.flag === "safety_for") kept++;
    if (p.opp_own != null && p.opp_own <= 9 && p.flag === "change_of_poss") in10++;
    sAll += p.epa_all;
    if (p.m && p.epa != null) {
      nM++;
      sEpa += p.epa;
      sLeg += p.leg ?? 0;
      sRet += p.retc ?? 0;
      sBlk += p.blkc ?? 0;
      sCtx += p.ctx ?? 0;
      sDome += p.epa_dome ?? p.epa;
      nIn += p.dome;
    }
  }
  const punts = att - blk;
  const first = g[0];
  return {
    key,
    season: first.season,
    pid: first.pid,
    name: names[first.pid] ?? first.pid,
    teams,
    att,
    blk,
    punts,
    yds,
    gross: punts > 0 ? yds / punts : NaN,
    rety,
    tb,
    in20,
    net: att > 0 ? (yds - rety - 20 * tb) / att : NaN,
    lng,
    nMetric: nM,
    epa: nM ? sEpa / nM : NaN,
    epaTot: sEpa,
    leg: nM ? sLeg / nM : NaN,
    ret: nM ? sRet / nM : NaN,
    blkc: nM ? sBlk / nM : NaN,
    ctx: nM ? sCtx / nM : NaN,
    retTD,
    blkTD,
    kept,
    in10,
    in20Rate: att ? in20 / att : NaN,
    tbRate: att ? tb / att : NaN,
    epaAll: att ? sAll / att : NaN,
    epaDome: nM ? sDome / nM : NaN,
    indoor: nM ? nIn / nM : NaN,
    seasons,
  };
}

/** Minimum punts to be ranked: 30 in a full season, 20 in partial 2026, 100 for a career (season 0). */
export const MIN_PUNTS = (season: number) => (season === 0 ? 100 : season === 2026 ? 20 : 30);
export const CAREER = 0;
export const SEASONS = [2021, 2022, 2023, 2024, 2025, 2026];
export const PARTIAL_SEASON = 2026;
export const seasonLabel = (s: number) => (s === PARTIAL_SEASON ? "2026 (weeks 1–12, partial)" : String(s));

/** League-wide rates for one season (all punters), used for the "league average" row. */
export function leagueRow(rows: PunterSeason[], qualified: PunterSeason[]) {
  const sum = (f: (r: PunterSeason) => number, rs = rows) => rs.reduce((a, r) => a + f(r), 0);
  const att = sum((r) => r.att), blk = sum((r) => r.blk), yds = sum((r) => r.yds), rety = sum((r) => r.rety), tb = sum((r) => r.tb);
  const nM = sum((r) => r.nMetric);
  const q = qualified.length || 1;
  return {
    punts: sum((r) => r.punts, qualified) / q,
    gross: yds / (att - blk),
    net: (yds - rety - 20 * tb) / att,
    in20: sum((r) => r.in20, qualified) / q,
    tb: sum((r) => r.tb, qualified) / q,
    blk: sum((r) => r.blk, qualified) / q,
    epa: sum((r) => r.epaTot) / nM,
    leg: sum((r) => r.leg * r.nMetric) / nM,
    ret: sum((r) => r.ret * r.nMetric) / nM,
    blkc: sum((r) => r.blkc * r.nMetric) / nM,
    epaDome: sum((r) => (r.nMetric ? r.epaDome * r.nMetric : 0)) / nM,
    indoor: sum((r) => (r.nMetric ? r.indoor * r.nMetric : 0)) / nM,
  };
}
