import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useData } from "@/lib/data";
import { usePunterSeasons } from "@/lib/hooks";
import { PageHead, SubTabs, H2 } from "@/components/ui";
import { fmt, ordinal, pct } from "@/lib/format";
import { TERMS } from "@/lib/terms";

export default function About() {
  return (
    <div>
      <PageHead title="About this site">Purpose, findings, every judgment call we made, and where the data comes from.</PageHead>
      <SubTabs
        tabs={[
          { id: "purpose", label: "Purpose and findings", content: <Purpose /> },
          { id: "edge", label: "Edge cases", content: <Edge /> },
          { id: "problems", label: "Data problems", content: <Problems /> },
          { id: "glossary", label: "Glossary", content: <Glossary /> },
          { id: "sources", label: "Sources and methods", content: <Sources /> },
        ]}
      />
    </div>
  );
}

function Purpose() {
  const { skill, kickers, demo, names } = useData();
  const rows = usePunterSeasons("R");
  const wh = useMemo(() => {
    const pid = Object.keys(names).find((k) => names[k] === "Daniel Whelan");
    const q = rows.filter((r) => r.season === 2025 && r.punts >= 30);
    const me = q.find((r) => r.pid === pid);
    if (!me) return null;
    const rk = (f: (r: (typeof q)[0]) => number) => [...q].sort((a, b) => f(b) - f(a)).findIndex((r) => r.pid === pid) + 1;
    return { gross: rk((r) => r.gross), net: rk((r) => r.net), epa: rk((r) => r.epa) };
  }, [rows, names]);
  return (
    <div className="prose-p text-[16.5px]">
      <H2>Purpose and audience</H2>
      <p>
        Punters are judged by gross and net average, two numbers that disagree often and measure distance rather than value. This site
        measures every NFL punt from 2021 through week 12 of 2026 in points, by where it left the opponent, and uses that to answer three
        questions: how good was a given punting season (the Ryan Stonehouse question), whom should a team want going forward (the trade
        question), and what a good punter is worth (the value question).
      </p>
      <p>
        It is written for NFL fans and writers who want a better punting stat, for front-office staff weighing a punter decision, and for
        fellow students checking the method. The validation pages are for a data-science reviewer.
      </p>
      <H2>The metric in one line</H2>
      <p>
        <strong>Punt EPA</strong>: the expected points a punt added compared with the average NFL punt from the same line of scrimmage.
        Positive is better than average. <Link className="link" to="/metric">Full explanation</Link>.
      </p>
      <H2>Main findings</H2>
      <ol className="list-decimal space-y-3 pl-5">
        <li>
          <strong>Gross average is a poor guide to a punter's value.</strong> It correlates {fmt(demo.corr.gross, 2)} with punt EPA across
          punter-seasons. Ryan Stonehouse's 2024 had the third-best gross average and the worst punt EPA in the league, because of
          return yards, a return touchdown and two blocks, one of them run back for a touchdown.
          {wh && (
            <>
              {" "}
              A milder case is Daniel Whelan's 2025: {ordinal(wh.gross)} in gross average, {ordinal(wh.net)} in net and {ordinal(wh.epa)} in punt
              EPA, a good season but not an elite one.
            </>
          )}
        </li>
        <li>
          <strong>A single punting season is mostly noise.</strong> Only about {pct(skill.reliability_65, 0)} of the spread between punters
          in a full season is skill. Last season alone predicted 2026 worse than assuming every punter is average; a career average shrunk
          toward the league did best. Our top three for a trade: {skill.top3.map((t) => t.name).join(", ")}.
        </li>
        <li>
          <strong>A great punter is worth about 7 points a season, 0.2 wins.</strong> That's roughly what a great field-goal kicker adds, and
          the punter's value is the more repeatable of the two (year-to-year r = {fmt(skill.yty.epa.r, 2)} against {fmt(kickers.yty_r, 2)}).
        </li>
      </ol>
    </div>
  );
}

