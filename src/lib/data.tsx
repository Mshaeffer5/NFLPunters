import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/** One punt. Field names mirror public/data/punts.json (built by the Python pipeline). */
export interface Punt {
  idx: number;
  season: number;
  st: "R" | "P"; // regular season / playoffs
  week: number;
  gid: string;
  date: string;
  pid: string;
  team: string;
  opp: string;
  yfog: number; // launch spot: yards from the punting team's own goal line
  kd: number | null; // kick distance (0 on blocks)
  blk: number;
  tb: number;
  in20: number;
  rety: number;
  fc: number;
  flag: string; // end_flag after cleaning
  m: number; // 1 = counts toward punt EPA
  epa: number | null;
  leg: number | null; // distance & placement part of punt EPA
  retc: number | null; // return / coverage part
  blkc: number | null; // blocks & failed punts part
  ctx: number | null; // clock, score & penalty adjustments
  ep_end: number;
  raw: number; // standard play EPA (ep_end - ep), for comparison only
  opp_own: number | null; // opponent's next snap, yards from its own goal line
  epa_all: number; // punt EPA computed even for excluded rows (sensitivity only)
  epa_dome: number | null; // punt EPA against the quadratic + dome baseline (fairness check, not the official metric)
  fix: string;
  qtr: number;
  dome: number;
  retd: number;
}

export interface ModelBlock {
  names: string[];
  coef: number[];
  se: number[];
  p: number[];
  scalars: { label: string; value: number }[];
  text: string;
}

export interface Fix {
  row: number;
  game: string;
  punter: string;
  field: string;
  old: number | string;
  new: number | string;
  why: string;
}

export interface ModelData {
  seed: number;
  chosen: string;
  chosen_key: string;
  coef: number[];
  final: ModelBlock;
  final_all_models: Record<string, ModelBlock>;
  final_n: number;
  single: {
    seed: number;
    n_pool: number;
    n_train: number;
    n_test: number;
    names: string[];
    rmse: number[];
    pmatrix: (number | null)[][];
    matrix_text: string;
    chosen: string;
    lowest_rmse: string;
    train_blocks: Record<string, ModelBlock>;
  };
  repeated: {
    n_splits: number;
    seeds: string;
    rmse: Record<string, Record<string, number>>;
    rmse_diff_vs_quad: Record<string, Record<string, number>>;
    lowest_rmse_share: Record<string, number>;
    chosen_share: Record<string, number>;
    sig_share: Record<string, number>;
    p_quantiles: Record<string, Record<string, number>>;
    hist_p_cubic: number[];
    hist_p_dome: number[];
  };
  calibration: { bin: string; n: number; pred: number; actual: number; err2se: number }[];
  curve: { yfog: number; b: number; n: number; mean: number | null; quadratic: number; cubic: number; quad_dome: number }[];
  exclusions: Record<string, number>;
  metric_flags: string[];
  fixes: Fix[];
  V_coef: number[];
  sensitivity: Record<string, { pearson: number; spearman: number; max_abs: number; mean_abs: number; n: number }>;
}

export interface CareerRow {
  pid: string;
  name: string;
  n: number;
  xbar: number;
  tot: number;
  post: number;
  post_sd: number;
  w: number;
  p_above: number;
  seasons: number[];
  active26: boolean;
  team26: string | null;
  y26?: number;
  n26?: number;
  rank26?: number;
  of26?: number;
}

export interface SkillData {
  min_full: number;
  min_2026: number;
  sigma_d: number;
  var_obs: number;
  noise: number;
  sigma0: number;
  sigma0_cov: number;
  n_punter_seasons: number;
  mean_n: number;
  reliability_65: number;
  punts_half_signal: number;
  n_pairs: number;
  yty: Record<string, { r: number; p: number; n: number }>;
  scatter: { pid: string; name: string; s: number; x: number; y: number; gx: number; gy: number; nx: number; ny: number }[];
  career_all: CareerRow[];
  career_2125: CareerRow[];
  career_recent: CareerRow[];
  top3: CareerRow[];
  top_recent: CareerRow[];
  tests: { a: string; b: string; diff: number; t: number; p_two: number; p_one: number }[];
  oos: {
    rows: { pid: string; name: string; n26: number; y: number; n25: number; x25: number; ncar: number; xbar: number; post: number }[];
    labels: string[];
    rmse: number[];
    pmatrix: (number | null)[][];
    text: string;
    corr: Record<string, number>;
    n: number;
    top2125: CareerRow[];
  };
  value: {
    punts_per_season: number;
    sigma0: number;
    sigma_d: number;
    above_avg: { z: number; epa: number; pts: number };
    very_good: { z: number; epa: number; pts: number };
    great: { z: number; epa: number; pts: number };
    best_now: { name: string; epa: number; pts: number };
    obs_best_season: { name: string; season: number; epa: number; tot: number; n: number };
    obs_worst_season: { name: string; season: number; epa: number; tot: number; n: number };
    obs_sd_season_mean: number;
  };
}

export interface GreatPunt {
  i: number;
  season: number;
  st: string;
  week: number;
  gid: string;
  date: string;
  name: string;
  pid: string;
  team: string;
  opp: string;
  yfog: number;
  kd: number | null;
  opp_own: number | null;
  epa: number;
  flag: string;
  desc: string;
}

