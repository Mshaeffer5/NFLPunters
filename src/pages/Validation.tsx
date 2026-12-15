import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CartesianGrid, ComposedChart, ErrorBar, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis, ReferenceLine, BarChart, Bar } from "recharts";
import { useData, type ModelBlock } from "@/lib/data";
import { usePunterSeasons } from "@/lib/hooks";
import { PageHead, SubTabs, H2, H3, Note, Segmented } from "@/components/ui";
import { SortableTable, type Column } from "@/components/SortableTable";
import { C, Legend, TipBox, axisLine, tick, xLabel, yLabel } from "@/components/charts/kit";
import { fmt, pct, pval, roundTo, signed, spot } from "@/lib/format";

export default function Validation() {
  return (
    <div>
      <PageHead title="Validation">
        For the data-science team. In a real product these pages would sit behind a login. They cover how the punt-EPA baseline was chosen
        (recipe step 2), the final fit (step 3), its calibration (step 4), and how the site's numbers reconcile with ESPN.
      </PageHead>
      <SubTabs
        tabs={[
          { id: "test", label: "Model test", content: <ModelTest /> },
          { id: "final", label: "Final model", content: <FinalModel /> },
          { id: "calibration", label: "Calibration", content: <Calibration /> },
          { id: "espn", label: "ESPN data check", content: <EspnCheck /> },
          { id: "fixes", label: "Data fixes and exclusions", content: <Fixes /> },
        ]}
      />
    </div>
  );
}

