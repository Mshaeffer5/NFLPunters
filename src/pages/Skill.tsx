import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useData, type CareerRow } from "@/lib/data";
import { usePunterSeasons, teamLabel } from "@/lib/hooks";
import { PageHead, SubTabs, H2, H3, Figure, Note, Segmented, Tip } from "@/components/ui";
import { SortableTable, EpaCell } from "@/components/SortableTable";
import { HiScatter } from "@/components/charts/HiScatter";
import { fmt, pct, prob, pval, signed } from "@/lib/format";
import { welch } from "@/lib/stats";
import { bayesNormal } from "@/lib/course-skills/bayes";
import { TERMS } from "@/lib/terms";
import { SEASONS } from "@/lib/aggregate";

export default function Skill() {
  return (
    <div>
      <PageHead title="Skill, luck and the trade question">
        If you could trade for any punter at equal cost, who should you want? That is a question about next season, so it needs more than a
        leaderboard. Here is how much of a punting season is skill, and the ranking that follows from it.
      </PageHead>
      <SubTabs
        tabs={[
          { id: "trade", label: "The trade board", content: <Trade /> },
          { id: "repeat", label: "What repeats", content: <Repeat /> },
          { id: "shrink", label: "How the shrinkage works", content: <Shrink /> },
          { id: "test2026", label: "2026 as a test", content: <Test2026 /> },
          { id: "compare", label: "Compare two punters", content: <Compare /> },
        ]}
      />
    </div>
  );
}

const careerCols = (showSeasons = true) => [
  { key: "rank", label: "Rank", align: "right" as const, value: (r: CareerRow & { rank: number }) => r.rank, defaultDir: "asc" as const },
  { key: "name", label: "Punter", value: (r: CareerRow) => r.name, render: (r: CareerRow) => <span className="whitespace-nowrap font-medium">{r.name}</span> },
  { key: "team", label: "2026 team", value: (r: CareerRow) => r.team26 ?? "" },
  { key: "n", label: "Punts", align: "right" as const, value: (r: CareerRow) => r.n, tip: "Punts that count toward punt EPA in the window (regular season)." },
  { key: "xbar", label: "Raw avg", align: "right" as const, value: (r: CareerRow) => r.xbar, tip: "His plain average punt EPA over the window.", render: (r: CareerRow) => signed(r.xbar, 3) },
  { key: "w", label: "Weight on his data", align: "right" as const, value: (r: CareerRow) => r.w, tip: "How much of the estimate comes from his own punts; the rest comes from the league average (0). More punts, more weight.", render: (r: CareerRow) => pct(r.w, 0) },
  { key: "post", label: "Expected punt EPA", align: "right" as const, value: (r: CareerRow) => r.post, tip: "Shrunk estimate of his true per-punt value: the best guess for next season.", render: (r: CareerRow) => <EpaCell v={r.post} d={3} scale={0.12} /> },
  { key: "sd", label: "± 1 sd", align: "right" as const, value: (r: CareerRow) => r.post_sd, tip: "Posterior standard deviation of the estimate.", render: (r: CareerRow) => fmt(r.post_sd, 3) },
  { key: "pa", label: "Chance he's above average", align: "right" as const, value: (r: CareerRow) => r.p_above, render: (r: CareerRow) => prob(r.p_above) },
  { key: "pts", label: "Points per season", align: "right" as const, value: (r: CareerRow) => r.post, tip: "Expected punt EPA × 65.75 punts (a full season).", render: (r: CareerRow) => signed(r.post * 65.75, 1) },
  ...(showSeasons
    ? [{ key: "seasons", label: "Seasons", value: (r: CareerRow) => r.seasons[0] * 100 + r.seasons.length, render: (r: CareerRow) => <span className="whitespace-nowrap">{r.seasons.length > 1 ? `${r.seasons[0]}–${String(r.seasons[r.seasons.length - 1]).slice(2)}` : r.seasons[0]} ({r.seasons.length})</span> }]
    : []),
];