export interface PinningData {
  bands: { band: string; n: number; tb: number; in10: number; in20: number; epa: number; opp_own: number }[];
  plus: { punter_player_id: string; name: string; n: number; tb: number; in10: number; epa: number }[];
  by_yfog: { yfog: number; n: number; tb: number; in10: number; epa: number }[];
  corr_tb_in10: number;
  corr_in10_epa: number;
  corr_tb_epa: number;
}

export interface KickerData {
  n_fg: number;
  make_rate: number;
  epa_made: number;
  epa_miss: number;
  sigma_d: number;
  var_obs: number;
  noise: number;
  sigma0: number;
  att_per_team: number;
  yty_r: number;
  yty_n: number;
  n_seasons: number;
  above_avg: number;
  very_good: number;
  great: number;
  wins: { points_per_win: number; coef: number[]; se: number[]; r2: number; n: number; text: string };
}

export interface DemoData {
  hero: { yfog: number; n: number; opp_med: number | null; opp_mean: number | null; b: number; gross: number }[];
  togo: { rows: { togo: string; n: number; raw: number; punt: number; ep: number }[]; p_raw: number; p_punt: number; diff_raw: number; diff_punt: number; n: number };
  corr: { gross: number; net: number; n: number };
}

export type EspnRow = {
  season: number;
  name: string;
  team: string;
  espn_id: number;
  pid: string;
  gp: number;
  punts: number;
  yds: number;
  avg: number;
  net_avg: number;
  lng: number;
  in20: number;
  in10: number;
  tb: number;
  blk: number;
  ret: number;
  rety: number;
  fc: number;
};

export interface AppData {
  punts: Punt[];
  names: Record<string, string>;
  model: ModelData;
  skill: SkillData;
  espn: EspnRow[];
  great: { best: GreatPunt[]; worst: GreatPunt[] };
  pinning: PinningData;
  kickers: KickerData;
  demo: DemoData;
}

const base = import.meta.env.BASE_URL || "/";
async function getJSON<T>(name: string): Promise<T> {
  const res = await fetch(`${base}data/${name}`);
  if (!res.ok) throw new Error(`Could not load ${name} (HTTP ${res.status})`);
  return res.json() as Promise<T>;
}

function decode<T>(table: { cols: string[]; rows: unknown[][] }): T[] {
  const { cols, rows } = table;
  return rows.map((r, i) => {
    const o: Record<string, unknown> = { idx: i };
    cols.forEach((c, j) => (o[c] = r[j]));
    return o as T;
  });
}

/**
 * The expected-points model behind ep_end uses roof type as an input, so the same punt scores a little worse
 * indoors. Re-scoring each punt against the quadratic + dome baseline (fit on the same 2021–25 punts) removes that.
 * punt EPA = ep_end − b(yfog), so the dome-adjusted value is punt EPA + b(yfog) − b_dome(yfog, dome).
 */
function withDomeAdjustment(punts: Punt[], model: ModelData): Punt[] {
  const [q0, q1, q2] = model.coef;
  const d = model.final_all_models["Quadratic + dome"].coef;
  for (const p of punts) {
    if (!p.m || p.epa == null) {
      p.epa_dome = null;
      continue;
    }
    const y = p.yfog;
    const bq = q0 + q1 * y + q2 * y * y;
    const bd = d[0] + d[1] * y + d[2] * y * y + d[3] * p.dome;
    p.epa_dome = p.epa + bq - bd;
  }
  return punts;
}

async function loadAll(): Promise<AppData> {
  const [punts, players, model, skill, espn, great, pinning, kickers, demo] = await Promise.all([
    getJSON<{ cols: string[]; rows: unknown[][] }>("punts.json"),
    getJSON<{ names: Record<string, string> }>("players.json"),
    getJSON<ModelData>("model.json"),
    getJSON<SkillData>("skill.json"),
    getJSON<{ cols: string[]; rows: unknown[][] }>("espn.json"),
    getJSON<{ best: GreatPunt[]; worst: GreatPunt[] }>("great.json"),
    getJSON<PinningData>("pinning.json"),
    getJSON<KickerData>("kickers.json"),
    getJSON<DemoData>("demo.json"),
  ]);
  return {
    punts: withDomeAdjustment(decode<Punt>(punts), model),
    names: players.names,
    model,
    skill,
    espn: decode<EspnRow>(espn),
    great,
    pinning,
    kickers,
    demo,
  };
}

let descCache: Promise<string[]> | null = null;
/** Play-by-play text for every punt, indexed like punts.json. Loaded only when a page needs it. */
export function loadDescriptions(): Promise<string[]> {
  if (!descCache) descCache = getJSON<string[]>("desc.json");
  return descCache;
}

const Ctx = createContext<AppData | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadAll().then(setData).catch((e) => setError(String(e?.message ?? e)));
  }, []);
  if (error)
    return (
      <div className="mx-auto max-w-page px-5 py-16">
        <p className="text-lg font-semibold">The data didn't load.</p>
        <p className="mt-2 text-ink-2">{error}. Reload the page to try again.</p>
      </div>
    );
  if (!data)
    return (
      <div className="mx-auto max-w-page px-5 py-16 text-ink-2" role="status">
        Loading 12,361 punts…
      </div>
    );
  return <Ctx.Provider value={data}>{children}</Ctx.Provider>;
}

export function useData(): AppData {
  const d = useContext(Ctx);
  if (!d) throw new Error("useData outside DataProvider");
  return d;
}
