import { useMemo } from "react";
import { useData } from "./data";
import { aggregatePunterSeasons, summarize, type PunterSeason, type SeasonType } from "./aggregate";
import type { Punt } from "./data";

const cache = new WeakMap<object, Record<string, PunterSeason[]>>();

/** Punter-season rows for regular season ("R") or playoffs ("P"), computed once per session. */
export function usePunterSeasons(st: SeasonType = "R"): PunterSeason[] {
  const { punts, names } = useData();
  return useMemo(() => {
    let c = cache.get(punts);
    if (!c) cache.set(punts, (c = {}));
    if (!c[st]) c[st] = aggregatePunterSeasons(punts, names, st);
    return c[st];
  }, [punts, names, st]);
}

/** One row per punter over every regular-season punt, 2021 through week 12 of 2026 (season = 0). */
export function usePunterCareers(): PunterSeason[] {
  const { punts, names } = useData();
  return useMemo(() => {
    const g = new Map<string, Punt[]>();
    for (const p of punts) {
      if (p.st !== "R") continue;
      let a = g.get(p.pid);
      if (!a) g.set(p.pid, (a = []));
      a.push(p);
    }
    return [...g.entries()].map(([pid, a]) => ({ ...summarize(`career|${pid}`, a, names), season: 0 }));
  }, [punts, names]);
}

export interface PunterGame extends PunterSeason {
  gid: string;
  st: "R" | "P";
  week: number;
  date: string;
  opp: string;
  idxs: number[];
}

/** One row per punter per game (regular season and playoffs), for the great-games table. */
export function usePunterGames(): PunterGame[] {
  const { punts, names } = useData();
  return useMemo(() => {
    const g = new Map<string, Punt[]>();
    for (const p of punts) {
      const k = `${p.gid}|${p.pid}`;
      let a = g.get(k);
      if (!a) g.set(k, (a = []));
      a.push(p);
    }
    const out: PunterGame[] = [];
    for (const [k, a] of g) {
      const s = summarize(k, a, names);
      out.push({ ...s, gid: a[0].gid, st: a[0].st, week: a[0].week, date: a[0].date, opp: a[0].opp, idxs: a.map((p) => p.idx) });
    }
    return out;
  }, [punts, names]);
}

export function teamLabel(teams: string[]) {
  return teams.join(" / ");
}
