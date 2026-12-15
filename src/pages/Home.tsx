import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useData } from "@/lib/data";
import { usePunterSeasons } from "@/lib/hooks";
import { Field, FieldKey } from "@/components/Field";
import { fmt, ordinal, signed, spot, plural } from "@/lib/format";
import { Tip } from "@/components/ui";
import { TERMS } from "@/lib/terms";

/** EP (punting team's view) when the opponent takes over at its own `own` yard line — smoothed from the data. */
export function useOppEP() {
  const { model } = useData();
  const c = model.V_coef;
  return (own: number) => {
    const y = Math.min(99, Math.max(1, 100 - own));
    return c[0] + c[1] * y + c[2] * y * y + c[3] * y * y * y;
  };
}

export function useBaseline() {
  const { model } = useData();
  const [b0, b1, b2] = model.coef;
  return (yfog: number) => b0 + b1 * yfog + b2 * yfog * yfog;
}

export function findPid(names: Record<string, string>, full: string) {
  return Object.keys(names).find((k) => names[k] === full) ?? "";
}

function rankIn(rows: { key: string }[], key: string) {
  return rows.findIndex((r) => r.key === key) + 1;
}

export default function Home() {
  const { demo, names, skill, kickers } = useData();
  const seasons = usePunterSeasons("R");
  const b = useBaseline();
  const V = useOppEP();
  const [yfog, setYfog] = useState(25);
  const h = demo.hero.find((r) => r.yfog === yfog)!;
  const avgOpp = h.opp_mean ?? 30;
  const pinned = V(10) - b(yfog);
  const returned = V(Math.min(avgOpp + 20, 60)) - b(yfog);

  const sh = useMemo(() => {
    const pid = findPid(names, "Ryan Stonehouse");
    const q = seasons.filter((r) => r.season === 2024 && r.punts >= 30);
    const me = q.find((r) => r.pid === pid)!;
    const byG = [...q].sort((a, c) => c.gross - a.gross);
    const byN = [...q].sort((a, c) => c.net - a.net);
    const byE = [...q].sort((a, c) => c.epa - a.epa);
    return { pid, me, n: q.length, rg: rankIn(byG, me.key), rn: rankIn(byN, me.key), re: rankIn(byE, me.key) };
  }, [seasons, names]);

  const wh = useMemo(() => {
    const pid = findPid(names, "Daniel Whelan");
    const q = seasons.filter((r) => r.season === 2025 && r.punts >= 30);
    const me = q.find((r) => r.pid === pid);
    if (!me) return null;
    const byG = [...q].sort((a, c) => c.gross - a.gross);
    const byE = [...q].sort((a, c) => c.epa - a.epa);
    return { rg: rankIn(byG, me.key), re: rankIn(byE, me.key) };
  }, [seasons, names]);

  const worst = useMemo(() => {
    const full = seasons.filter((r) => r.season <= 2025 && r.punts >= 30).sort((a, c) => a.epaTot - c.epaTot).slice(0, 12);
    const tally = { leg: 0, ret: 0, blkc: 0 };
    for (const r of full) {
      const parts: [keyof typeof tally, number][] = [["leg", r.leg], ["ret", r.ret], ["blkc", r.blkc]];
      parts.sort((a, c) => a[1] - c[1]);
      tally[parts[0][0]]++;
    }
    return { n: full.length, ...tally, strongLeg: full.filter((r) => r.leg > 0).length };
  }, [seasons]);
  const v = skill.value;
  const ppw = kickers.wins.points_per_win;

  return (
    <div>
      <section className="grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:items-end">
        <div>
          <h1 className="display text-[52px] sm:text-[72px]">A 50-yard punt can still cost his team points.</h1>
          <p className="mt-5 max-w-[60ch] text-[18px] text-ink-2">
            Punt Value scores every NFL punt from 2021 through week 12 of 2026 by where it left the opponent, compared with the average NFL
            punt from the same spot. It is for fans, writers and front offices who want to know which punters actually help their team, and by
            how much.
          </p>
        </div>
        <div className="panel p-4">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="los" className="text-[15px] font-semibold">
              Punt from the {spot(yfog)}
            </label>
            <span className="text-[13px] text-ink-2">{h.n.toLocaleString()} punts from here, 2021–25</span>
          </div>
          <input
            id="los"
            type="range"
            min={10}
            max={60}
            value={yfog}
            onChange={(e) => setYfog(Number(e.target.value))}
            className="mt-2 h-7 w-full accent-[#2D6A4D]"
          />
          <div className="mt-3">
            <Field
              vh={22}
              ariaLabel={`Average punt from the ${spot(yfog)} leaves the opponent at its own ${Math.round(avgOpp)}`}
              punts={[{ from: yfog, land: yfog + h.gross, end: 100 - avgOpp }]}
            />
            <FieldKey />
          </div>
          <p className="mt-3 text-[15px]">
            The average punt from here travels {fmt(h.gross, 0)} yards and the opponent starts around its own {Math.round(avgOpp)}. That leaves
            the punting team at <strong className="num">{signed(b(yfog), 2)}</strong> expected points. It's the benchmark every punt from this spot
            is measured against.
          </p>
          <p className="mt-2 text-[15px] text-ink-2">
            Pin the opponent at its own 10 instead and the punt is worth <strong className="num text-ink">{signed(pinned, 2)}</strong> points.
            Give up a 20-yard return and it costs <strong className="num text-ink">{signed(returned, 2)}</strong>.
          </p>
        </div>
      </section>

      <section className="mt-16">
        <h2 className="display-md text-[32px]">Three questions this site answers</h2>
        <div className="mt-6 divide-y divide-rule border-y border-rule">
          <article className="grid gap-4 py-7 md:grid-cols-[260px_1fr]">
            <h3 className="display-md text-[24px]">Was Ryan Stonehouse's 2024 a great season?</h3>
            <div className="prose-p text-[16px]">
              <p>
                No. His {fmt(sh.me.gross, 1)}-yard gross average was {ordinal(sh.rg)} of {sh.n} qualified punters, but his net average ranked{" "}
                {ordinal(sh.rn)} and his <Tip label={TERMS.epa}>punt EPA</Tip> ranked {ordinal(sh.re)}: last in the league. His punts cost
                Tennessee <strong>{fmt(Math.abs(sh.me.epaTot), 1)} points</strong> compared with an average punter kicking from the same spots.
              </p>
              <p>
                The leg was real. Distance and placement were worth {signed(sh.me.leg * sh.me.nMetric, 1)} points. But returns took{" "}
                {signed(sh.me.ret * sh.me.nMetric, 1)} ({sh.me.rety} return yards and {plural(sh.me.retTD, "return touchdown")}), and his{" "}
                {sh.me.blk} blocked punts{sh.me.blkTD ? ` (${sh.me.blkTD === 1 ? "one" : sh.me.blkTD} returned for a touchdown)` : ""} took another{" "}
                {signed(sh.me.blkc * sh.me.nMetric, 1)}.
              </p>
              <p className="flex flex-wrap gap-x-5 gap-y-1">
                <Link className="link" to={`/leaderboard?season=2024&sort=gross&dir=desc&hl=${sh.pid}`}>
                  2024 sorted by gross average
                </Link>
                <Link className="link" to={`/leaderboard?season=2024&sort=epa&dir=desc&hl=${sh.pid}`}>
                  2024 sorted by punt EPA
                </Link>
                <Link className="link" to="/stories?tab=stonehouse">
                  The full breakdown
                </Link>
              </p>
            </div>
          </article>

          <article className="grid gap-4 py-7 md:grid-cols-[260px_1fr]">
            <h3 className="display-md text-[24px]">If you could trade for any punter, who?</h3>
            <div className="prose-p text-[16px]">
              <p>
                {skill.top3.map((t, i) => (
                  <span key={t.pid}>
                    <strong>{t.name}</strong> ({t.team26}){i === 0 ? ", " : i === 1 ? " and " : "."}
                  </span>
                ))}{" "}
                These are the best expected punters going forward. The answer rests on every regular-season punt from 2021 through week 12 of
                2026, with each punter's average pulled toward the league average in proportion to how little of it we can trust.
              </p>
              <p>
                One season of punting is only about {fmt(skill.reliability_65 * 100, 0)}% skill. In the one real test we have, a punter's
                2021–25 track record predicted his 2026 better than his 2025 season did. Cooke is top three in every window we tried; the third
                spot is close.
              </p>
              <p>
                <Link className="link" to="/skill">
                  Skill, luck and the full trade board
                </Link>
              </p>
            </div>
          </article>

          <article className="grid gap-4 py-7 md:grid-cols-[260px_1fr]">
            <h3 className="display-md text-[24px]">What is a punter worth?</h3>
            <div className="prose-p text-[16px]">
              <p>
                Over a {fmt(v.punts_per_season, 0)}-punt season, an above-average punter (top quarter of true skill) adds about{" "}
                <strong>{fmt(v.above_avg.pts, 1)} points</strong> compared with an average one, and a great one (top 5%) about{" "}
                <strong>{fmt(v.great.pts, 1)} points</strong>. At {fmt(ppw, 0)} points per win, that's {fmt(v.above_avg.pts / ppw, 2)} and{" "}
                {fmt(v.great.pts / ppw, 2)} wins a season, about what a great field-goal kicker adds.
              </p>
              <p>
                <Link className="link" to="/value">
                  How we got there
                </Link>
              </p>
            </div>
          </article>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="display-md text-[32px]">What we found</h2>
        <ul className="mt-5 grid gap-6 md:grid-cols-3">
          <li>
            <h3 className="text-[17px] font-semibold">Gross average measures the leg, not the punt</h3>
            <p className="mt-1.5 text-ink-2">
              Across punter-seasons, gross average and punt EPA correlate at only {fmt(demo.corr.gross, 2)}. Net average does better (
              {fmt(demo.corr.net, 2)}), but it can't tell a 40-yard net from your own 10 from one that pins the opponent at its 2, and it
              undercharges blocks.
              {wh && (
                <>
                  {" "}
                  Daniel Whelan's record-setting 2025 was {ordinal(wh.rg)} in gross average and {ordinal(wh.re)} in punt EPA.{" "}
                  <Link className="link" to="/stories?tab=whelan">
                    Why
                  </Link>
                </>
              )}
            </p>
          </li>
          <li>
            <h3 className="text-[17px] font-semibold">One season is mostly luck</h3>
            <p className="mt-1.5 text-ink-2">
              A punter's punt EPA in one season correlates {fmt(skill.yty.epa.r, 2)} with the next. Predicting 2026 from 2025 alone did worse
              than assuming everyone is average; a shrunk career average did best.
            </p>
          </li>
          <li>
            <h3 className="text-[17px] font-semibold">Most bad seasons are lost on returns</h3>
            <p className="mt-1.5 text-ink-2">
              In the {worst.n} worst punter-seasons of 2021–25, returns were the biggest drain {worst.ret} times, distance and placement{" "}
              {worst.leg} times, blocks {worst.blkc}. {worst.strongLeg} of the {worst.n} had an above-average leg. Gross average sees none of
              the returns.{" "}
              <Link className="link" to="/stories">
                See the stories
              </Link>
            </p>
          </li>
        </ul>
      </section>
    </div>
  );
}
