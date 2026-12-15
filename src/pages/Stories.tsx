import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useData, loadDescriptions, type Punt } from "@/lib/data";
import { usePunterGames, usePunterSeasons, teamLabel, type PunterGame } from "@/lib/hooks";
import { PageHead, SubTabs, H2, H3, Figure, Note, Segmented, Tip } from "@/components/ui";
import { SortableTable, EpaCell, type Column } from "@/components/SortableTable";
import { HiScatter } from "@/components/charts/HiScatter";
import { C, DivergingBars, Legend, TipBox, axisLine, tick, xLabel, yLabel } from "@/components/charts/kit";
import { Field, FieldKey } from "@/components/Field";
import { corr, fmt, ordinal, oppSpot, pct, plural, pval, signed, spot } from "@/lib/format";
import { oneSample, poissonTest } from "@/lib/stats";
import { findPid } from "./Home";
import { bayesNormal } from "@/lib/course-skills/bayes";
import { SEASONS, PARTIAL_SEASON, MIN_PUNTS, type PunterSeason } from "@/lib/aggregate";
import { TERMS } from "@/lib/terms";

export default function Stories() {
  return (
    <div>
      <PageHead title="Stories">
        Four ways into the numbers: a big leg in a costly season, a record-setting season that was good rather than great, the best punts and
        games, and the art of pinning.
      </PageHead>
      <SubTabs
        tabs={[
          { id: "stonehouse", label: "The Stonehouse season", content: <Stonehouse /> },
          { id: "whelan", label: "Whelan's record year", content: <Whelan /> },
          { id: "great", label: "Great punts and games", content: <Great /> },
          { id: "pinning", label: "Pinning deep", content: <Pinning /> },
        ]}
      />
    </div>
  );
}

function useDescs() {
  const [d, setD] = useState<string[] | null>(null);
  useEffect(() => {
    loadDescriptions().then(setD);
  }, []);
  return d;
}

