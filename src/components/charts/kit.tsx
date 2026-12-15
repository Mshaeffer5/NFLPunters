import type { ReactNode } from "react";

/** Shared chart chrome (dataviz reference palette): recessive grid/axes, secondary-ink text. */
export const C = {
  blue: "#257de0",
  orange: "#f47230",
  aqua: "#00b894",
  red: "#ec4647",
  gray: "#9aa19c",
  grid: "#e7e7e7",
  axis: "#c2c2c2",
  ink2: "#666666",
  ink: "#191919",
};

export const tick = { fill: C.ink2, fontSize: 13 };
export const axisLine = { stroke: C.axis };

export function xLabel(value: string) {
  return { value, position: "insideBottom" as const, offset: -14, fill: C.ink2, fontSize: 13.5 };
}
export function yLabel(value: string) {
  return { value, angle: -90, position: "insideLeft" as const, offset: 4, fill: C.ink2, fontSize: 13.5, style: { textAnchor: "middle" } };
}

/** Tooltip card: value leads, label follows. */
export function TipBox({ title, rows }: { title?: ReactNode; rows: { k: ReactNode; v: ReactNode; color?: string }[] }) {
  return (
    <div className="rounded-md border border-rule bg-white px-3 py-2 text-[13px] shadow-md">
      {title && <div className="mb-1 font-semibold text-ink">{title}</div>}
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          {r.color && <span className="inline-block h-[2px] w-3" style={{ background: r.color }} />}
          <span className="num font-semibold text-ink">{r.v}</span>
          <span className="text-ink-2">{r.k}</span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: ReactNode; color: string; shape?: "dot" | "line" | "rect" }[] }) {
  return (
    <div className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-2">
      {items.map((it, i) => (
        <span key={i} className="inline-flex items-center gap-1.5">
          {it.shape === "line" ? (
            <span className="inline-block h-[2px] w-4" style={{ background: it.color }} />
          ) : it.shape === "rect" ? (
            <span className="inline-block h-2.5 w-3 rounded-[2px]" style={{ background: it.color }} />
          ) : (
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: it.color }} />
          )}
          {it.label}
        </span>
      ))}
    </div>
  );
}

/** Nice round domain + ticks for a numeric range. */
export function niceTicks(min: number, max: number, target = 6) {
  const span = max - min || 1;
  const raw = span / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const steps = [1, 2, 2.5, 5, 10].map((s) => s * pow);
  const step = steps.find((s) => s >= raw) ?? steps[steps.length - 1];
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v / step) * step);
  return { domain: [lo, hi] as [number, number], ticks, step };
}

/**
 * Horizontal diverging bars from a zero baseline (HTML, so labels never clip).
 * Blue = adds points, red = costs points.
 */
export function DivergingBars({
  rows,
  unit = "",
  d = 1,
  max,
}: {
  rows: { label: ReactNode; value: number; strong?: boolean; note?: ReactNode }[];
  unit?: string;
  d?: number;
  max?: number;
}) {
  const m = max ?? Math.max(...rows.map((r) => Math.abs(r.value))) * 1.1;
  return (
    <div className="space-y-2.5" role="list">
      {rows.map((r, i) => {
        const w = (Math.abs(r.value) / m) * 36; // leave room beside the longest bar for its label
        const pos = r.value >= 0;
        const txt = `${pos ? "+" : "−"}${Math.abs(r.value).toFixed(d)}${unit}`;
        return (
          <div key={i} role="listitem" className="grid items-center gap-x-3 sm:grid-cols-[minmax(120px,190px)_1fr]">
            <div className={r.strong ? "font-semibold" : "text-[15px]"}>
              {r.label}
              {r.note && <div className="text-[12.5px] font-normal text-ink-2">{r.note}</div>}
            </div>
            <div className="relative h-7">
              <div className="absolute left-1/2 top-0 h-full w-px bg-[#c2c2c2]" />
              <div
                className="absolute top-1.5 h-4"
                style={{
                  left: pos ? "50%" : `${50 - w}%`,
                  width: `${w}%`,
                  background: pos ? C.blue : C.red,
                  borderRadius: pos ? "0 4px 4px 0" : "4px 0 0 4px",
                  opacity: r.strong ? 1 : 0.85,
                }}
              />
              <span
                className="num absolute top-1 whitespace-nowrap text-[13.5px] font-semibold"
                style={pos ? { left: `calc(${50 + w}% + 6px)` } : { right: `calc(${50 + w}% + 6px)` }}
              >
                {txt}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
