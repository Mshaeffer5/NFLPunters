import * as RT from "@radix-ui/react-tooltip";
import * as RTabs from "@radix-ui/react-tabs";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/format";

/** Hover/focus definition on a term. Keyboard reachable. */
export function Tip({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <RT.Root delayDuration={150}>
      <RT.Trigger asChild>
        <span tabIndex={0} className={cn("term", className)}>
          {children}
        </span>
      </RT.Trigger>
      <RT.Portal>
        <RT.Content
          side="top"
          sideOffset={6}
          className="z-50 max-w-[300px] rounded-md bg-ink px-3 py-2 text-[13px] font-normal normal-case leading-snug text-white shadow-lg"
        >
          {label}
          <RT.Arrow className="fill-ink" />
        </RT.Content>
      </RT.Portal>
    </RT.Root>
  );
}

export function TooltipRoot({ children }: { children: ReactNode }) {
  return <RT.Provider>{children}</RT.Provider>;
}

/** Sub-tabs whose selection lives in the URL (?tab=...), so links can open a specific view. */
export function SubTabs({
  tabs,
  param = "tab",
  className,
}: {
  tabs: { id: string; label: string; content: ReactNode }[];
  param?: string;
  className?: string;
}) {
  const [sp, setSp] = useSearchParams();
  const cur = sp.get(param) ?? tabs[0].id;
  const value = tabs.some((t) => t.id === cur) ? cur : tabs[0].id;
  return (
    <RTabs.Root
      value={value}
      onValueChange={(v) => {
        const next = new URLSearchParams(sp);
        next.set(param, v);
        setSp(next, { replace: true });
      }}
      className={className}
    >
      <RTabs.List className="mb-6 flex flex-wrap gap-1 border-b border-rule" aria-label="Views">
        {tabs.map((t) => (
          <RTabs.Trigger
            key={t.id}
            value={t.id}
            className="-mb-px rounded-t-md border border-transparent px-3.5 py-2 text-[15px] font-medium text-ink-2 hover:text-ink data-[state=active]:border-rule data-[state=active]:border-b-white data-[state=active]:bg-white data-[state=active]:text-ink"
          >
            {t.label}
          </RTabs.Trigger>
        ))}
      </RTabs.List>
      {tabs.map((t) => (
        <RTabs.Content key={t.id} value={t.id} className="outline-none">
          {t.content}
        </RTabs.Content>
      ))}
    </RTabs.Root>
  );
}

export function PageHead({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-7">
      <h1 className="display text-[44px] sm:text-[56px]">{title}</h1>
      {children && <div className="mt-3 max-w-[72ch] text-[17px] text-ink-2">{children}</div>}
    </header>
  );
}

export function H2({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("display-md mb-3 mt-10 text-[28px] first:mt-0", className)}>{children}</h2>;
}
export function H3({ children, className }: { children: ReactNode; className?: string }) {
  return <h3 className={cn("mb-2 mt-6 text-[18px] font-semibold", className)}>{children}</h3>;
}

/** A labelled figure: value large, label above in sentence case. */
export function Figure({ label, value, note }: { label: ReactNode; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="min-w-[120px]">
      <div className="text-[14px] text-ink-2">{label}</div>
      <div className="display-md mt-0.5 text-[34px]">{value}</div>
      {note && <div className="mt-0.5 text-[13px] text-ink-2">{note}</div>}
    </div>
  );
}

export function Note({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "turf" | "pylon" }) {
  return (
    <div
      className={cn(
        "rounded-md border px-4 py-3 text-[15px]",
        tone === "plain" && "border-rule bg-white",
        tone === "turf" && "border-turf/25 bg-turf-light",
        tone === "pylon" && "border-pylon/30 bg-pylon-wash",
      )}
    >
      {children}
    </div>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: NoInfer<T>; label: ReactNode }[];
  onChange: (v: NoInfer<T>) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-md border border-rule bg-white p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded px-3 py-1.5 text-[14px] font-medium",
            o.value === value ? "bg-turf text-white" : "text-ink-2 hover:bg-page hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