function Edge() {
  const { model, skill } = useData();
  const ex = model.exclusions;
  const items: [string, string][] = [
    [
      "Muffs recovered by the kicking team (end_flag retained, plus pos_td and safety_for)",
      `Excluded from punt EPA and from the baseline fit (${(ex.retained ?? 0) + (ex.pos_td ?? 0) + (ex.safety_for ?? 0)} punts in 2021–2026). Each is worth about +4 points to the punter, and nearly all of it is the returner's mistake, so one muff can move a season average by 0.05–0.07. They still count in punts, gross and net, as in the official stats, and the leaderboard shows them in a "Muffs kept" column. Counting them instead changes punter-season punt EPA by ${fmt(model.sensitivity["Including muffs recovered"].mean_abs, 3)} per punt on average.`,
    ],
    [
      "Five punts mislabeled as retained",
      "Their next-play columns point to a play earlier in the game, so the label is wrong. Reclassified as ordinary punts and included; their ep_end was already correct.",
    ],
    [
      "Blocked punts",
      `Included in punt EPA (a block is a real cost of the punting unit) and in net average, excluded from gross average, following the NFL. The breakdown shows blocks as their own component so a reader can set them aside, since they depend on protection.`,
    ],
    ["Return touchdowns", `Included (${ex.ret_td} punts, about −4.8 points each against an average punt). Coverage is part of punting.`],
    [
      "Punts that ended a half",
      `Excluded from punt EPA and the fit (${ex.end_of_half} punts): the model sets their ep_end to 0 when time runs out, which says nothing about the kick. Kept in traditional stats.`,
    ],
    [
      "Punt labeled 'negated by penalty' (replay_flag)",
      "One punt (Ty Long, LAC, 2021 week 8). The play text shows no penalty, ESPN counts the punt, and its ep_end matches the described result, so we treat it as an ordinary punt.",
    ],
    [
      "Playoff games",
      "Kept out of the leaderboards, the ESPN check and the skill estimates, all of which are regular season. Included in the baseline fit (they are NFL punts from known spots), in the great-games table (that's where Dickson's Super Bowl lives) and in punter profiles as separate rows.",
    ],
    [
      "Punters who played for two teams in a season",
      "Grouped by punter ID, never by name, so each punter-season is one row. The team column lists both teams in the order he played for them (e.g. 2025 Cameron Johnston, BUF / NYG).",
    ],
    [
      "Minimum punts",
      `${skill.min_full} punts for any ranking in a full season, 20 for 2026, scaled to its 12 weeks (30 × 43/65 ≈ 20), and 100 for a career. Punters under the minimum still appear when you tick "Include punters under…", greyed out and unranked. The skill estimates use punter-seasons with ${skill.min_full}+ punts to estimate noise and skill, then shrink every punter, so short careers are handled by the math rather than a cutoff.`,
    ],
    ["2026", "A partial season (weeks 1–12), marked wherever it appears. Not used to fit the baseline or the skill spread, which makes it a clean out-of-sample test."],
    [
      "Non-punters who punted",
      "Kickers and backups who punted a handful of times appear in the punter directory but never meet a ranking minimum.",
    ],
    [
      "Indoor punters",
      `Indoor = roof dome or closed, as the recipe says; open retractable roofs count as outdoors. The expected-points model behind ep_end takes roof type as an input and rates the same field position about ${fmt(Math.abs(model.final_all_models["Quadratic + dome"].coef[3]), 2)} points lower indoors, so official punt EPA charges indoor punters for their stadium. The quadratic baseline stays official because the dome term did not pass the out-of-sample test, but the leaderboard adds a roof-adjusted column scored against the quadratic + dome baseline, plus each punter's indoor share.`,
    ],
    [
      "Career rows",
      "The leaderboard's Career option pools every regular-season punt from 2021 through week 12 of 2026 for each punter, with the same code as the season rows. Ranked careers need 100 punts, about a season and a half.",
    ],
  ];
  return (
    <div>
      <H2>How each special case is handled, and why</H2>
      <dl className="divide-y divide-rule border-y border-rule">
        {items.map(([k, v]) => (
          <div key={k} className="grid gap-2 py-4 md:grid-cols-[300px_1fr]">
            <dt className="font-semibold">{k}</dt>
            <dd className="max-w-[78ch] text-ink-2">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Problems() {
  return (
    <div className="prose-p text-[16.5px]">
      <H2>Data problems we found, and what we did</H2>
      <p>
        Every check below was run in code against the whole file. The punt file reconciles exactly with ESPN on punts, yards, blocks,
        inside-20s and longest punt for all 235 punter-seasons once the problems are handled.
      </p>
      <ol className="mt-4 list-decimal space-y-3 pl-5">
        <li>
          <strong>Overturned touchbacks still flagged (3 punts): fixed.</strong> When a touchback was reversed on replay the flag stayed at 1,
          which cut three punters' net averages by 0.3–0.5 yards.
        </li>
        <li>
          <strong>A sign-flipped ep_end (1 punt): fixed.</strong> A Brad Robbins punt in 2023 that left Pittsburgh at its own 45 had ep_end
          +1.84; every comparable punt is near −1.86. On its own it would have added 3.7 points to his season.
        </li>
        <li>
          <strong>Five punts labeled "retained" that weren't: fixed.</strong> Their next-play columns describe a play earlier in the game.
        </li>
        <li>
          <strong>A +5 return-yard error (1 punt): fixed.</strong> A nullified Rams return against New Orleans in 2022 had +5 return yards
          instead of 0.
        </li>
        <li>
          <strong>ESPN's 2026 return yards stop at week 10: left alone.</strong> This one is in the reference file, not ours. It makes ESPN's
          2026 net averages too high for 27 punters (see the <Link className="link" to="/validation?tab=espn">ESPN check</Link>).
        </li>
        <li>
          <strong>ESPN lists 0 games played for nine 2021 punter-seasons: ignored.</strong> We never use games played.
        </li>
        <li>
          <strong>ESPN rounds exact halves down: left alone.</strong> Three gross averages that are exactly x.x5 differ by 0.1.
        </li>
        <li>
          <strong>Muffed-punt kick distances run to the recovery spot,</strong> not the catch point, so some kick distances differ from the
          yard line in the play text. This is the official convention and matches ESPN's yards, so we left it.
        </li>
        <li>
          <strong>Minor and ignored:</strong> the surface field has both "grass" and "grass " (trailing space); a 2026 Braden Mann punt of −2
          yards after a fumbled snap; a Thomas Morstead punt off a teammate's back in 2022 recorded as −1 yards and not blocked (ESPN agrees).
          None affects a metric.
        </li>
      </ol>
      <p className="mt-4">
        The full list of corrected rows, with before and after values, is on the{" "}
        <Link className="link" to="/validation?tab=fixes">
          data fixes tab
        </Link>
        .
      </p>
    </div>
  );
}

function Glossary() {
  const extra: [string, string][] = [
    ["Expected points (EP)", "Points the team with the ball can expect to net from a down, distance and field position, on average, from the public nflfastR model. From the punting team's view, a punt usually leaves EP negative because the opponent has the ball."],
    ["ep_end", "EP of the situation a punt produced, from the punting team's view."],
    ["b(yfog)", "The baseline: the average ep_end of NFL punts launched from yfog yards from the punting team's own goal line (fitted quadratic)."],
    ["yfog", "Yards from own goal line at the snap: 100 minus the distance to the opponent's goal."],
    ["Standard play EPA", "ep_end minus the EP before the snap. Judges the decision to punt as much as the punt."],
    ["Shrinkage", "Pulling a punter's average toward the league average in proportion to how noisy it is (normal-normal Bayes update)."],
    ["σ_d (punt-to-punt noise)", "How much single punts vary around a punter's own average."],
    ["σ₀ (spread of true skill)", "How much punters' true per-punt values vary across the league."],
    ["RMSE", "Root mean squared error of a prediction; lower is better."],
  ];
  const t: [string, string][] = [
    ["Punts", TERMS.punts],
    ["Gross average", TERMS.gross],
    ["Net average", TERMS.net],
    ["In-20", TERMS.in20],
    ["Touchback (TB)", TERMS.tb],
    ["Punt EPA per punt", TERMS.epa],
    ["Points vs avg", TERMS.epaTot],
    ["Distance & placement", TERMS.leg],
    ["Returns & coverage", TERMS.ret],
    ["Blocks", TERMS.blkc],
    ["Other", TERMS.ctx],
    ["Muffs kept", TERMS.kept],
    ["Ret TD", TERMS.retTD],
    ["Inside-10 rate", TERMS.in10],
    ["± range (leaderboard)", TERMS.range],
    ["Skill estimate", TERMS.skill],
    ["Roof-adjusted punt EPA", TERMS.dome],
    ["Indoors", TERMS.indoor],
  ];
  return (
    <dl className="divide-y divide-rule border-y border-rule">
      {[...t, ...extra].map(([k, v]) => (
        <div key={k} className="grid gap-2 py-3 md:grid-cols-[240px_1fr]">
          <dt className="font-semibold">{k}</dt>
          <dd className="max-w-[78ch] text-ink-2">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Sources() {
  const { model, kickers } = useData();
  return (
    <div className="prose-p text-[16.5px]">
      <H2>Data</H2>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <strong>Every punt, 2021–2026 (week 12):</strong> the course file <code>nfl_punt_2021_2026.txt</code>, 12,361 punts, regular season
          and playoffs, with expected points from the public nflfastR model (version of November 28, 2026).
        </li>
        <li>
          <strong>Official punter-season statistics:</strong> the course file <code>espn_punting_2021_2026.txt</code>, scraped from ESPN,
          regular season only.
        </li>
        <li>
          <strong>Field-goal attempts, 2021–25</strong> (for the kicker comparison): nflverse play-by-play built with nflfastR,{" "}
          <a className="link" href="https://github.com/nflverse/nflverse-data/releases/tag/pbp" target="_blank" rel="noreferrer">
            github.com/nflverse/nflverse-data
          </a>{" "}
          ({kickers.n_fg.toLocaleString()} regular-season attempts).
        </li>
        <li>
          <strong>Game results, 2021–25</strong> (for points per win): nflverse game data,{" "}
          <a className="link" href="https://github.com/nflverse/nfldata" target="_blank" rel="noreferrer">
            github.com/nflverse/nfldata
          </a>
          .
        </li>
        <li>
          Background on the motivating examples: Nashville Post,{" "}
          <a className="link" href="https://www.nashvillepost.com/sports/football/titans-will-not-re-sign-punter-ryan-stonehouse/article_db70c976-feb5-11ef-9ad7-1bbf7c633521.html" target="_blank" rel="noreferrer">
            "Titans will not re-sign punter Ryan Stonehouse"
          </a>{" "}
          (March 2025); Yahoo Sports on{" "}
          <a className="link" href="https://sports.yahoo.com/articles/packers-p-daniel-whelan-shatters-144428278.html" target="_blank" rel="noreferrer">
            Daniel Whelan's records
          </a>{" "}
          (January 2026) and{" "}
          <a className="link" href="https://sports.yahoo.com/articles/seahawks-michael-dickson-memorable-punting-082256464.html" target="_blank" rel="noreferrer">
            Michael Dickson in Super Bowl LX
          </a>{" "}
          (February 2026).
        </li>
      </ul>
      <H2>Methods</H2>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          All modeling ran offline in Python using the four provided course skills, unchanged: <strong>regression</strong> (the three
          baseline candidates, the final b(yfog), the points-per-win and field-goal fits), <strong>model_test</strong> (the out-of-sample
          comparison with seed {model.seed} and 1,000 repeated splits, and the 2026 prediction test), <strong>calibration</strong> (the binned
          calibration table and plot) and <strong>bayes</strong> (the shrunk career estimates).
        </li>
        <li>
          In the browser, the leaderboard, punter pages, game table and ESPN check are computed from the per-punt data by one shared function.
          The shrinkage calculator and the two-punter significance test run on the course skills' TypeScript ports (bayes and the regression
          skill's t-distribution).
        </li>
        <li>
          The split of punt EPA into distance & placement, returns, blocks and other uses a smoothed curve of ep_end against the opponent's
          starting yard line to value the spot where each punt was fielded or died, before and after the return. Each part is measured against
          its own average at the same launch spot, so the parts add up exactly to punt EPA.
        </li>
      </ul>
    </div>
  );
}