function Matrix({ names, p }: { names: string[]; p: (number | null)[][] }) {
  return (
    <table className="panel text-[14.5px]">
      <thead>
        <tr className="border-b border-rule text-ink-2">
          <th className="px-3 py-2 text-left font-semibold">Row model i ↓ / column model j →</th>
          {names.map((n) => (
            <th key={n} className="px-3 py-2 text-right font-semibold">
              {n}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {names.map((n, i) => (
          <tr key={n} className="border-b border-rule/70 last:border-0">
            <td className="px-3 py-2 font-medium">{n}</td>
            {p[i].map((v, j) => (
              <td key={j} className={`num px-3 py-2 text-right ${v != null && v < 0.05 ? "font-semibold" : ""}`}>
                {v == null ? "–" : `${(v * 100).toFixed(1)}%`}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ModelTest() {
  const { model } = useData();
  const s = model.single, r = model.repeated;
  const names = s.names;
  const [showBlocks, setShowBlocks] = useState(false);
  const best = s.rmse.indexOf(Math.min(...s.rmse));
  const hist = r.hist_p_cubic.map((c, i) => ({ bin: `${i * 5}–${i * 5 + 5}%`, lo: i * 0.05, cubic: c, dome: r.hist_p_dome[i] }));
  return (
    <div>
      <H2>Step 2: choosing the baseline out of sample</H2>
      <div className="prose-p text-[16px]">
        <p>
          <strong>Setup.</strong> All {s.n_pool.toLocaleString()} punts from 2021–2022 that count toward punt EPA (regular season and playoffs;
          exclusions on the last tab) were split 50–50 at random with a fixed seed, <strong>{s.seed}</strong> (numpy{" "}
          <code>default_rng({s.seed}).permutation</code>, first half train). The three candidates were fit on the {s.n_train.toLocaleString()}{" "}
          training punts only, with the course regression skill, and scored on the {s.n_test.toLocaleString()} test punts. The test half was
          never used to fit anything. The course model-test skill then runs paired t-tests on the punt-by-punt squared errors.
        </p>
      </div>
      <div className="mt-5 grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <div>
          <H3 className="mt-0">Test RMSE</H3>
          <SortableTable
            rows={names.map((n, i) => ({ n, i, rmse: s.rmse[i] }))}
            rowKey={(r) => r.n}
            maxHeight="none"
            caption="Test RMSE of the three candidate baselines"
            columns={[
              {
                key: "n",
                label: "Model",
                value: (r) => r.i,
                defaultDir: "asc",
                render: (r) => (
                  <span>
                    {r.n}
                    {r.n === model.chosen && <span className="ml-2 rounded bg-turf px-1.5 py-0.5 text-[12px] font-semibold text-white">chosen</span>}
                  </span>
                ),
              },
              { key: "rmse", label: "Test RMSE", align: "right", defaultDir: "asc", tip: "Root mean squared error on the held-out half. Lower is better.", value: (r) => r.rmse, render: (r) => r.rmse.toFixed(4) },
            ]}
          />
        </div>
        <div>
          <H3 className="mt-0">One-sided p-values: "column model j beats row model i"</H3>
          <div className="overflow-x-auto">
            <Matrix names={names} p={s.pmatrix} />
          </div>
          <p className="mt-2 text-[13px] text-ink-2">
            Read down the column of the model you're asking about. Cell (Quadratic, Cubic) is the p-value that cubic has a lower expected
            squared error than quadratic. Each pair of mirror cells sums to 100%.
          </p>
        </div>
      </div>
      <Note tone="turf">
        <strong>Winner: {model.chosen}.</strong> {names[best]} had the lowest test RMSE ({s.rmse[best].toFixed(4)} against{" "}
        {s.rmse[0].toFixed(4)} for quadratic), but it does not beat the quadratic significantly (p = {pval(s.pmatrix[0][1])}), and neither
        does quadratic + dome (p = {pval(s.pmatrix[0][2])}). Ties go to the simpler model, so the quadratic is our baseline.
      </Note>
      <button className="link mt-4 text-[14.5px]" onClick={() => setShowBlocks((v) => !v)}>
        {showBlocks ? "Hide" : "Show"} the three training-half fits and the skill's raw output
      </button>
      {showBlocks && (
        <div className="mt-3 grid gap-3 lg:grid-cols-3">
          {Object.entries(s.train_blocks).map(([k, b]) => (
            <div key={k}>
              <div className="mb-1 text-[14px] font-semibold">{k}, training half</div>
              <div className="codeblock">{b.text}</div>
            </div>
          ))}
          <div className="lg:col-span-3">
            <div className="mb-1 text-[14px] font-semibold">Model-test skill output</div>
            <div className="codeblock">{s.matrix_text}</div>
          </div>
        </div>
      )}

      <H2 className="mt-12">Is one split enough? {r.n_splits.toLocaleString()} more splits</H2>
      <p className="max-w-[72ch] text-[16px]">
        A single random split can be noisy, so we repeated the whole procedure with seeds {r.seeds}: new 50–50 split, refit on the training
        half, test on the other half, same decision rule.
      </p>
      <div className="mt-5">
        <SortableTable
          rows={names.map((n, i) => ({ n, i, q: n === "Quadratic" }))}
          rowKey={(x) => x.n}
          maxHeight="none"
          caption={`Model test repeated over ${r.n_splits.toLocaleString()} random splits`}
          columns={[
            { key: "n", label: "Model", value: (x) => x.i, defaultDir: "asc", render: (x) => x.n },
            {
              key: "rmse",
              label: "Test RMSE, median (5th–95th pct)",
              align: "right",
              defaultDir: "asc",
              value: (x) => r.rmse[x.n].median,
              render: (x) => `${r.rmse[x.n].median.toFixed(4)} (${r.rmse[x.n].p05.toFixed(4)}–${r.rmse[x.n].p95.toFixed(4)})`,
            },
            { key: "diff", label: "RMSE minus quadratic, median", align: "right", defaultDir: "asc", value: (x) => (x.q ? null : r.rmse_diff_vs_quad[x.n].median), render: (x) => (x.q ? "–" : signed(r.rmse_diff_vs_quad[x.n].median, 5)) },
            { key: "low", label: "Lowest RMSE", align: "right", value: (x) => r.lowest_rmse_share[x.n], render: (x) => pct(r.lowest_rmse_share[x.n], 1) },
            { key: "sig", label: "Beats quadratic at 5%", align: "right", value: (x) => (x.q ? null : r.sig_share[`${x.n} beats Quadratic (p<5%)`]), render: (x) => (x.q ? "–" : pct(r.sig_share[`${x.n} beats Quadratic (p<5%)`], 1)) },
            { key: "chosen", label: "Chosen by the rule", align: "right", value: (x) => r.chosen_share[x.n], render: (x) => <span className="font-semibold">{pct(r.chosen_share[x.n], 1)}</span> },
          ]}
        />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="prose-p text-[16px]">
          <p>
            <strong>What moves.</strong> RMSE itself swings by about ±0.03 from split to split because the test punts change, but the gaps
            between models stay under 0.001 (about 0.1% of RMSE). The p-values move a lot: the p-value for "dome beats quadratic" runs
            from under 1% to about 80% across the middle 90% of seeds.
          </p>
          <p>
            <strong>Is our winner robust?</strong> Mostly. The decision rule picks the quadratic in {pct(r.chosen_share["Quadratic"], 0)} of
            splits, more than either alternative. But the dome term is a genuine near-tie: it has the lowest RMSE in{" "}
            {pct(r.lowest_rmse_share["Quadratic + dome"], 0)} of splits and clears 5% in {pct(r.sig_share["Quadratic + dome beats Quadratic (p<5%)"], 0)}.
            Fit on all 2021–25 punts, the dome coefficient is −0.054 points (p &lt; 0.1%). It isn't the kicking: indoor punts went slightly
            farther and were returned slightly less (3.9 vs 4.1 yards, not a significant difference). The gap sits in the expected-points
            model itself, which uses roof type as an input and expects offenses indoors to score a little more from the same spot. With a
            sample this size a real but tiny effect can be significant in-sample and still not pay its way out of sample.
          </p>
          <p>
            <strong>Does the choice matter?</strong> Barely. Across the {model.sensitivity["Quadratic + dome"].n} punter-seasons with 30+ punts,
            2021–26, punt EPA per punt under the quadratic and quadratic + dome baselines correlates{" "}
            {fmt(model.sensitivity["Quadratic + dome"].spearman, 3)} (rank) and moves by {fmt(model.sensitivity["Quadratic + dome"].mean_abs, 3)}{" "}
            on average (at most {fmt(model.sensitivity["Quadratic + dome"].max_abs, 3)}, for punters who play most games indoors). Under the
            cubic: {fmt(model.sensitivity["Cubic"].spearman, 3)} and {fmt(model.sensitivity["Cubic"].mean_abs, 3)}. To be fair to indoor
            punters anyway, the leaderboard shows a{" "}
            <Link className="link" to="/leaderboard?sort=epaDome&dir=desc">
              roof-adjusted column
            </Link>{" "}
            next to the official one.
          </p>
        </div>
        <div className="panel p-4">
          <Legend
            items={[
              { label: "Cubic beats quadratic", color: C.blue, shape: "rect" },
              { label: "Quadratic + dome beats quadratic", color: C.orange, shape: "rect" },
            ]}
          />
          <div style={{ height: 300 }} role="img" aria-label="Histogram of model-test p-values over 1,000 random splits">
<div aria-hidden="true" style={{ height: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hist} margin={{ top: 8, right: 10, bottom: 30, left: 18 }} barGap={1}>
                <CartesianGrid stroke={C.grid} vertical={false} />
                <XAxis dataKey="lo" tickFormatter={(v) => `${Math.round(v * 100)}%`} type="category" tick={tick} axisLine={axisLine} tickLine={false} label={xLabel("Model-test p-value (5-point bins)")} interval={4} />
                <YAxis tick={tick} axisLine={axisLine} tickLine={false} label={yLabel("Number of splits")} width={56} />
                <Tooltip
                  cursor={{ fill: "rgba(0,0,0,0.04)" }}
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <TipBox
                        title={`p between ${(payload[0].payload as { bin: string }).bin}`}
                        rows={[
                          { k: "splits, cubic", v: String(payload[0].payload.cubic), color: C.blue },
                          { k: "splits, dome", v: String(payload[0].payload.dome), color: C.orange },
                        ]}
                      />
                    ) : null
                  }
                />
                <Bar dataKey="cubic" fill={C.blue} maxBarSize={10} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="dome" fill={C.orange} maxBarSize={10} radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
</div>
          </div>
          <p className="mt-1 text-[13px] text-ink-2">
            Distribution of p-values over {r.n_splits.toLocaleString()} splits. A model that was truly no better would give a flat histogram; both
            pile up somewhat near zero, the dome model more so.
          </p>
        </div>
      </div>
    </div>
  );
}

function BlockTable({ b }: { b: ModelBlock }) {
  const sci = (v: number) => (v < 0 ? "\u2212" : "") + (Math.abs(v) < 0.001 && v !== 0 ? Math.abs(v).toFixed(8) : Math.abs(v).toFixed(6));
  return (
    <table className="panel text-[14.5px]">
      <thead>
        <tr className="border-b border-rule text-ink-2">
          <th className="px-3 py-2 text-left font-semibold">Term</th>
          <th className="px-3 py-2 text-right font-semibold">Coefficient</th>
          <th className="px-3 py-2 text-right font-semibold">Std error</th>
          <th className="px-3 py-2 text-right font-semibold">p-value</th>
        </tr>
      </thead>
      <tbody>
        {b.names.map((n, i) => (
          <tr key={n} className="border-b border-rule/70">
            <td className="px-3 py-2">{n === "Constant" ? "Constant (b0)" : n === "yfog" ? "yfog (b1)" : n === "yfog^2" ? "yfog² (b2)" : n === "yfog^3" ? "yfog³ (b3)" : "dome (b3)"}</td>
            <td className="num px-3 py-2 text-right">{sci(b.coef[i])}</td>
            <td className="num px-3 py-2 text-right">{sci(b.se[i])}</td>
            <td className="num px-3 py-2 text-right">{pval(b.p[i])}</td>
          </tr>
        ))}
        {b.scalars.map((s) => (
          <tr key={s.label} className="border-b border-rule/70 last:border-0">
            <td className="px-3 py-2">{s.label}</td>
            <td className="num px-3 py-2 text-right">{s.label.includes("obs") ? s.value.toLocaleString() : s.value.toFixed(4)}</td>
            <td />
            <td />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function FinalModel() {
  const { model } = useData();
  const [b0, b1, b2] = model.coef;
  const data = model.curve.filter((c) => c.n >= 10);
  return (
    <div>
      <H2>Step 3: the baseline, refit on 2021–2025</H2>
      <div className="prose-p text-[16px]">
        <p>
          The chosen quadratic, refit with the course regression skill on all {model.final_n.toLocaleString()} punts from the five complete
          seasons that count toward punt EPA (regular season and playoffs; 2026 not used). This is b(yfog), the average ep_end of a punt
          launched from yfog yards from the punting team's own goal line:
        </p>
        <p className="num rounded-md bg-white px-4 py-3 text-[17px]">
          b(yfog) = {b0 < 0 ? "\u2212" : ""}
          {Math.abs(b0).toFixed(4)} + {b1.toFixed(5)} × yfog − {Math.abs(b2).toFixed(7)} × yfog²
        </p>
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-[auto_1fr]">
        <div>
          <H3 className="mt-0">Output block</H3>
          <div className="overflow-x-auto">
            <BlockTable b={model.final} />
          </div>
          <div className="mt-3 text-[13px] text-ink-2">The regression skill's own text block (6 decimals):</div>
          <div className="codeblock mt-1">{model.final.text}</div>
        </div>
        <div className="panel p-4">
          <Legend
            items={[
              { label: "Average ep_end of punts from that yard line (2021–25)", color: C.blue },
              { label: "Fitted b(yfog), quadratic", color: C.ink, shape: "line" },
            ]}
          />
          <div style={{ height: 360 }} role="img" aria-label="Chart: average ep_end by yard line with the fitted quadratic baseline">
<div aria-hidden="true" style={{ height: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 16, bottom: 30, left: 18 }}>
                <CartesianGrid stroke={C.grid} />
                <XAxis dataKey="yfog" type="number" domain={[0, 70]} ticks={[0, 10, 20, 30, 40, 50, 60, 70]} tick={tick} axisLine={axisLine} tickLine={false} label={xLabel("yfog: yards from own goal line at the snap")} />
                <YAxis domain={[-3, 0.5]} ticks={[-3, -2.5, -2, -1.5, -1, -0.5, 0, 0.5]} tickFormatter={(v) => signed(v, 1)} tick={tick} axisLine={axisLine} tickLine={false} label={yLabel("ep_end (punting team's view)")} width={62} />
                <ReferenceLine y={0} stroke={C.axis} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof data)[0];
                    return (
                      <TipBox
                        title={`From the ${spot(d.yfog)} (${d.n} punts)`}
                        rows={[
                          { k: "average ep_end", v: d.mean != null ? signed(d.mean, 3) : "–", color: C.blue },
                          { k: "fitted b(yfog)", v: signed(d.b, 3), color: C.ink },
                          { k: "cubic", v: signed(d.cubic, 3) },
                        ]}
                      />
                    );
                  }}
                />
                <Scatter dataKey="mean" fill={C.blue} fillOpacity={0.75} isAnimationActive={false} />
                <Line dataKey="b" stroke={C.ink} strokeWidth={2} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
</div>
          </div>
          <p className="mt-1 text-[13px] text-ink-2">Yard lines with at least 10 punts. Dots are raw averages; the curve is the fitted baseline.</p>
        </div>
      </div>
      <H3 className="mt-10">For reference: all three candidates fit on 2021–2025</H3>
      <div className="grid max-w-[760px] gap-3">
        {Object.entries(model.final_all_models).map(([k, b]) => (
          <div key={k}>
            <div className="mb-1 text-[14px] font-semibold">{k}</div>
            <div className="codeblock">{b.text}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 max-w-[80ch] text-[14px] text-ink-2">
        In-sample R² rises with every added term (quadratic 0.3869, quadratic + dome 0.3878, cubic 0.3882), which is why in-sample fit can't choose between them. The cubic and
        dome terms are "significant" in sample with 10,852 punts, yet neither improves prediction reliably out of sample (previous tab).
      </p>
    </div>
  );
}

function Calibration() {
  const { model } = useData();
  const rows = model.calibration;
  const within = rows.filter((r) => Math.abs(r.actual - r.pred) <= r.err2se).length;
  const maxDev = Math.max(...rows.map((r) => Math.abs(r.actual - r.pred)));
  const data = rows.map((r) => ({ ...r, err: r.err2se }));
  const base = import.meta.env.BASE_URL || "/";
  return (
    <div>
      <H2>Step 4: does the baseline mean what it says?</H2>
      <p className="max-w-[72ch] text-[16px]">
        In-sample check of the 2021–25 fit with the course calibration skill: the {model.final_n.toLocaleString()} punts are sorted by their
        predicted b(yfog) and split into 10 equal-count bins. Each dot is one bin: mean predicted against mean actual ep_end, with ±2 standard
        error bars. A calibrated model sits on the 45° line.
      </p>
      <div className="mt-5 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="panel p-4">
          <Legend
            items={[
              { label: "Bin of punts (mean ± 2 SE)", color: C.blue },
              { label: "45° line: perfect calibration", color: C.ink2, shape: "line" },
            ]}
          />
          <div style={{ height: 420 }} role="img" aria-label="Calibration plot: ten bins of mean predicted against mean actual ep_end, close to the 45-degree line">
<div aria-hidden="true" style={{ height: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 16, bottom: 30, left: 18 }}>
                <CartesianGrid stroke={C.grid} />
                <XAxis dataKey="pred" type="number" domain={[-2.25, 0]} ticks={[-2, -1.5, -1, -0.5, 0]} tickFormatter={(v) => signed(v, 1)} tick={tick} axisLine={axisLine} tickLine={false} label={xLabel("Mean predicted ep_end in bin")} />
                <YAxis dataKey="actual" type="number" domain={[-2.25, 0]} ticks={[-2, -1.5, -1, -0.5, 0]} tickFormatter={(v) => signed(v, 1)} tick={tick} axisLine={axisLine} tickLine={false} label={yLabel("Mean actual ep_end in bin")} width={62} />
                <ReferenceLine segment={[{ x: -2.25, y: -2.25 }, { x: 0, y: 0 }]} stroke={C.ink2} strokeDasharray="6 4" strokeWidth={1.5} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof data)[0];
                    return (
                      <TipBox
                        title={`Bin ${d.bin} (${d.n.toLocaleString()} punts)`}
                        rows={[
                          { k: "mean predicted", v: signed(d.pred, 3) },
                          { k: "mean actual", v: signed(d.actual, 3) },
                          { k: "± 2 SE", v: fmt(d.err2se, 3) },
                          { k: "actual − predicted", v: signed(d.actual - d.pred, 3) },
                        ]}
                      />
                    );
                  }}
                />
                <Scatter dataKey="actual" fill={C.blue} isAnimationActive={false}>
                  <ErrorBar dataKey="err" direction="y" width={5} stroke={C.blue} strokeWidth={1.5} />
                </Scatter>
              </ComposedChart>
            </ResponsiveContainer>
</div>
          </div>
        </div>
        <div>
          <SortableTable
            rows={rows}
            rowKey={(r) => r.bin}
            maxHeight="none"
            columns={[
              { key: "bin", label: "Bin (predicted range)", value: (r) => r.pred, defaultDir: "asc", render: (r) => <span className="text-[13px]">{r.bin}</span> },
              { key: "n", label: "Punts", align: "right", value: (r) => r.n, render: (r) => r.n.toLocaleString() },
              { key: "p", label: "Avg predicted", align: "right", value: (r) => r.pred, render: (r) => signed(r.pred, 3) },
              { key: "a", label: "Avg actual", align: "right", value: (r) => r.actual, render: (r) => signed(r.actual, 3) },
              { key: "e", label: "± 2 SE", align: "right", value: (r) => r.err2se, render: (r) => fmt(r.err2se, 3) },
              { key: "gap", label: "Gap", align: "right", tip: "Actual minus predicted. Inside ± 2 SE means the bin is consistent with a well-calibrated baseline.", value: (r) => Math.abs(r.actual - r.pred), render: (r) => <span className={Math.abs(r.actual - r.pred) > r.err2se ? "font-semibold" : undefined}>{signed(r.actual - r.pred, 3)}</span> },
            ]}
          />
          <div className="prose-p mt-4 text-[15.5px]">
            <p>
              <strong>Verdict: well calibrated.</strong> {within} of 10 bins sit within two standard errors of the line, and the largest gap is{" "}
              {fmt(maxDev, 3)} points per punt. The three bins just outside trace a faint S-shape: actual results run a little below the curve
              for punts from around the own 25 and from beyond midfield, and a little above it around the own 40. A cubic would absorb
              that, but the model test shows that gain doesn't survive out of
              sample. A calibration check in sample is a minimum bar; the model test was the real one.
            </p>
          </div>
        </div>
      </div>
      <H3 className="mt-10">The same plot as drawn by the course calibration skill (matplotlib)</H3>
      <img src={`${base}data/calibration_skill.png`} alt="Calibration plot drawn by the course calibration skill: ten bins close to the 45-degree line" className="panel w-full max-w-[460px] p-2" />
    </div>
  );
}

function EspnCheck() {
  const { espn, punts } = useData();
  const rows = usePunterSeasons("R");
  const [onlyDiff, setOnlyDiff] = useState<"all" | "diff">("all");
  const site = useMemo(() => new Map(rows.map((r) => [`${r.season}|${r.pid}`, r])), [rows]);
  const table = useMemo(() => {
    return espn
      .map((e) => {
        const s = site.get(`${e.season}|${e.pid}`)!;
        const g = roundTo(s.gross, 1), n = roundTo(s.net, 1);
        const dP = s.punts - e.punts, dG = roundTo(g - e.avg, 1), dN = roundTo(n - e.net_avg, 1);
        return { key: `${e.season}|${e.pid}`, season: e.season, name: e.name, team: e.team, sPunts: s.punts, ePunts: e.punts, dP, sG: g, eG: e.avg, dG, sN: n, eN: e.net_avg, dN, rawG: s.gross, max: Math.max(Math.abs(dP), Math.abs(dG), Math.abs(dN)) };
      })
      .sort((a, b) => b.max - a.max || Math.abs(b.dN) - Math.abs(a.dN) || a.season - b.season);
  }, [espn, site]);
  // evidence for the 2026 return-yard lag: our own return yards cut at week 10
  const wk10 = useMemo(() => {
    let match = 0, total = 0;
    for (const e of espn.filter((x) => x.season === 2026)) {
      const r = punts.filter((p) => p.st === "R" && p.season === 2026 && p.pid === e.pid && !p.blk && p.week <= 10).reduce((a, p) => a + p.rety, 0);
      total++;
      if (r === e.rety) match++;
    }
    return { match, total };
  }, [espn, punts]);
  const nonzero = table.filter((r) => r.max > 0);
  const ties = nonzero.filter((r) => r.dG !== 0);
  const lag = nonzero.filter((r) => r.season === 2026 && r.dN !== 0);
  const other = nonzero.filter((r) => !ties.includes(r) && !lag.includes(r));
  const D = ({ v }: { v: number }) => <span className={v !== 0 ? "font-semibold text-bad-ink" : "text-ink-2"}>{v === 0 ? "0.0" : signed(v, 1)}</span>;
  const cols: Column<(typeof table)[0]>[] = [
    { key: "season", label: "Season", value: (r) => r.season, render: (r) => (r.season === 2026 ? "2026*" : r.season) },
    { key: "name", label: "Punter (ESPN)", value: (r) => r.name },
    { key: "team", label: "Team", value: (r) => r.team },
    { key: "sPunts", label: "Punts, site", align: "right", value: (r) => r.sPunts },
    { key: "ePunts", label: "Punts, ESPN", align: "right", value: (r) => r.ePunts },
    { key: "dP", label: "Diff", align: "right", value: (r) => Math.abs(r.dP), render: (r) => <span className={r.dP ? "font-semibold text-bad-ink" : "text-ink-2"}>{r.dP}</span> },
    { key: "sG", label: "Gross, site", align: "right", value: (r) => r.sG, render: (r) => r.sG.toFixed(1) },
    { key: "eG", label: "Gross, ESPN", align: "right", value: (r) => r.eG, render: (r) => r.eG.toFixed(1) },
    { key: "dG", label: "Diff", align: "right", value: (r) => Math.abs(r.dG), render: (r) => <D v={r.dG} /> },
    { key: "sN", label: "Net, site", align: "right", value: (r) => r.sN, render: (r) => r.sN.toFixed(1) },
    { key: "eN", label: "Net, ESPN", align: "right", value: (r) => r.eN, render: (r) => r.eN.toFixed(1) },
    { key: "dN", label: "Diff", align: "right", value: (r) => Math.abs(r.dN), render: (r) => <D v={r.dN} /> },
  ];
  return (
    <div>
      <H2>ESPN data check: every regular-season punter-season, 2021–2026</H2>
      <p className="max-w-[80ch] text-[16px]">
        The site's columns are computed live, in your browser, by the same function that builds the leaderboard. The ESPN columns are the
        published numbers, loaded as constants. Sorted with the largest absolute difference first. Differences are site minus ESPN, on values
        rounded to one decimal as published.
      </p>
      <div className="my-4 flex flex-wrap items-center gap-4">
        <Segmented
          label="Rows"
          value={onlyDiff}
          onChange={setOnlyDiff}
          options={[
            { value: "all", label: `All ${table.length} rows` },
            { value: "diff", label: `Only the ${nonzero.length} with a difference` },
          ]}
        />
        <span className="text-[14px] text-ink-2">
          Punts match on {table.filter((r) => r.dP === 0).length} of {table.length}; gross on {table.filter((r) => r.dG === 0).length}; net on{" "}
          {table.filter((r) => r.dN === 0).length}.
        </span>
      </div>
      <SortableTable rows={onlyDiff === "all" ? table : nonzero} columns={cols} rowKey={(r) => r.key} maxHeight={520} caption="ESPN reconciliation" />
      <p className="mt-2 text-[13px] text-ink-2">* 2026 is a partial season (weeks 1–12) in both sources.</p>

      <H3 className="mt-8">Every non-zero difference, explained</H3>
      <div className="space-y-4">
        <Note>
          <strong>Net average, {lag.length} punters in 2026 (left alone; ESPN's numbers are stale).</strong> ESPN's 2026 punts, yards and
          touchbacks run through week 12, but its return yards stop at week 10. Proof: if we cut our own return yards at week 10, they match
          ESPN's exactly for {wk10.match} of {wk10.total} punters in 2026. ESPN's net average therefore mixes 12 weeks of punts with 10 weeks of
          returns and is too high for anyone whose punts were returned in weeks 11–12. Our net average uses all 12 weeks.
        </Note>
        <Note>
          <strong>Gross average, {ties.length} rows, +0.1 each (left alone; rounding).</strong>{" "}
          {ties.map((t, i) => (
            <span key={t.key}>
              {t.name} {t.season} ({fmt(t.rawG, 3)}){i < ties.length - 1 ? ", " : ""}
            </span>
          ))}
          . Each true average lands exactly on a half (e.g. 2,901 yards ÷ 60 punts = 48.35). We round halves up; ESPN rounds these down. Punts
          and yards match exactly.
        </Note>
        {other.length > 0 && (
          <Note tone="pylon">
            <strong>Other differences ({other.length}).</strong> {other.map((o) => `${o.name} ${o.season}`).join(", ")}.
          </Note>
        )}
        <Note tone="turf">
          <strong>Fixed before this table (so they now show zero).</strong> Three net averages were 0.3–0.5 yards low (Tommy Townsend 2021, AJ
          Cole 2022, Jordan Stout 2022) because the punt file still flagged a touchback on plays where the touchback was overturned on replay.
          We cleared those three flags. A fourth problem, a +5 return-yard error on a nullified Blake Gillikin return in 2022, was too small to
          move his net average but is fixed too. Details on the next tab.
        </Note>
        <Note>
          <strong>What had to be right for the rest to match:</strong> regular season only (the punt file includes playoffs), one row per
          punter ID (a punter who changed teams is one ESPN row), punts = attempts − blocks, gross excludes blocked punts, net includes them,
          and touchbacks charged 20 yards. Punter IDs were matched to ESPN names by season, last name, first initial and team; all 235 ESPN
          rows matched exactly one punter, and every punter in the punt file appears in ESPN.
        </Note>
      </div>
    </div>
  );
}

function Fixes() {
  const { model } = useData();
  const ex = model.exclusions;
  const treat: Record<string, [string, string]> = {
    change_of_poss: ["Ordinary punt, including blocks", "Included"],
    ret_td: ["Return touchdown against", "Included: a real, if rare, cost of the punt"],
    safety_against: ["Safety against the punting team (3 blocks, 1 deflection)", "Included"],
    replay_flag: ["Labeled 'negated by penalty'", "Included: the play text shows no penalty, ESPN counts it, and ep_end matches the described result"],
    retained: ["Kicking team kept the ball (muff recovered)", "Excluded from punt EPA: the returner's mistake, worth about 4 points of luck each"],
    pos_td: ["Kicking team scored after a muff", "Excluded, same reason"],
    safety_for: ["Safety after the returner fumbled", "Excluded, same reason"],
    end_of_half: ["Punt that ended the half", "Excluded from punt EPA: ep_end is set to 0 when the half ends, which says nothing about the kick"],
  };
  return (
    <div>
      <H2>Data fixes</H2>
      <p className="max-w-[80ch] text-[16px]">
        Ten rows of the punt file were corrected before anything was computed. Each was found by a consistency check, not by eye: touchback flags
        against the play text, return yards against the published totals, ep_end against every comparable punt, and the next-play link against
        the game clock.
      </p>
      <div className="mt-4">
        <SortableTable
          rows={model.fixes}
          rowKey={(r) => `${r.row}${r.field}`}
          maxHeight="none"
          columns={[
            { key: "game", label: "Game", value: (r) => r.game, render: (r) => r.game },
            { key: "punter", label: "Punter", value: (r) => r.punter, render: (r) => r.punter },
            { key: "field", label: "Field", value: (r) => r.field, render: (r) => <code>{r.field}</code> },
            { key: "old", label: "Was", align: "right", render: (r) => (typeof r.old === "number" ? signed(r.old, 2).replace("+", "") : r.old) },
            { key: "new", label: "Now", align: "right", render: (r) => (typeof r.new === "number" ? signed(r.new, 2).replace("+", "") : r.new) },
            { key: "why", label: "Why", render: (r) => <span className="text-[13.5px]">{r.why}</span> },
          ]}
        />
      </div>
      <H2 className="mt-10">How each kind of punt is treated</H2>
      <SortableTable
        rows={Object.entries(treat).map(([k, [m, t]], i) => ({ k, m, t, i, n: ex[k] ?? 0, inc: !t.startsWith("Excluded") }))}
        rowKey={(r) => r.k}
        maxHeight="none"
        caption="How each kind of punt is treated"
        columns={[
          { key: "k", label: "end_flag (after fixes)", value: (r) => r.i, defaultDir: "asc", render: (r) => <code>{r.k}</code> },
          { key: "m", label: "Meaning", render: (r) => r.m },
          { key: "n", label: "Punts", align: "right", value: (r) => r.n, render: (r) => r.n.toLocaleString() },
          { key: "t", label: "In punt EPA and the baseline fit?", value: (r) => (r.inc ? 0 : 1), defaultDir: "asc", render: (r) => r.t },
        ]}
      />
      <p className="mt-3 max-w-[80ch] text-[14px] text-ink-2">
        Every punt, excluded or not, still counts in the traditional stats (punts, gross, net, in-20, touchbacks), because the NFL and ESPN count
        them. The baseline is fit on the same punts the metric scores, so an average punt scores exactly zero. Sensitivity: counting muff
        recoveries would change punter-season punt EPA by {fmt(model.sensitivity["Including muffs recovered"].mean_abs, 3)} per punt on
        average (rank correlation {fmt(model.sensitivity["Including muffs recovered"].spearman, 2)} with our version), and by as much as{" "}
        {fmt(model.sensitivity["Including muffs recovered"].max_abs, 2)} for a punter with several in one season.
      </p>
    </div>
  );
}
