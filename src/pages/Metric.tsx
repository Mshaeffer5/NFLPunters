import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useData } from "@/lib/data";
import { PageHead, H2, H3, Note } from "@/components/ui";
import { Field, FieldKey } from "@/components/Field";
import { C, Legend, TipBox, axisLine, tick, xLabel, yLabel } from "@/components/charts/kit";
import { fmt, pval, signed } from "@/lib/format";
import { useBaseline } from "./Home";

export default function Metric() {
  const { punts, demo } = useData();
  const b = useBaseline();
  const ex = punts.find((p) => p.gid === "2025_22_SEA_NE" && p.team === "SEA" && p.yfog === 41)!;
  const hh = demo.hero.find((h) => h.yfog === ex.yfog);
  const avgOpp = hh?.opp_mean ?? 20;
  const t = demo.togo;
  return (
    <div>
      <PageHead title="The metric, in plain English">
        Written for a general manager or a fan. No formulas; one real punt as the example.
      </PageHead>

      <div className="grid gap-10 lg:grid-cols-[1fr_1fr]">
        <div className="prose-p text-[16.5px]">
          <H2>What punt EPA measures</H2>
          <p>
            A punt has one job: leave the other team in the worst possible spot. Football analysts already have a way to say how good a spot is,{" "}
            <em>expected points</em>: how many points, on average, the team with the ball goes on to net from that down, distance and field
            position. A first down at your own 2 is worth less than nothing; a first down at midfield is worth about two points.
          </p>
          <p>
            <strong>Punt EPA</strong> (expected points added) asks: compared with the average NFL punt from the same spot, how many points did
            this punt save or cost? Average punts score zero. A punt that pins the opponent deep scores positive. A shank, a long return or a
            block scores negative. Add up a season of punts and you get the points a punter saved or cost his team compared with an average
            punter kicking from the same places.
          </p>
          <p>
            The benchmark comes from every punt in 2021–25. For each launch spot we estimated the average result; the{" "}
            <Link className="link" to="/validation">
              validation pages
            </Link>{" "}
            show how that curve was chosen and tested.
          </p>
        </div>
        <div>
          <H2>One punt, start to finish</H2>
          <div className="panel p-4">
            <p className="text-[15px]">
              Super Bowl LX, fourth quarter, 10:55 left. Seattle punts from its own {ex.yfog}.
            </p>
            <div className="mt-3">
              <Field
                vh={24}
                ariaLabel="Dickson punt from the Seattle 41 downed at the New England 4, compared with the average punt from there"
                punts={[
                  { from: ex.yfog, land: ex.yfog + (hh?.gross ?? 45), end: 100 - avgOpp, color: "#9aa19c", label: "Average" },
                  { from: ex.yfog, land: 100 - (ex.opp_own ?? 4), end: 100 - (ex.opp_own ?? 4), label: "Dickson" },
                ]}
              />
              <FieldKey />
            </div>
            <ol className="mt-3 space-y-2 text-[15px]">
              <li>
                <strong>The average punt from the Seattle 41</strong> leaves New England around its own {Math.round(avgOpp)}. That's worth{" "}
                <span className="num">{signed(b(ex.yfog), 2)}</span> expected points to Seattle (negative because New England has the ball).
              </li>
              <li>
                <strong>Michael Dickson's punt</strong> went 55 yards and was downed at the New England 4. A first down at your own 4 is a bad
                place to be, so Seattle's expected points were <span className="num">{signed(ex.ep_end, 2)}</span>.
              </li>
              <li>
                <strong>The difference is the punt's value:</strong> <span className="num font-semibold">{signed(ex.epa, 2)}</span> points, almost
                a full point from one kick that the box score records as "55 yards".
              </li>
            </ol>
          </div>
        </div>
      </div>

      <H2 className="mt-14">Why the average punt from the same spot, not the usual EPA</H2>
      <div className="grid gap-10 lg:grid-cols-[1fr_1fr]">
        <div className="prose-p text-[16.5px]">
          <p>
            The standard EPA compares the punt with the situation <em>before the snap</em>: fourth-and-1 at your own 30 is a valuable situation
            to give up (you could have gone for it), fourth-and-20 is not. So the standard EPA charges a punter more for punting on 4th-and-1,
            even when the kick is identical. That's a verdict on the coach's decision to punt, not on the punter.
          </p>
          <p>
            Punt EPA starts from where the ball is snapped and ignores down and distance, because the punter can't change them. The chart shows
            the difference on {t.n.toLocaleString()} punts from a team's own 25–35. Standard EPA is {fmt(Math.abs(t.diff_raw), 2)} points worse
            on 4th-and-1 or 2 than on 4th-and-10+ (p {pval(t.p_raw)}). Punt EPA isn't worse at all.
          </p>
          <p className="text-[15px] text-ink-2">
            It is actually {fmt(t.diff_punt, 2)} better (p = {pval(t.p_punt)}). On 4th-and-short the receiving team often leaves its defense on
            the field to guard against a fake, so fewer punts get returned. That is a real effect of the situation on the result, and the one
            place our benchmark could be refined.
          </p>
        </div>
        <div className="panel p-4">
          <Legend
            items={[
              { label: "Standard play EPA (judges the decision)", color: C.gray, shape: "rect" },
              { label: "Punt EPA (judges the kick)", color: C.blue, shape: "rect" },
            ]}
          />
          <div style={{ height: 320 }} role="img" aria-label="Bar chart: standard play EPA and punt EPA by yards to go on fourth down">
<div aria-hidden="true" style={{ height: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={t.rows} margin={{ top: 8, right: 10, bottom: 30, left: 18 }} barGap={2}>
                <CartesianGrid stroke={C.grid} vertical={false} />
                <XAxis dataKey="togo" tick={tick} axisLine={axisLine} tickLine={false} label={xLabel("Yards to go on fourth down")} />
                <YAxis domain={[-0.4, 0.2]} ticks={[-0.4, -0.3, -0.2, -0.1, 0, 0.1, 0.2]} tickFormatter={(v) => signed(v, 1)} tick={tick} axisLine={axisLine} tickLine={false} label={yLabel("Average EPA per punt")} width={62} />
                <ReferenceLine y={0} stroke={C.axis} />
                <Tooltip
                  cursor={{ fill: "rgba(0,0,0,0.04)" }}
                  content={({ active, payload, label }) =>
                    active && payload?.length ? (
                      <TipBox
                        title={`4th and ${label} (${(payload[0].payload as { n: number }).n} punts)`}
                        rows={[
                          { k: "standard EPA", v: signed(payload[0].payload.raw, 3), color: C.gray },
                          { k: "punt EPA", v: signed(payload[0].payload.punt, 3), color: C.blue },
                        ]}
                      />
                    ) : null
                  }
                />
                <Bar dataKey="raw" fill={C.gray} maxBarSize={24} radius={[0, 0, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="punt" fill={C.blue} maxBarSize={24} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
</div>
          </div>
          <p className="mt-1 text-[13px] text-ink-2">Punts from a team's own 25 to 35, 2021–25, all games. Same punts in both bars.</p>
        </div>
      </div>

      <H2 className="mt-14">Is it better than gross and net average?</H2>
      <div className="prose-p text-[16.5px]">
        <p>Yes, for the question a team actually cares about, which is points. Four things the traditional stats get wrong:</p>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>
            <strong>Gross average ignores everything after the kick.</strong> Returns, return touchdowns and blocks don't appear in it. Across
            punter-seasons, gross average correlates only {fmt(demo.corr.gross, 2)} with punt EPA.
          </li>
          <li>
            <strong>Net average undercharges blocks.</strong> It scores a block as one zero-yard punt, about 42 yards worse than an average
            punt, which is roughly 2 points of field position. A block actually costs 3.6 points on average against an average punt from the
            same spot, because the opponent gets the ball near the goal line and sometimes scores on the play.
          </li>
          <li>
            <strong>Neither knows where the punt started.</strong> A 38-yard net from the opponent's 40 that's downed at the 2 is a great punt.
            A 38-yard net from your own 10 is a poor one. Net average calls them equal.
          </li>
          <li>
            <strong>Touchbacks are charged a flat 20 yards.</strong> That's harsh on punters who are trying to pin from midfield, where a
            touchback is often the price of attempting a great punt.
          </li>
        </ul>
        <p className="mt-4">
          Net average gets much closer (correlation {fmt(demo.corr.net, 2)} with punt EPA), because it subtracts returns and because expected
          points rise almost in a straight line with field position (about 0.05 points per yard everywhere between the 10s). What it misses
          is where the punt started, the full cost of blocks and return touchdowns, and the clock.
        </p>
      </div>
      <H3 className="mt-8">What punt EPA does not fix</H3>
      <Note>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>It grades the whole punting unit. Returns depend on the coverage team, blocks on protection and the snapper.</li>
          <li>
            One season is noisy: only about 40% of the spread between punters in a season is skill (
            <Link className="link" to="/skill?tab=shrink">
              details
            </Link>
            ). Use the shrunk estimates for decisions.
          </li>
          <li>
            Muffs recovered by the kicking team are left out, because they are the returner's mistake. Including them would credit the punter with about 4
            points each time, entirely by luck.
          </li>
          <li>Expected points come from the public nflfastR model, so its quirks (end-of-half clock effects, for example) carry over.</li>
        </ul>
      </Note>
    </div>
  );
}