/* ------------------------------------------------------------------ Stonehouse */
function Stonehouse() {
  const { names, punts } = useData();
  const rows = usePunterSeasons("R");
  const [season, setSeason] = useState(2024);
  const pid = findPid(names, "Ryan Stonehouse");
  const q24 = rows.filter((r) => r.season === 2024 && r.punts >= 30);
  const me = q24.find((r) => r.pid === pid)!;
  const rank = (f: (r: (typeof q24)[0]) => number) => [...q24].sort((a, b) => f(b) - f(a)).findIndex((r) => r.pid === pid) + 1;
  const lgRetPerPunt = q24.reduce((a, r) => a + r.rety, 0) / q24.reduce((a, r) => a + r.punts, 0);
  const mine = punts.filter((p) => p.pid === pid && p.season === 2024 && p.st === "R" && p.m);
  const test = oneSample(mine.map((p) => p.epa!));
  const parts = useComponentTests(mine, me.att, me.blk);
  const descs = useDescs();
  const worst = [...mine].sort((a, b) => a.epa! - b.epa!).slice(0, 8);
  const qs = rows.filter((r) => r.season === season && r.punts >= MIN_PUNTS(season));
  const n = me.nMetric;

  return (
    <div>
      <H2>Ryan Stonehouse, 2024: the strongest leg, the costliest season</H2>
      <div className="prose-p text-[16.5px]">
        <p>
          Stonehouse kicked the ball farther than almost anyone in 2024. His gross average of {fmt(me.gross, 1)} yards ranked {ordinal(rank((r) => r.gross))}{" "}
          of {q24.length} punters with at least 30 punts. By every measure of what those punts did for Tennessee, it was the league's worst
          season. The Titans let him go that spring.
        </p>
      </div>
      <div className="mt-6 flex flex-wrap gap-x-10 gap-y-5">
        <Figure label="Gross average" value={fmt(me.gross, 1)} note={`${ordinal(rank((r) => r.gross))} of ${q24.length}`} />
        <Figure label="Net average" value={fmt(me.net, 1)} note={`${ordinal(rank((r) => r.net))} of ${q24.length}`} />
        <Figure label={<Tip label={TERMS.epa}>Punt EPA per punt</Tip>} value={signed(me.epa, 3)} note={`${ordinal(rank((r) => r.epa))} of ${q24.length}`} />
        <Figure label="Points vs average punter" value={signed(me.epaTot, 1)} note={`over ${n} punts`} />
      </div>

      <H3 className="mt-10">Where the points went</H3>
      <p className="mb-4 max-w-[72ch] text-ink-2">
        Each punt's value splits into what happened before the catch, what happened after it, and blocks. All three are measured against the
        average punt from the same spot, so they add up to his season total.
      </p>
      <div className="panel max-w-[760px] p-5">
        <div className="mb-3 text-[13px] text-ink-2">Points over the 2024 season, compared with an average punter from the same spots</div>
        <DivergingBars
          unit=""
          rows={[
            { label: "Distance & placement", value: me.leg * n, note: "The leg: where the ball was caught, downed or went out" },
            { label: "Returns & coverage", value: me.ret * n, note: `${me.rety} return yards, ${plural(me.retTD, "return touchdown")}` },
            { label: "Blocked punts", value: me.blkc * n, note: `${me.blk} blocks${me.blkTD ? `, ${me.blkTD === 1 ? "one" : me.blkTD} returned for a touchdown` : ""}` },
            { label: "Other", value: me.ctx * n, note: "Clock and score adjustments" },
            { label: "Season total", value: me.epaTot, strong: true },
          ]}
        />
      </div>
      <div className="prose-p mt-6 text-[16px]">
        <p>
          The gap between his gross average and his value is almost entirely <strong>returns and blocks</strong>. Opponents returned his punts for{" "}
          {fmt(me.rety / me.punts, 1)} yards per punt against a league average of {fmt(lgRetPerPunt, 1)}
          {me.retTD ? `, and ${me.retTD === 1 ? "one" : me.retTD} went back for a touchdown` : ""}. Gross average ignores returns entirely; net
          average counts the yards but not a touchdown's full cost, and it drops the {me.blk} blocks into the average as zero-yard punts rather
          than as the field position{me.blkTD ? " (and, once, the touchdown)" : ""} they gave away.
        </p>
      </div>

      <H3 className="mt-10">Which parts are more than luck?</H3>
      <p className="mb-4 max-w-[72ch] text-ink-2">
        Each part can be tested on its own. The question for each row: if he were really an average punter, how often would {test.n} punts
        produce a gap this large?
      </p>
      <ComponentTests punts={mine} att={me.att} blk={me.blk} who="Stonehouse" />
      <div className="prose-p mt-5 text-[16px]">
        <p>
          <TestSentence parts={parts} />{" "}
          {test.pTwo < 0.05
            ? "The season total is significant on its own too."
            : `The season total on its own is not (p = ${pval(test.pTwo)}): the parts pull in opposite directions, and a few rare, expensive plays make one season of punts very noisy.`}
        </p>
        <p>
          What the season does show is where the cost came from, and it wasn't the leg. Returns depend on the coverage unit and blocks on the
          protection, so read this as a verdict on Tennessee's punting unit, with distance and placement the part most clearly his own.
        </p>
      </div>

      <H3 className="mt-10">Gross average versus value, every punter</H3>
      <div className="mb-3">
        <Segmented
          label="Season"
          value={season}
          onChange={setSeason}
          options={SEASONS.map((s) => ({ value: s, label: s === PARTIAL_SEASON ? "2026 (partial)" : String(s) }))}
        />
      </div>
      <div className="panel p-4">
        <HiScatter
          data={qs.map((r) => ({
            id: r.key,
            x: r.gross,
            y: r.epa,
            label: `${r.name} (${teamLabel(r.teams)})`,
            focus: r.pid === pid,
            extra: [{ k: "Net average", v: fmt(r.net, 1) }, { k: "Punts", v: String(r.punts) }],
          }))}
          xTitle="Gross average (yards)"
          yTitle="Punt EPA per punt"
          xFmt={(v) => v.toFixed(0)}
          yFmt={(v) => signed(v, 2)}
          zeroY
          focusLabel="Ryan Stonehouse"
          note={`Punters with at least ${MIN_PUNTS(season)} punts in ${season}${season === PARTIAL_SEASON ? " (partial season)" : ""}. Higher is better on both axes; the cloud slopes up but loosely.`}
        />
      </div>

      <H3 className="mt-10">His eight costliest punts of 2024</H3>
      <PuntList punts={worst} descs={descs} />
    </div>
  );
}