function Trade() {
  const { skill } = useData();
  const [win, setWin] = useState<"all" | "recent" | "2125">("all");
  const src = win === "all" ? skill.career_all : win === "recent" ? skill.career_recent : skill.career_2125;
  const rows = src.filter((r) => r.active26).map((r, i) => ({ ...r, rank: i + 1 }));
  return (
    <div>
      <H2>Top three: {skill.top3.map((t) => t.name).join(", ")}</H2>
      <div className="grid gap-4 lg:grid-cols-3">
        {skill.top3.map((t, i) => (
          <div key={t.pid} className="panel p-5">
            <div className="text-[14px] text-ink-2">
              Choice {i + 1}, {t.team26}
            </div>
            <div className="display-md mt-1 text-[28px]">{t.name}</div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
              <Figure label="Expected punt EPA" value={signed(t.post, 3)} />
              <Figure label="Per season" value={`${signed(t.post * skill.value.punts_per_season, 1)} pts`} />
            </div>
            <p className="mt-3 text-[14px] text-ink-2">
              {t.n} punts over {t.seasons.length} season{t.seasons.length > 1 ? "s" : ""} ({t.seasons[0]}–{t.seasons[t.seasons.length - 1]}).
              Raw average {signed(t.xbar, 3)}; {pct(t.w, 0)} of the estimate is his own data. {prob(t.p_above)} chance he is truly above
              average.
            </p>
          </div>
        ))}
      </div>
      <div className="prose-p mt-6 text-[16px]">
        <p>
          <strong>Which seasons this rests on:</strong> every regular-season punt from 2021 through week 12 of 2026, for punters on a 2026
          roster. Each punter's average is pulled toward the league average in proportion to how much of it is noise (see{" "}
          <Link className="link" to="/skill?tab=shrink">
            how the shrinkage works
          </Link>
          ), so a short hot streak can't beat a long record.
        </p>
        <p>
          <strong>How sure are we?</strong> Not very, about the order. The gaps between the top three are smaller than the noise: Cooke versus
          Dickson, p = {pval(skill.tests[0].p_one)} one-sided (Welch t-test on their punts). What we can say is that the top of this board is
          better than the middle of it: Cooke versus the 10th-ranked punter gives p = {pval(skill.tests[4].p_one)}.
        </p>
        <p>
          <strong>Robustness.</strong> Cooke is top three in every window we tried, and Dickson in every window but 2024–26 only, where he is
          fourth. The third spot is the soft one: McNamara has just {skill.top3[2].n} punts. A 2023–26 window ranks Cooke, Jack Fox, Dickson,
          and 2024–26 ranks Fox, Tress Way, Cooke. When we checked which window best predicted 2026 from earlier seasons, the
          multi-season windows (starting 2021, 2022 or 2023) did about equally well and better than the last two seasons or the last season
          alone, so the main answer uses the full record. A team that trusts recent form more would put Fox in its top three.
        </p>
      </div>

      <H3 className="mt-8">The full board</H3>
      <div className="mb-3">
        <Segmented
          label="Window"
          value={win}
          onChange={setWin}
          options={[
            { value: "all", label: "2021–2026 (main)" },
            { value: "recent", label: "2024–2026 only" },
            { value: "2125", label: "2021–2025 (before 2026)" },
          ]}
        />
      </div>
      <SortableTable rows={rows} columns={careerCols()} defaultSort={{ key: "rank", dir: "asc" }} rowKey={(r) => r.pid} maxHeight={560} />
      <p className="mt-2 text-[13px] text-ink-2">Punters who punted in 2026. Regular season only. Rank is by expected punt EPA.</p>
    </div>
  );
}

