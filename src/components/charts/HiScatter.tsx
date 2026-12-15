import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import type { ReactNode } from "react";
import { C, Legend, TipBox, axisLine, niceTicks, tick, xLabel, yLabel } from "./kit";

export interface Pt {
  id: string;
  x: number;
  y: number;
  label: string;
  focus?: boolean;
  extra?: { k: string; v: string }[];
}

/** Scatter with one highlighted group (orange) against everyone else (blue). */
export function HiScatter({
  data,
  xTitle,
  yTitle,
  xFmt = (v) => String(v),
  yFmt = (v) => String(v),
  height = 380,
  focusLabel,
  othersLabel = "Other punters",
  diagonal = false,
  zeroX = false,
  zeroY = false,
  onPick,
  note,
}: {
  data: Pt[];
  xTitle: string;
  yTitle: string;
  xFmt?: (v: number) => string;
  yFmt?: (v: number) => string;
  height?: number;
  focusLabel?: string;
  othersLabel?: string;
  diagonal?: boolean;
  zeroX?: boolean;
  zeroY?: boolean;
  onPick?: (p: Pt) => void;
  note?: ReactNode;
}) {
  const xs = data.map((d) => d.x), ys = data.map((d) => d.y);
  let xr = niceTicks(Math.min(...xs), Math.max(...xs));
  let yr = niceTicks(Math.min(...ys), Math.max(...ys));
  if (diagonal) {
    const lo = Math.min(xr.domain[0], yr.domain[0]), hi = Math.max(xr.domain[1], yr.domain[1]);
    xr = yr = niceTicks(lo, hi);
  }
  const focus = data.filter((d) => d.focus), rest = data.filter((d) => !d.focus);
  return (
    <div>
      <Legend
        items={[
          { label: othersLabel, color: C.blue },
          ...(focus.length ? [{ label: focusLabel ?? focus[0].label, color: C.orange }] : []),
          ...(diagonal ? [{ label: "Equal on both axes", color: C.ink2, shape: "line" as const }] : []),
        ]}
      />
      <div style={{ height }} role="img" aria-label={`Scatter chart: ${yTitle} against ${xTitle}`}>
        <div aria-hidden="true" style={{ height: "100%" }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 18, bottom: 30, left: 18 }}>
            <CartesianGrid stroke={C.grid} />
            <XAxis type="number" dataKey="x" domain={xr.domain} ticks={xr.ticks} tickFormatter={xFmt} tick={tick} axisLine={axisLine} tickLine={false} label={xLabel(xTitle)} />
            <YAxis type="number" dataKey="y" domain={yr.domain} ticks={yr.ticks} tickFormatter={yFmt} tick={tick} axisLine={axisLine} tickLine={false} label={yLabel(yTitle)} width={62} />
            <ZAxis range={[70, 70]} />
            {zeroX && <ReferenceLine x={0} stroke={C.axis} />}
            {zeroY && <ReferenceLine y={0} stroke={C.axis} />}
            {diagonal && (
              <ReferenceLine
                segment={[
                  { x: xr.domain[0], y: xr.domain[0] },
                  { x: xr.domain[1], y: xr.domain[1] },
                ]}
                stroke={C.ink2}
                strokeDasharray="6 4"
                strokeWidth={1.5}
              />
            )}
            <Tooltip
              cursor={false}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as Pt;
                return (
                  <TipBox
                    title={p.label}
                    rows={[
                      { k: xTitle, v: xFmt(p.x) },
                      { k: yTitle, v: yFmt(p.y) },
                      ...(p.extra ?? []).map((e) => ({ k: e.k, v: e.v })),
                    ]}
                  />
                );
              }}
            />
            <Scatter data={rest} fill={C.blue} fillOpacity={0.75} stroke="#fff" strokeWidth={2} onClick={(p) => onPick?.(p as unknown as Pt)} isAnimationActive={false} />
            {focus.length > 0 && (
              <Scatter data={focus} fill={C.orange} stroke="#fff" strokeWidth={2} onClick={(p) => onPick?.(p as unknown as Pt)} isAnimationActive={false} />
            )}
          </ScatterChart>
        </ResponsiveContainer>
        </div>
      </div>
      {note && <p className="mt-1 text-[13px] text-ink-2">{note}</p>}
    </div>
  );
}