function PuntList({ punts, descs, showPunter = false }: { punts: Punt[]; descs: string[] | null; showPunter?: boolean }) {
  const { names } = useData();
  return (
    <div className="panel divide-y divide-rule">
      {punts.map((p) => (
        <div key={p.idx} className="grid gap-2 px-4 py-3 sm:grid-cols-[150px_1fr_90px]">
          <div className="text-[14px] text-ink-2">
            {p.st === "P" ? (p.week === 22 ? "Super Bowl" : "Playoffs") : `Week ${p.week}`}, {p.season} season
            <div>
              {p.team} vs {p.opp}
            </div>
            {showPunter && <div className="text-ink">{names[p.pid]}</div>}
          </div>
          <div className="text-[14.5px]">
            <div>
              From the {spot(p.yfog)}
              {p.blk ? ", blocked" : p.kd != null ? `, ${p.kd} yards` : ""}
              {p.opp_own != null ? `. Opponent's next snap ${oppSpot(p.opp_own, p.team, p.opp)}.` : p.retd ? ". Returned for a touchdown." : "."}
            </div>
            <div className="mt-0.5 text-[13.5px] text-ink-2">{descs ? descs[p.idx] : "Loading play text…"}</div>
          </div>
          <div className="text-right">
            <EpaCell v={p.epa ?? p.epa_all} d={2} scale={1} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Component significance tests */
interface PartTest {
  key: string;
  label: string;
  perPunt: number;
  total: number;
  t: number | null;
  p: number;
  method: string;
  extra?: string;
}

/** League block rate per punt attempt, regular season 2021–25 (all attempts, the same rows the counts come from). */
function useBlockRate() {
  const { punts } = useData();
  return useMemo(() => {
    let att = 0, blk = 0;
    for (const p of punts) {
      if (p.st !== "R" || p.season > 2025) continue;
      att++;
      blk += p.blk;
    }
    return blk / att;
  }, [punts]);
}

/**
 * Tests each part of a punter's season against an average punter (zero). Distance & placement, returns and
 * "other" use a one-sample t-test on the per-punt values. Blocks are rare all-or-nothing events, so a t-test
 * on them is meaningless; they get a Poisson count test against the league block rate instead.
 */
function useComponentTests(mine: Punt[], att: number, blk: number): PartTest[] {
  const rate = useBlockRate();
  return useMemo(() => {
    const t = (key: string, label: string, f: (p: Punt) => number): PartTest => {
      const xs = mine.map(f);
      const r = oneSample(xs);
      return { key, label, perPunt: r.mean, total: r.mean * r.n, t: r.t, p: r.pTwo, method: "t-test" };
    };
    const blocks = poissonTest(blk, att, rate);
    const blkVals = mine.map((p) => p.blkc ?? 0);
    return [
      t("total", "Punt EPA, all parts", (p) => p.epa!),
      t("leg", "Distance & placement", (p) => p.leg ?? 0),
      t("ret", "Returns & coverage", (p) => p.retc ?? 0),
      {
        key: "blk",
        label: "Blocked punts",
        perPunt: blkVals.reduce((a, b) => a + b, 0) / blkVals.length,
        total: blkVals.reduce((a, b) => a + b, 0),
        t: null,
        p: blocks.p,
        method: "Count test",
        extra: `${blk} block${blk === 1 ? "" : "s"} in ${att} attempts; ${fmt(blocks.lambda, 2)} expected at the league rate of ${pct(rate, 2)}`,
      },
      t("ctx", "Other (clock and score)", (p) => p.ctx ?? 0),
    ];
  }, [mine, att, blk, rate]);
}

const verdict = (p: number) => (p < 0.05 ? "Significant at 5%" : p < 0.1 ? "Borderline (5–10%)" : "Not significant");

function ComponentTests({ punts, att, blk, who }: { punts: Punt[]; att: number; blk: number; who: string }) {
  const rows = useComponentTests(punts, att, blk);
  return (
    <>
      <SortableTable
        rows={rows}
        rowKey={(r) => r.key}
        maxHeight="none"
        caption={`Significance tests for each part of ${who}'s punt EPA`}
        columns={[
          { key: "label", label: "Part", value: (r) => rows.indexOf(r), defaultDir: "asc", render: (r) => <span className={r.key === "total" ? "font-semibold" : undefined}>{r.label}</span> },
          { key: "perPunt", label: "Per punt", align: "right", value: (r) => r.perPunt, render: (r) => signed(r.perPunt, 3) },
          { key: "total", label: "Season points", align: "right", value: (r) => r.total, render: (r) => signed(r.total, 1) },
          { key: "t", label: "t", align: "right", tip: "t-statistic: the per-punt average divided by its standard error. Beyond about ±2 is significant at 5%.", value: (r) => r.t, render: (r) => (r.t == null ? "–" : signed(r.t, 2)) },
          {
            key: "p",
            label: "p-value",
            align: "right",
            tip: "Chance of a gap at least this large if he were an average punter. t-tests are two-sided; the block count test is one-sided in the direction observed.",
            value: (r) => r.p,
            defaultDir: "asc",
            render: (r) => pval(r.p),
          },
          { key: "verdict", label: "Reading", value: (r) => r.p, defaultDir: "asc", render: (r) => <span className="whitespace-nowrap">{verdict(r.p)}</span> },
          { key: "method", label: "Test", value: (r) => r.method, render: (r) => <span className="whitespace-nowrap text-ink-2">{r.method}</span> },
        ]}
      />
      <p className="mt-2 max-w-[80ch] text-[13px] text-ink-2">
        Each row compares his per-punt value with zero, the average punt from the same spots. {rows.find((r) => r.key === "blk")?.extra}. Blocks are
        tested by count because a t-test needs values that vary from punt to punt, and a season usually has zero, one or two blocks.
      </p>
    </>
  );
}

/** One or two sentences reading the distance, returns and blocks rows, worded from the live p-values. */
function TestSentence({ parts }: { parts: PartTest[] }) {
  const get = (k: string) => parts.find((r) => r.key === k)!;
  const leg = get("leg"), ret = get("ret"), blk = get("blk");
  const legS =
    leg.p < 0.05
      ? `His distance and placement were significantly ${leg.perPunt > 0 ? "better" : "worse"} than average (p = ${pval(leg.p)}): that part is very likely real.`
      : leg.p < 0.1
        ? `His distance and placement were ${leg.perPunt > 0 ? "better" : "worse"} than average, a borderline result (p = ${pval(leg.p)}).`
        : `His distance and placement were not clearly different from average (p = ${pval(leg.p)}).`;
  const retS =
    ret.p < 0.05
      ? `Returns cost significantly ${ret.perPunt < 0 ? "more" : "less"} than average (p = ${pval(ret.p)})`
      : ret.p < 0.1
        ? `The ${ret.perPunt < 0 ? "extra cost" : "saving"} on returns is borderline (p = ${pval(ret.p)})`
        : `Returns were not clearly different from average (p = ${pval(ret.p)})`;
  const m = /^(\d+) blocks? in (\d+)/.exec(blk.extra ?? "");
  const k = m ? Number(m[1]) : 0;
  const blkS =
    k === 0
      ? "he had no blocks, which is no evidence either way when an average punter expects fewer than one a season"
      : `${k} or more blocks in ${m![2]} attempts would happen ${pct(blk.p, 1)} of the time to a punter with the league's block rate${
          blk.p < 0.05 ? ", so the blocks are unlikely to be luck" : blk.p < 0.1 ? ", borderline as well" : ", well within luck"
        }`;
  return (
    <>
      {legS} {retS}, and {blkS}.
    </>
  );
}

/* ------------------------------------------------------------------ Whelan */
function Whelan() {
  const { names, punts, skill: sk } = useData();
  const rows = usePunterSeasons("R");
  const descs = useDescs();
  const pid = findPid(names, "Daniel Whelan");
  const S = 2025;
  const q = rows.filter((r) => r.season === S && r.punts >= MIN_PUNTS(S));
  const me = q.find((r) => r.pid === pid);
  const mine = useMemo(() => punts.filter((p) => p.pid === pid && p.season === S && p.st === "R" && p.m), [punts, pid]);
  const parts = useComponentTests(mine, me?.att ?? 0, me?.blk ?? 0);
  if (!me) return <p>Daniel Whelan's 2025 season is not in the data.</p>;
  const n = me.nMetric;
  const rank = (f: (r: PunterSeason) => number) => [...q].sort((a, b) => f(b) - f(a)).findIndex((r) => r.pid === pid) + 1;
  const pool = (f: (r: PunterSeason) => number, g: (r: PunterSeason) => number) => q.reduce((a, r) => a + f(r), 0) / q.reduce((a, r) => a + g(r), 0);
  const lgTB = pool((r) => r.tb, (r) => r.punts);
  const lgIn20 = pool((r) => r.in20, (r) => r.att);
  const lgRet = pool((r) => r.rety, (r) => r.punts);
  const above = [...q].sort((a, b) => b.epa - a.epa).slice(0, rank((r) => r.epa) - 1);
  const aboveLonger = above.filter((r) => r.gross > me.gross).length;
  const aboveGross = above.reduce((a, r) => a + r.gross, 0) / (above.length || 1);
  const more = q.filter((r) => r.att > me.att).length;
  const legRank = rank((r) => r.leg);
  const total = parts.find((r) => r.key === "total")!;
  const half95 = (1.96 * sk.sigma_d) / Math.sqrt(n);
  const shrunk = bayesNormal(0, sk.sigma0, n, me.epa, sk.sigma_d);
  const best = [...mine].sort((a, b) => b.epa! - a.epa!).slice(0, 5);
  const worst = [...mine].sort((a, b) => a.epa! - b.epa!).slice(0, 5);
  const legPts = me.leg * n, retPts = me.ret * n;

  return (
    <div>
      <H2>Daniel Whelan, 2025: record averages, good rather than elite</H2>
      <div className="prose-p text-[16.5px]">
        <p>
          The assignment's opening paragraph notes that Green Bay's Daniel Whelan broke the franchise records for gross and net average in the same season
          in 2025. Our data start in 2021, so the Packers' history is outside them, but his season stands out against the league too: a gross
          average of {fmt(me.gross, 1)} yards, {ordinal(rank((r) => r.gross))} of {q.length} punters with at least 30 punts, and a net average
          of {fmt(me.net, 1)}, {ordinal(rank((r) => r.net))}. By punt EPA he ranked {ordinal(rank((r) => r.epa))}. That is a good season, worth{" "}
          {signed(me.epaTot, 1)} points to Green Bay, but not one of the best.
        </p>
      </div>
      <div className="mt-6 flex flex-wrap gap-x-10 gap-y-5">
        <Figure label="Gross average" value={fmt(me.gross, 1)} note={`${ordinal(rank((r) => r.gross))} of ${q.length}`} />
        <Figure label="Net average" value={fmt(me.net, 1)} note={`${ordinal(rank((r) => r.net))} of ${q.length}`} />
        <Figure label={<Tip label={TERMS.epa}>Punt EPA per punt</Tip>} value={signed(me.epa, 3)} note={`${ordinal(rank((r) => r.epa))} of ${q.length}`} />
        <Figure label="Points vs average punter" value={signed(me.epaTot, 1)} note={`over ${n} punts, ${ordinal(rank((r) => r.epaTot))} of ${q.length}`} />
      </div>

      <H3 className="mt-10">Where the points went</H3>
      <div className="panel max-w-[760px] p-5">
        <div className="mb-3 text-[13px] text-ink-2">Points over the 2025 season, compared with an average punter from the same spots</div>
        <DivergingBars
          rows={[
            { label: "Distance & placement", value: legPts, note: `${ordinal(rank((r) => r.leg))} of ${q.length} per punt` },
            { label: "Returns & coverage", value: retPts, note: `${me.rety} return yards, ${plural(me.retTD, "return touchdown")}` },
            { label: "Blocked punts", value: me.blkc * n, note: me.blk ? `${me.blk} blocks` : "No blocks: a small credit against the average risk" },
            { label: "Other", value: me.ctx * n, note: "Clock and score adjustments" },
            { label: "Season total", value: me.epaTot, strong: true },
          ]}
        />
      </div>
      <div className="prose-p mt-6 text-[16px]">
        <p>
          {legRank === 1 ? "The leg was the best in football" : "The leg was among the league's best"}: distance and placement were worth{" "}
          {signed(legPts, 1)} points, {ordinal(legRank)} of {q.length} per punt. That figure is already net of the cost of kicking long.{" "}
          Of his {me.punts} punts, {me.tb} went for touchbacks ({pct(me.tb / me.punts, 0)}, against a league rate of {pct(lgTB, 0)}; the{" "}
          {ordinal(rank((r) => r.tb / r.punts))}-highest rate among qualified punters), and his in-20 rate of {pct(me.in20 / me.att, 0)} was{" "}
          {me.in20 / me.att < lgIn20 ? "below" : "above"} the league's {pct(lgIn20, 0)}. Gross average credits every yard of a touchback; punt
          EPA sees the ball come out to the 20.
        </p>
        <p>
          What held the season back was what happened after the catch. Opponents returned his punts for {fmt(me.rety / me.punts, 1)} yards each
          against a league average of {fmt(lgRet, 1)}, and returns {retPts < 0 ? `took back ${fmt(-retPts, 1)} points, ${pct(-retPts / legPts, 0)} of what the leg earned` : `added ${fmt(retPts, 1)} points`}; per punt his returns and coverage ranked {ordinal(rank((r) => r.ret))} of {q.length}. Volume matters too: Green Bay's
          offense gave him only {me.att} punts, fewer than {more} of the other {q.length - 1} qualified punters, so his season
          total stays modest even at a good rate.
        </p>
        <p>
          The {above.length} punters ahead of him on punt EPA averaged {fmt(aboveGross, 1)} gross yards, and{" "}
          {aboveLonger === 0 ? "none of them" : `only ${aboveLonger} of them`} out-kicked him. Records for gross and net average are records for
          distance. Value also depends on returns, touchbacks and where the ball ends up.
        </p>
      </div>

      <H3 className="mt-10">Is the difference real?</H3>
      <ComponentTests punts={mine} att={me.att} blk={me.blk} who="Whelan" />
      <div className="prose-p mt-5 text-[16px]">
        <p>
          <TestSentence parts={parts} />{" "}
          {total.p < 0.05
            ? `His season total is significant as well (p = ${pval(total.p)}).`
            : `His season total is not significantly different from average (p = ${pval(total.p)}). On ${n} punts the 95% range for luck alone is ±${fmt(half95, 2)} a punt, wider than his ${signed(me.epa, 2)} edge.`}{" "}
          The <Tip label={TERMS.skill}>skill estimate</Tip>, which pulls his season toward the league average by how much of it is likely luck,
          is {signed(shrunk.mean, 3)} a punt: above average, with the leg the most dependable part.
        </p>
      </div>

      <H3 className="mt-10">Gross average versus value, 2025</H3>
      <div className="panel p-4">
        <HiScatter
          data={q.map((r) => ({
            id: r.key,
            x: r.gross,
            y: r.epa,
            label: `${r.name} (${teamLabel(r.teams)})`,
            focus: r.pid === pid,
            extra: [{ k: "Net average", v: fmt(r.net, 1) }, { k: "Punts", v: String(r.punts) }],
          }))}
          xTitle="Gross average (yards)"
          yTitle="Punt EPA per punt"
          xFmt={(v) => v.toFixed(0)}
          yFmt={(v) => signed(v, 2)}
          zeroY
          focusLabel="Daniel Whelan"
          note={`Punters with at least 30 punts in 2025. Whelan is the farthest point to the right; ${above.length} punters sit above him.`}
        />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <div>
          <H3>His five most valuable punts of 2025</H3>
          <PuntList punts={best} descs={descs} />
        </div>
        <div>
          <H3>His five costliest</H3>
          <PuntList punts={worst} descs={descs} />
        </div>
      </div>
      <p className="mt-4 text-[14.5px]">
        <Link className="link" to={`/leaderboard?season=2025&sort=gross&dir=desc&hl=${pid}`}>
          2025 sorted by gross average
        </Link>
        <span className="mx-3 text-ink-3">|</span>
        <Link className="link" to={`/leaderboard?season=2025&sort=epa&dir=desc&hl=${pid}`}>
          2025 sorted by punt EPA
        </Link>
        <span className="mx-3 text-ink-3">|</span>
        <Link className="link" to={`/punters/${pid}`}>
          His full record
        </Link>
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ Great punts & games */
function Great() {
  const { great, names, punts } = useData();
  const games = usePunterGames();
  const descs = useDescs();
  const [sp, setSp] = useSearchParams();
  const dicksonPid = findPid(names, "Michael Dickson");
  const sel = sp.get("game") ?? `2025_22_SEA_NE|${dicksonPid}`;
  const [filter, setFilter] = useState("");
  const [scope, setScope] = useState<"all" | "P">("all");
  const ranked = useMemo(() => {
    const g = [...games].sort((a, b) => b.epaTot - a.epaTot);
    return g.map((x, i) => ({ ...x, rank: i + 1 }));
  }, [games]);
  const selGame = ranked.find((g) => g.key === sel);
  const list = ranked
    .filter((g) => scope === "all" || g.st === "P")
    .filter((g) => !filter || `${g.name} ${g.teams.join(" ")} ${g.opp} ${g.season}`.toLowerCase().includes(filter.toLowerCase()));
  const pick = (g: PunterGame) => {
    const n = new URLSearchParams(sp);
    n.set("game", g.key);
    setSp(n, { replace: true });
  };
  const cols: Column<(typeof ranked)[0]>[] = [
    { key: "rank", label: "Rank", align: "right", value: (r) => r.rank, defaultDir: "asc" },
    { key: "name", label: "Punter", value: (r) => r.name },
    { key: "game", label: "Game", value: (r) => r.date, render: (r) => `${r.teams[0]} vs ${r.opp}, ${r.st === "P" ? (r.week === 22 ? "Super Bowl" : "playoffs") : `wk ${r.week}`} ${r.season}` },
    { key: "punts", label: "Punts", align: "right", value: (r) => r.att },
    { key: "gross", label: "Gross avg", align: "right", tip: TERMS.gross, value: (r) => r.gross, render: (r) => fmt(r.gross, 1) },
    { key: "epaTot", label: "Points vs avg", align: "right", tip: "Sum of punt EPA over the punter's punts in the game.", value: (r) => r.epaTot, render: (r) => <EpaCell v={r.epaTot} d={2} scale={3} /> },
  ];
  const selPunts = selGame ? selGame.idxs.map((i) => punts[i]) : [];
  const fp = (p: Punt) => ({
    from: p.yfog,
    land: p.blk ? p.yfog : p.tb ? 100 : p.yfog + (p.kd ?? 0),
    end: p.opp_own != null ? 100 - p.opp_own : p.tb ? 80 : null,
    label: `Q${p.qtr}`,
  });

  return (
    <div>
      <H2>
        {selGame?.gid === "2025_22_SEA_NE" && selGame.pid === dicksonPid
          ? "Super Bowl LX: seven punts, three pinned inside the 10"
          : selGame
            ? `${selGame.name}: ${selGame.teams[0]} vs ${selGame.opp}, ${selGame.st === "P" ? "playoffs" : `week ${selGame.week}`} ${selGame.season}`
            : "Pick a game"}
      </H2>
      {selGame && (
        <div className="panel p-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[18px] font-semibold">
                {selGame.name}, {selGame.teams[0]} vs {selGame.opp}
              </div>
              <div className="text-ink-2">
                {selGame.st === "P" ? (selGame.week === 22 ? "Super Bowl" : "Playoffs") : `Week ${selGame.week}`}, {selGame.date}
              </div>
            </div>
            <div className="flex flex-wrap gap-x-8 gap-y-3">
              <Figure label="Punts" value={selGame.att} />
              <Figure label="Gross avg" value={fmt(selGame.gross, 1)} />
              <Figure label="Points vs avg" value={signed(selGame.epaTot, 2)} note={`${ordinal(selGame.rank)} of ${ranked.length.toLocaleString()} punter-games`} />
            </div>
          </div>
          <div className="mt-4">
            <Field vh={Math.max(18, 6 + selPunts.length * 4)} punts={selPunts.map(fp)} ariaLabel={`Field diagram of ${selGame.name}'s punts in this game`} />
            <FieldKey />
          </div>
          <div className="mt-4">
            <PuntList punts={selPunts} descs={descs} />
          </div>
          {selGame.gid === "2025_22_SEA_NE" && (
            <p className="mt-4 max-w-[80ch] text-[15px] text-ink-2">
              The box score says 7 punts, {fmt(selGame.gross, 1)} average: ordinary. Punt EPA says every one of the seven beat the average punt
              from its spot, {signed(selGame.epaTot, 2)} points in all, and the fourth-quarter punt downed at the New England 4 was the most
              valuable of the night. Pick any other game below to draw it here.
            </p>
          )}
        </div>
      )}

      <H3 className="mt-10">Best punting games, 2021–2026</H3>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Segmented label="Games" value={scope} onChange={setScope} options={[{ value: "all", label: "All games" }, { value: "P", label: "Playoffs only" }]} />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by punter, team or season"
          aria-label="Filter games"
          className="h-9 w-64 rounded-md border border-rule bg-white px-3 text-[14.5px] placeholder:text-ink-3"
        />
      </div>
      <SortableTable
        rows={list.slice(0, 400)}
        columns={cols}
        defaultSort={{ key: "rank", dir: "asc" }}
        rowKey={(r) => r.key}
        highlight={(r) => r.key === sel}
        onRowClick={pick}
        maxHeight={460}
        caption="Best punting games"
      />
      <p className="mt-2 text-[13px] text-ink-2">Showing up to 400 games; filter to find any other. Click a game to draw it above. Includes playoffs.</p>

      <H3 className="mt-10">The ten most valuable single punts</H3>
      <GreatList rows={great.best.slice(0, 10)} />
      <H3 className="mt-10">The ten costliest</H3>
      <GreatList rows={great.worst.slice(0, 10)} />
      <p className="mt-3 text-[13.5px] text-ink-2">
        The ten costliest punts are all return touchdowns, four of them off blocked kicks. The most valuable flip the field from deep in the
        punter's own end: most travelled 60+ yards and left the opponent inside its 10. A few owe part of their value to the clock. With under
        two minutes left in a half, the opponent has little time to use good field position, so the expected-points model rates any decent
        punt highly (Jamie Gillan's 48-yarder with 36 seconds left is one). The "other" part of the breakdown isolates that effect. Muffs
        recovered by the kicking team are left out (see{" "}
        <Link className="link" to="/about?tab=edge">
          edge cases
        </Link>
        ).
      </p>
    </div>
  );
}

function GreatList({ rows }: { rows: { i: number; season: number; st: string; week: number; name: string; team: string; opp: string; yfog: number; kd: number | null; opp_own: number | null; epa: number; desc: string; flag: string }[] }) {
  return (
    <div className="panel divide-y divide-rule">
      {rows.map((p) => (
        <div key={p.i} className="grid gap-2 px-4 py-3 sm:grid-cols-[190px_1fr_80px]">
          <div className="text-[14px]">
            <div className="font-medium">{p.name}</div>
            <div className="text-ink-2">
              {p.team} vs {p.opp}, {p.st === "POST" ? (p.week === 22 ? "Super Bowl" : "playoffs") : `wk ${p.week}`} {p.season}
            </div>
          </div>
          <div className="text-[14px]">
            <div>
              From the {spot(p.yfog)}
              {p.opp_own != null ? `; opponent's next snap ${oppSpot(p.opp_own, p.team, p.opp)}` : p.flag === "ret_td" ? (p.desc.includes("BLOCKED") ? "; blocked and returned for a touchdown" : "; returned for a touchdown") : ""}.
            </div>
            <div className="mt-0.5 text-[13.5px] text-ink-2">{p.desc}</div>
          </div>
          <div className="text-right">
            <EpaCell v={p.epa} d={2} scale={1.5} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Pinning */
function Pinning() {
  const { pinning, skill, punts } = useData();
  const [focus, setFocus] = useState<string | null>(null);
  const top10 = new Set(skill.career_2125.slice(0, 10).map((r) => r.pid));
  const bandsCmp = useMemo(() => {
    const bands = [
      { lo: 30, hi: 39, label: "Own 30–39" },
      { lo: 40, hi: 49, label: "Own 40–49" },
      { lo: 50, hi: 59, label: "Opp 50–41" },
      { lo: 60, hi: 69, label: "Opp 40–31" },
    ];
    return bands.map((b) => {
      const s = { top: [0, 0, 0], rest: [0, 0, 0] };
      for (const p of punts) {
        if (!p.m || p.blk || p.yfog < b.lo || p.yfog > b.hi || p.season > 2025) continue; // 2021–25, every game
        const g = top10.has(p.pid) ? s.top : s.rest;
        g[0]++;
        if (p.opp_own != null && p.opp_own <= 9 && p.flag === "change_of_poss") g[1]++;
        g[2] += p.tb;
      }
      return { ...b, topIn10: s.top[1] / s.top[0], restIn10: s.rest[1] / s.rest[0], topTB: s.top[2] / s.top[0], restTB: s.rest[2] / s.rest[0], nTop: s.top[0], nRest: s.rest[0] };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [punts]);

  return (
    <div>
      <H2>Pinning deep: inside-10s, touchbacks and the trade-off</H2>
      <div className="prose-p text-[16.5px]">
        <p>
          From near midfield a punter's job flips from distance to precision. Kick it too far and it's a touchback at the 20; kick it short and
          the opponent fair-catches at the 25. A touchback is not automatically a bad punt. It is the cost of trying to pin, and it happens far
          more from the opponent's side of the field.
        </p>
      </div>

      <H3 className="mt-8">What happens from each part of the field</H3>
      <SortableTable
        rows={pinning.bands.filter((b) => b.n >= 30)}
        rowKey={(r) => r.band}
        maxHeight="none"
        columns={[
          { key: "band", label: "Punting from", value: (r) => pinning.bands.indexOf(r), defaultDir: "asc", render: (r) => r.band },
          { key: "n", label: "Punts", align: "right", value: (r) => r.n, render: (r) => r.n.toLocaleString() },
          { key: "tb", label: "Touchback", align: "right", tip: TERMS.tb, value: (r) => r.tb, render: (r) => pct(r.tb, 1) },
          { key: "in10", label: "Opp. inside own 10", align: "right", tip: TERMS.in10, value: (r) => r.in10, render: (r) => pct(r.in10, 1) },
          { key: "in20", label: "Opp. inside own 20", align: "right", value: (r) => r.in20, render: (r) => pct(r.in20, 1) },
          { key: "opp", label: "Avg opp. start (own)", align: "right", value: (r) => r.opp_own, render: (r) => fmt(r.opp_own, 1) },
          { key: "epa", label: "Punt EPA / punt", align: "right", tip: TERMS.epa, value: (r) => r.epa, render: (r) => <EpaCell v={r.epa} d={3} /> },
        ]}
      />
      <p className="mt-2 text-[13px] text-ink-2">
        All unblocked punts that count toward punt EPA, 2021–2026, regular season and playoffs. "Opp. inside own 10/20" counts the opponent's
        first snap after the punt. Punts from the opponent's 30 or closer (3 in six seasons) are left out.
      </p>

      <H3 className="mt-10">Touchback rate and pin rate by launch spot</H3>
      <div className="panel p-4">
        <Legend
          items={[
            { label: "Opponent starts inside its own 10", color: C.blue, shape: "line" },
            { label: "Touchback", color: C.orange, shape: "line" },
          ]}
        />
        <div style={{ height: 340 }} role="img" aria-label="Line chart: touchback rate and inside-10 rate by line of scrimmage">
<div aria-hidden="true" style={{ height: "100%" }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={pinning.by_yfog.filter((r) => r.n >= 25)} margin={{ top: 8, right: 20, bottom: 30, left: 18 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="yfog" type="number" domain={[45, 65]} ticks={[45, 50, 55, 60, 65]} tickFormatter={(v) => spot(v)} tick={tick} axisLine={axisLine} tickLine={false} label={xLabel("Line of scrimmage")} />
              <YAxis domain={[0, 0.6]} ticks={[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6]} tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={tick} axisLine={axisLine} tickLine={false} label={yLabel("Share of punts")} width={62} />
              <Tooltip
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <TipBox
                      title={`From the ${spot(Number(label))} (${(payload[0].payload as { n: number }).n} punts)`}
                      rows={[
                        { k: "inside own 10", v: pct(payload[0].payload.in10, 0), color: C.blue },
                        { k: "touchback", v: pct(payload[0].payload.tb, 0), color: C.orange },
                      ]}
                    />
                  ) : null
                }
              />
              <Line dataKey="in10" stroke={C.blue} strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line dataKey="tb" stroke={C.orange} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
</div>
        </div>
        <p className="mt-1 text-[13px] text-ink-2">Each yard line from the punting team's own 45 to the opponent's 38 with at least 25 punts (2021–2026, all games). Closer than that, there are too few punts per yard line to plot.</p>
      </div>

      <H3 className="mt-10">Do the best punters pin more, or just avoid touchbacks?</H3>
      <p className="mb-3 max-w-[72ch] text-ink-2">
        The ten best punters by shrunk career punt EPA (2021–25) against everyone else, by launch zone, 2021–25. Their edge in pinning is on
        their own side of midfield: from the own 30–39 they put the opponent inside the 10 on 13% of punts against 9% for everyone else,
        because their extra distance reaches the 10. They accept more touchbacks to do it. From the opponent's side, where every punter is
        trying to pin, they pin no more often than anyone else.
      </p>
      <SortableTable
        rows={bandsCmp}
        rowKey={(r) => r.label}
        maxHeight="none"
        columns={[
          { key: "label", label: "Punting from", value: (r) => r.lo, defaultDir: "asc", render: (r) => r.label },
          { key: "a", label: "Inside-10 rate, top 10", align: "right", value: (r) => r.topIn10, render: (r) => pct(r.topIn10, 1) },
          { key: "b", label: "Inside-10 rate, others", align: "right", value: (r) => r.restIn10, render: (r) => pct(r.restIn10, 1) },
          { key: "c", label: "Touchback rate, top 10", align: "right", value: (r) => r.topTB, render: (r) => pct(r.topTB, 1) },
          { key: "d", label: "Touchback rate, others", align: "right", value: (r) => r.restTB, render: (r) => pct(r.restTB, 1) },
          { key: "n", label: "Punts (top 10 / others)", align: "right", value: (r) => r.nTop + r.nRest, render: (r) => `${r.nTop.toLocaleString()} / ${r.nRest.toLocaleString()}` },
        ]}
      />

      <H3 className="mt-10">Pinning versus touchbacks, punter by punter (from the opponent's side of the field)</H3>
      <div className="panel p-4">
        <HiScatter
          data={pinning.plus.map((r) => ({
            id: r.punter_player_id,
            x: r.tb,
            y: r.in10,
            label: r.name,
            focus: r.punter_player_id === focus,
            extra: [
              { k: "Punt EPA per punt", v: signed(r.epa, 3) },
              { k: "Punts from plus territory", v: String(r.n) },
            ],
          }))}
          xTitle="Touchback rate"
          yTitle="Inside-10 rate"
          xFmt={(v) => `${Math.round(v * 100)}%`}
          yFmt={(v) => `${Math.round(v * 100)}%`}
          focusLabel="Selected punter"
          onPick={(p) => setFocus(p.id)}
          note={`Punters with at least 40 punts from midfield or closer, 2021–2026. Click a dot to highlight it. Across these punters, touchback rate correlates ${corr(pinning.corr_tb_epa)} with punt EPA from plus territory and inside-10 rate ${corr(pinning.corr_in10_epa)}: avoiding touchbacks matters more than the occasional perfect pin.`}
        />
      </div>
    </div>
  );
}
