import { Link } from "react-router-dom";
import { useData } from "@/lib/data";
import { PageHead, H2, H3, Note } from "@/components/ui";
import { SortableTable } from "@/components/SortableTable";
import { fmt, signed } from "@/lib/format";

export default function Value() {
  const { skill, kickers: k } = useData();
  const v = skill.value;
  const ppw = k.wins.points_per_win;
  const tiers = [
    { name: "Above average", desc: "top quarter", z: v.above_avg.z, epa: v.above_avg.epa, pts: v.above_avg.pts, kpts: k.above_avg },
    { name: "Very good", desc: "top 10%", z: v.very_good.z, epa: v.very_good.epa, pts: v.very_good.pts, kpts: k.very_good },
    { name: "Great", desc: "top 5%", z: v.great.z, epa: v.great.epa, pts: v.great.pts, kpts: k.great },
  ];
  const tierRows = [
    { order: 0, name: "Average (the benchmark)", desc: "", epa: 0, pts: 0, best: false },
    ...tiers.map((t, i) => ({ order: i + 1, name: t.name, desc: t.desc, epa: t.epa, pts: t.pts, best: false })),
    { order: 4, name: `Best available now: ${v.best_now.name}`, desc: "shrunk estimate", epa: v.best_now.epa, pts: v.best_now.pts, best: true },
  ];
  const compare = [
    { m: "Noise per kick (σ_d)", p: v.sigma_d, k: k.sigma_d, d: 3 },
    { m: "Spread of true skill per kick (σ₀)", p: v.sigma0, k: k.sigma0, d: 3 },
    { m: "Kicks per team-season", p: v.punts_per_season, k: k.att_per_team, d: 1 },
    { m: "Above average (top quarter), points per season", p: tiers[0].pts, k: k.above_avg, d: 1, sign: true },
    { m: "Great (top 5%), points per season", p: tiers[2].pts, k: k.great, d: 1, sign: true },
    { m: "Year-to-year correlation of the season value", p: skill.yty.epa.r, k: k.yty_r, d: 2 },
  ].map((r, i) => ({ ...r, order: i }));
  const step = "grid gap-3 border-t border-rule py-5 md:grid-cols-[48px_1fr]";
  return (
    <div>
      <PageHead title="What is a punter worth?">
        About 3 points a season for an above-average punter and 7 for a great one, compared with an average punter. That's 0.1 to 0.2 wins.
        Here is the arithmetic, one step at a time.
      </PageHead>

      <SortableTable
        rows={tierRows}
        rowKey={(r) => r.name}
        maxHeight="none"
        highlight={(r) => r.best}
        caption="What a punter is worth, by skill level"
        columns={[
          {
            key: "name",
            label: "Punter",
            value: (r) => r.order,
            defaultDir: "asc",
            render: (r) => (
              <span>
                <span className="font-medium">{r.name}</span> {r.desc && <span className="text-ink-2">({r.desc})</span>}
              </span>
            ),
          },
          { key: "epa", label: "True skill, per punt", align: "right", value: (r) => r.epa, render: (r) => (r.order === 0 ? "0.000" : signed(r.epa, 3)) },
          { key: "pts", label: "Points per season", align: "right", value: (r) => r.pts, render: (r) => <span className="font-semibold">{r.order === 0 ? "0.0" : signed(r.pts, 1)}</span> },
          { key: "wins", label: "Wins per season", align: "right", value: (r) => r.pts / ppw, render: (r) => (r.order === 0 ? "0.00" : signed(r.pts / ppw, 2)) },
        ]}
      />

      <H2 className="mt-12">How we got there</H2>
      <ol className="max-w-[860px]">
        <li className={step}>
          <span className="display-md text-[28px] text-turf">1</span>
          <div className="prose-p">
            <p>
              <strong>Start from true skill, not last season's leaderboard.</strong> Season averages of punt EPA vary across punters with a
              standard deviation of {fmt(v.obs_sd_season_mean, 3)} points per punt, but most of that is noise. Subtracting the noise leaves a
              spread of true skill of <strong>{fmt(v.sigma0, 3)}</strong> per punt (
              <Link className="link" to="/skill?tab=shrink">
                how
              </Link>
              ).
            </p>
          </div>
        </li>
        <li className={step}>
          <span className="display-md text-[28px] text-turf">2</span>
          <div className="prose-p">
            <p>
              <strong>Place the tiers on that spread.</strong> Treating true skill as normally distributed around the average punter, the top
              quarter starts {fmt(tiers[0].z, 2)} standard deviations above average, the top 10% at {fmt(tiers[1].z, 2)}, the top 5% at{" "}
              {fmt(tiers[2].z, 2)}. Multiplying by {fmt(v.sigma0, 3)} gives {signed(tiers[0].epa, 3)}, {signed(tiers[1].epa, 3)} and{" "}
              {signed(tiers[2].epa, 3)} points per punt.
            </p>
          </div>
        </li>
        <li className={step}>
          <span className="display-md text-[28px] text-turf">3</span>
          <div className="prose-p">
            <p>
              <strong>Multiply by a season of punts.</strong> NFL teams punted {fmt(v.punts_per_season, 1)} times per regular season on average
              in 2021–25. {signed(tiers[0].epa, 3)} × {fmt(v.punts_per_season, 1)} = <strong>{signed(tiers[0].pts, 1)} points</strong> for
              an above-average punter; {signed(tiers[2].epa, 3)} × {fmt(v.punts_per_season, 1)} = <strong>{signed(tiers[2].pts, 1)}</strong>{" "}
              for a great one.
            </p>
          </div>
        </li>
        <li className={step}>
          <span className="display-md text-[28px] text-turf">4</span>
          <div className="prose-p">
            <p>
              <strong>Convert points to wins.</strong> Regressing team wins on point differential across {k.wins.n} team-seasons (2021–25,
              nflverse game results) gives {fmt(k.wins.coef[1], 4)} wins per point (R² = {fmt(k.wins.r2, 2)}), or one win per{" "}
              <strong>{fmt(ppw, 1)} points</strong>. So an above-average punter is worth about {fmt(tiers[0].pts / ppw, 2)} wins a season and a
              great one about {fmt(tiers[2].pts / ppw, 2)}.
            </p>
          </div>
        </li>
      </ol>

      <Note tone="pylon">
        <strong>Why not use the best season on the leaderboard?</strong> The best single season in 2021–25 was {v.obs_best_season.name}'s{" "}
        {v.obs_best_season.season}: {signed(v.obs_best_season.tot, 1)} points. The worst was {v.obs_worst_season.name}'s{" "}
        {v.obs_worst_season.season}: {signed(v.obs_worst_season.tot, 1)}. Those extremes are about twice the true-skill gaps above, because the
        leaderboard's extremes are the punters who were both good (or bad) and lucky (or unlucky). Paying for a leaderboard season means
        paying for luck that won't repeat.
      </Note>

      <H2 className="mt-12">In perspective: the field-goal kicker</H2>
      <p className="max-w-[72ch] text-[16px]">
        A kicker's misses cost about three points at once: a made field goal averaged {signed(k.epa_made, 2)} expected points in 2021–25 and a
        miss {signed(k.epa_miss, 2)}. A punter's edge comes a fraction of a point at a time. Running the kicker through the same steps:
        field-goal EPA per attempt, {k.n_fg.toLocaleString()} regular-season attempts 2021–25, {fmt(k.att_per_team, 1)} attempts per team-season.
      </p>
      <div className="mt-5">
        <SortableTable
          rows={compare}
          rowKey={(r) => r.m}
          maxHeight="none"
          caption="Punter and field-goal kicker compared"
          columns={[
            { key: "m", label: "Measure", value: (r) => r.order, defaultDir: "asc", render: (r) => r.m },
            { key: "p", label: "Punter", align: "right", value: (r) => r.p, render: (r) => (r.sign ? signed(r.p, r.d) : fmt(r.p, r.d)) },
            { key: "k", label: "Kicker (field goals)", align: "right", value: (r) => r.k, render: (r) => (r.sign ? signed(r.k, r.d) : fmt(r.k, r.d)) },
            {
              key: "ratio",
              label: "Kicker ÷ punter",
              align: "right",
              tip: "How many times larger the kicker's figure is. Sort by it to see where the two jobs differ most.",
              value: (r) => r.k / r.p,
              render: (r) => `${fmt(r.k / r.p, 2)}×`,
            },
          ]}
        />
      </div>
      <div className="prose-p mt-5 text-[16px]">
        <p>
          On paper a great kicker and a great punter are worth about the same, 7–8 points a season. The kicker gets there with fewer, bigger
          swings: each kick is much noisier, but true skill spreads twice as far per kick. The difference that matters for a front office is
          the last row. In 2021–25 a punter's season value carried over to the next season (r = {fmt(skill.yty.epa.r, 2)}), while a kicker's
          field-goal value barely did (r = {fmt(k.yty_r, 2)} over {k.yty_n} pairs). With so few attempts per season, a kicker's year is mostly
          noise, and our skill spread for kickers is likely an upper bound.
        </p>
        <p className="text-[14px] text-ink-2">
          Kicker numbers use nflfastR expected points from the nflverse public play-by-play (regular season, 2021–25, field-goal attempts only;
          extra points excluded). Points per win use nflverse game results. See{" "}
          <Link className="link" to="/about?tab=sources">
            sources
          </Link>
          .
        </p>
      </div>
      <H3 className="mt-8">What this leaves out</H3>
      <ul className="list-disc space-y-1 pl-5 text-[15.5px] text-ink-2">
        <li>Cost. Punters are cheap, so even 0.1 wins can be good value per dollar.</li>
        <li>Holding for field goals, kickoffs, fakes and directional punting for game plans, none of which punt EPA measures.</li>
        <li>That some of a punter's value runs through his coverage and protection units, which a new team would not bring with him.</li>
      </ul>
    </div>
  );
}
