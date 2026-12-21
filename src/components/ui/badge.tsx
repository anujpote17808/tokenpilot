import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "teal" | "emerald" | "amber" | "rose";

const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-white/[0.05] text-ink-secondary border-line",
  teal: "bg-teal-accent/10 text-teal-accent border-teal-accent/25",
  emerald: "bg-emerald-accent/10 text-emerald-accent border-emerald-accent/25",
  amber: "bg-amber-accent/10 text-amber-accent border-amber-accent/25",
  rose: "bg-rose-accent/10 text-[#fda4af] border-rose-accent/25",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        toneStyles[tone],
        className
      )}
      {...props}
    />
  );
}