function Repeat() {
  const { skill } = useData();
  const order: [string, string, string][] = [
    ["leg", "Distance & placement (part of punt EPA)", TERMS.leg],
    ["gross", "Gross average", TERMS.gross],
    ["net", "Net average", TERMS.net],
    ["epa", "Punt EPA per punt", TERMS.epa],
    ["ret", "Returns & coverage (part of punt EPA)", TERMS.ret],
    ["in20r", "Inside-20 rate", TERMS.in20],
    ["tbr", "Touchback rate", TERMS.tb],
  ];
  const max = 0.6;
  return (
    <div>
      <H2>How much of each stat carries over to next season?</H2>
      <p className="max-w-[72ch] text-[16px]">
        For every punter with 30+ punts in back-to-back full seasons (2021→22 through 2024→25, {skill.yty.epa.n} pairs), we correlate this
        season's number with next season's. A stat that is mostly skill repeats; a stat that is mostly luck doesn't.
      </p>
      <div className="panel mt-5 max-w-[820px] p-5">
        <div className="space-y-3" role="list">
          {order.map(([k, label, tip]) => {
            const y = skill.yty[k];
            return (
              <div role="listitem" key={k} className="grid items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(150px,300px)_1fr]">
                <Tip label={tip} className="justify-self-start text-[15px]">
                  {label}
                </Tip>
                <div className="grid grid-cols-[1fr_128px] items-center gap-3">
                  <div className="relative h-5">
                    <div className="absolute left-0 top-0 h-full w-px bg-[#c2c2c2]" />
                    <div
                      className="absolute top-0.5 h-4"
                      style={{ left: 0, width: `${(Math.max(y.r, 0) / max) * 100}%`, background: k === "epa" ? "#f47230" : "#257de0", borderRadius: "0 4px 4px 0" }}
                    />
                  </div>
                  <div className="num whitespace-nowrap text-right text-[14px]">
                    r = {y.r < 0 ? "\u2212" : ""}
                    {Math.abs(y.r).toFixed(2)} <span className="text-ink-2">(p {pval(y.p)})</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-2 grid gap-3 text-[12.5px] text-ink-2 sm:grid-cols-[minmax(150px,300px)_1fr]">
          <span className="hidden sm:block" />
          <div className="grid grid-cols-[1fr_128px] gap-3">
            <div className="flex justify-between">
              {[0, 0.2, 0.4, 0.6].map((t) => (
                <span key={t}>{t.toFixed(1)}</span>
              ))}
            </div>
            <span />
          </div>
        </div>
        <div className="mt-1 text-center text-[13px] text-ink-2">Year-to-year correlation (r)</div>
      </div>
      <div className="prose-p mt-6 text-[16px]">
        <p>
          The leg repeats: gross average and the distance-and-placement part of punt EPA both carry over at about r = 0.47–0.49. Returns
          against a punter repeat much less (r = {fmt(skill.yty.ret.r, 2)}), and inside-20 and touchback rates barely repeat at all, most
          likely because they depend so much on where a team's offense stalls. Punt EPA sits in between (r = {fmt(skill.yty.epa.r, 2)}): it measures what matters,
          but one season of it is noisy.
        </p>
        <p>
          Gross average being more repeatable doesn't make it the better stat. It is consistent at measuring the wrong thing. The useful
          lesson is in the split: the part of punt EPA a punter controls with his leg is stable, so it deserves more trust than the part that
          runs through his coverage team.
        </p>
      </div>
      <H3 className="mt-8">Punt EPA, one season against the next</H3>
      <div className="panel p-4">
        <HiScatter
          data={skill.scatter.map((s) => ({ id: `${s.pid}${s.s}`, x: s.x, y: s.y, label: `${s.name}, ${s.s}→${s.s + 1}`, extra: [{ k: "Gross, year 1 → 2", v: `${s.gx.toFixed(1)} → ${s.gy.toFixed(1)}` }] }))}
          xTitle="Punt EPA per punt, season t"
          yTitle="Punt EPA per punt, season t+1"
          xFmt={(v) => signed(v, 2)}
          yFmt={(v) => signed(v, 2)}
          diagonal
          othersLabel="Punter, consecutive seasons"
          note={`r = ${fmt(skill.yty.epa.r, 2)} over ${skill.yty.epa.n} pairs. If seasons were pure skill, the dots would sit on the dashed line; pure luck would be a round cloud.`}
        />
      </div>
    </div>
  );
}

function Shrink() {
  const { skill } = useData();
  const [n, setN] = useState(65);
  const [xbar, setXbar] = useState(0.15);
  const post = bayesNormal(0, skill.sigma0, n, xbar, skill.sigma_d);
  return (
    <div>
      <H2>The inputs, and how we got them</H2>
      <p className="max-w-[72ch] text-[16px]">
        A punter's average over a season is his true skill plus noise. To know how far to trust it, we need three numbers. All come from
        2021–25 regular-season punter-seasons with at least 30 punts ({skill.n_punter_seasons} of them). The update itself is the course's
        normal-normal Bayes skill, run here in your browser with the same code.
      </p>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="panel p-5">
          <Figure label="Punt-to-punt noise (σ_d)" value={fmt(skill.sigma_d, 3)} />
          <p className="mt-2 text-[14px] text-ink-2">
            Standard deviation of single-punt EPA around the punter's own season average, pooled across punter-seasons. One punt is a very
            noisy measurement: a return touchdown alone is −5.
          </p>
        </div>
        <div className="panel p-5">
          <Figure label="Spread of true skill (σ₀)" value={fmt(skill.sigma0, 3)} />
          <p className="mt-2 text-[14px] text-ink-2">
            The observed spread of season averages has variance {fmt(skill.var_obs, 5)}. Noise alone would produce {fmt(skill.noise, 5)} (σ_d²
            ÷ punts, averaged). The difference is skill: √({fmt(skill.var_obs, 5)} − {fmt(skill.noise, 5)}) = {fmt(skill.sigma0, 3)} points per
            punt.
          </p>
        </div>
        <div className="panel p-5">
          <Figure label="Punts per season" value={fmt(skill.mean_n, 0)} note="average among these punter-seasons" />
          <p className="mt-2 text-[14px] text-ink-2">
            With n punts, the weight on a punter's own average is σ₀² ÷ (σ₀² + σ_d²/n). It reaches 50% at σ_d²/σ₀² ={" "}
            {fmt(skill.punts_half_signal, 0)} punts, about 1.4 seasons.
          </p>
        </div>
      </div>
      <div className="mt-4" />
      <Note tone="turf">
        <div className="mt-0">
          <strong>Cross-check.</strong> If skill is stable, the covariance between a punter's consecutive seasons estimates σ₀² directly. That
          gives σ₀ = {fmt(skill.sigma0_cov, 3)} from {skill.n_pairs} pairs, a bit below {fmt(skill.sigma0, 3)}. Some skill drifts from year to
          year, so if anything our shrinkage is slightly too generous to hot seasons. A full season ({65} punts) is{" "}
          {pct(skill.reliability_65, 0)} skill by our main estimate.
        </div>
      </Note>

      <H3 className="mt-10">Try it</H3>
      <div className="panel max-w-[760px] p-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-[14.5px]">
            Punts: <strong className="num">{n}</strong>
            <input type="range" min={10} max={400} value={n} onChange={(e) => setN(Number(e.target.value))} className="mt-1 h-7 w-full accent-[#2D6A4D]" />
          </label>
          <label className="block text-[14.5px]">
            His raw punt EPA per punt: <strong className="num">{signed(xbar, 2)}</strong>
            <input type="range" min={-0.3} max={0.3} step={0.01} value={xbar} onChange={(e) => setXbar(Number(e.target.value))} className="mt-1 h-7 w-full accent-[#2D6A4D]" />
          </label>
        </div>
        <p className="mt-4 text-[16px]">
          Best estimate of his true value: <strong className="num">{signed(post.mean, 3)}</strong> per punt (± {fmt(post.sd, 3)}), or{" "}
          <strong className="num">{signed(post.mean * 65.75, 1)}</strong> points over a full season. {pct(post.weightData, 0)} of that
          estimate is his own data; the rest is the league average.
        </p>
      </div>
    </div>
  );
}

function Test2026() {
  const { skill } = useData();
  const o = skill.oos;
  const lab = o.labels;
  return (
    <div>
      <H2>2026 as a real out-of-sample test</H2>
      <p className="max-w-[72ch] text-[16px]">
        Nothing from 2026 was used to fit the baseline or the shrinkage. So we can ask: for the {o.n} punters with 30+ punts in 2025 and 20+ so
        far in 2026, which prediction made before the season came closest to their 2026 punt EPA? We compare four with the course's
        model-test skill (paired test on squared errors).
      </p>
      <div className="mt-5 max-w-[860px]">
        <SortableTable
          rows={lab.map((l, i) => ({ l, i, rmse: o.rmse[i], p: i === 3 ? null : o.pmatrix[i][3], c: o.corr[l] ?? null }))}
          rowKey={(r) => r.l}
          maxHeight="none"
          highlight={(r) => r.i === 3}
          caption="Out-of-sample test of four predictions of 2026 punt EPA"
          columns={[
            { key: "l", label: "Prediction", value: (r) => r.i, defaultDir: "asc", render: (r) => r.l },
            { key: "rmse", label: "RMSE", align: "right", defaultDir: "asc", tip: "Root mean squared error against each punter's 2026 punt EPA. Lower is better.", value: (r) => r.rmse, render: (r) => r.rmse.toFixed(4) },
            { key: "p", label: "p that shrunk career beats it", align: "right", defaultDir: "asc", value: (r) => r.p, render: (r) => (r.p == null ? "–" : pval(r.p)) },
            { key: "c", label: "Correlation with 2026", align: "right", value: (r) => r.c, render: (r) => (r.c == null ? "–" : fmt(r.c, 2)) },
          ]}
        />
      </div>
      <div className="prose-p mt-5 text-[16px]">
        <p>
          The shrunk career estimate wins, and it beats both the league average and the 2025 season alone at the 5% level. The most striking row
          is the 2025 season by itself: it predicted 2026 <em>worse</em> than assuming every punter is exactly average. Last season's
          leaderboard is a poor guide to next season's.
        </p>
        <p className="text-[14px] text-ink-2">
          Caveat: 2026 is only 12 weeks old, so each "truth" is itself an average of 20–60 punts with noise of about ±0.1. The RMSEs above
          include that noise, which is why none of them is close to zero.
        </p>
      </div>
      <H3 className="mt-8">Predicted (shrunk 2021–25) against actual 2026</H3>
      <div className="panel p-4">
        <HiScatter
          data={o.rows.map((r) => ({ id: r.pid, x: r.post, y: r.y, label: r.name, extra: [{ k: "2025 season alone", v: signed(r.x25, 3) }, { k: "2026 punts", v: String(r.n26) }] }))}
          xTitle="Expected punt EPA from 2021–25 (shrunk)"
          yTitle="Actual punt EPA, 2026 to date"
          xFmt={(v) => signed(v, 2)}
          yFmt={(v) => signed(v, 2)}
          diagonal
          othersLabel="Punter"
          note="Shrunk estimates spread much less than actual results. That is the point: most of the spread in a partial season is noise."
        />
      </div>
      <H3 className="mt-8">Did 2021–25's best keep it up?</H3>
      <SortableTable
        rows={o.top2125.map((r, i) => ({ ...r, rank: i + 1 }))}
        rowKey={(r) => r.pid}
        maxHeight="none"
        columns={[
          { key: "rank", label: "2021–25 rank", align: "right", value: (r) => r.rank, defaultDir: "asc", render: (r) => r.rank },
          { key: "name", label: "Punter", value: (r) => r.name, render: (r) => r.name },
          { key: "post", label: "Expected (2021–25)", align: "right", value: (r) => r.post, render: (r) => <EpaCell v={r.post} d={3} scale={0.12} /> },
          { key: "y26", label: "Actual 2026", align: "right", value: (r) => r.y26, render: (r) => <EpaCell v={r.y26!} d={3} /> },
          { key: "n26", label: "2026 punts", align: "right", value: (r) => r.n26, render: (r) => r.n26 },
          { key: "r26", label: "2026 rank", align: "right", value: (r) => r.rank26, defaultDir: "asc", render: (r) => `${r.rank26} of ${r.of26}` },
        ]}
      />
      <p className="mt-2 text-[13px] text-ink-2">Top eight by shrunk 2021–25 estimate among punters with 20+ punts in 2026.</p>
      <p className="mt-3 max-w-[72ch] text-[16px]">
        Mostly, yes: {o.top2125.filter((r) => (r.rank26 ?? 99) <= (r.of26 ?? 0) / 2).length} of these eight rank in the top half of 2026 so far,
        and none has fallen into the bottom quarter.
      </p>
    </div>
  );
}

function Compare() {
  const { punts, names } = useData();
  const rows = usePunterSeasons("R");
  const opts = useMemo(
    () =>
      rows
        .filter((r) => r.punts >= 20)
        .sort((a, b) => a.name.localeCompare(b.name) || a.season - b.season)
        .map((r) => ({ key: r.key, label: `${r.name}, ${r.season} (${teamLabel(r.teams)}, ${r.punts} punts)` })),
    [rows],
  );
  const pidOf = (full: string) => Object.keys(names).find((k) => names[k] === full);
  const [a, setA] = useState(`2024|${pidOf("Ryan Stonehouse")}`);
  const [b, setB] = useState(`2024|${pidOf("Michael Dickson")}`);
  const sample = (k: string) => {
    const [s, pid] = k.split("|");
    return punts.filter((p) => p.st === "R" && p.season === Number(s) && p.pid === pid && p.m).map((p) => p.epa!);
  };
  const res = welch(sample(a), sample(b));
  const la = opts.find((o) => o.key === a)?.label ?? "", lb = opts.find((o) => o.key === b)?.label ?? "";
  return (
    <div>
      <H2>Is the difference between two punters real?</H2>
      <p className="max-w-[72ch] text-[16px]">
        Pick any two punter-seasons. We test whether their average punt EPA differs by more than punt-to-punt noise would explain (Welch
        two-sample t-test, computed here with the course regression skill's t-distribution code).
      </p>
      <div className="mt-5 grid max-w-[860px] gap-4 sm:grid-cols-2">
        {[
          [a, setA, "First punter-season"],
          [b, setB, "Second punter-season"],
        ].map(([v, set, l]) => (
          <label key={l as string} className="block text-[14.5px]">
            {l as string}
            <select value={v as string} onChange={(e) => (set as (x: string) => void)(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-rule bg-white px-2">
              {opts.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="panel mt-5 max-w-[860px] p-5">
        <div className="flex flex-wrap gap-x-10 gap-y-4">
          <Figure label="First, per punt" value={signed(res.ma, 3)} note={`${res.na} punts`} />
          <Figure label="Second, per punt" value={signed(res.mb, 3)} note={`${res.nb} punts`} />
          <Figure label="Difference" value={signed(res.diff, 3)} note={`± ${fmt(res.se, 3)} standard error`} />
          <Figure label="p-value (two-sided)" value={pval(res.pTwo)} note={`t = ${signed(res.t, 2)}, df = ${fmt(res.df, 0)}`} />
        </div>
        <p className="mt-4 text-[15px]">
          {res.pTwo < 0.05
            ? `At the 5% level, ${la.split(",")[0]} and ${lb.split(",")[0]} really differed in these seasons.`
            : `Not significant at the 5% level: with about this many punts each, a gap this size could be noise.`}{" "}
          <span className="text-ink-2">
            As a rule of thumb, with 65 punts each two punters need to differ by about {fmt(1.98 * 0.647 * Math.sqrt(2 / 65), 2)} points per
            punt, roughly 15 points over a season, before a single season can tell them apart.
          </span>
        </p>
      </div>
    </div>
  );
}

export { SEASONS };
