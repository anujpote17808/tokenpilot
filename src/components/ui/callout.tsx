import * as React from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

type CalloutTone = "info" | "success" | "warning" | "error";

const styles: Record<CalloutTone, string> = {
  info: "border-teal-accent/25 bg-teal-accent/[0.06] text-ink",
  success: "border-emerald-accent/25 bg-deep-green text-ink",
  warning: "border-amber-accent/30 bg-amber-accent/[0.07] text-ink",
  error: "border-rose-accent/30 bg-rose-accent/[0.08] text-ink",
};

const icons: Record<CalloutTone, React.ReactNode> = {
  info: <Info className="h-4 w-4 text-teal-accent shrink-0 mt-0.5" aria-hidden="true" />,
  success: (
    <CheckCircle2 className="h-4 w-4 text-emerald-accent shrink-0 mt-0.5" aria-hidden="true" />
  ),
  warning: (
    <TriangleAlert className="h-4 w-4 text-amber-accent shrink-0 mt-0.5" aria-hidden="true" />
  ),
  error: <AlertCircle className="h-4 w-4 text-rose-accent shrink-0 mt-0.5" aria-hidden="true" />,
};

export interface CalloutProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: CalloutTone;
  title?: string;
}

export function Callout({
  tone = "info",
  title,
  className,
  children,
  ...props
}: CalloutProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-4 text-sm leading-relaxed",
        styles[tone],
        className
      )}
      {...props}
    >
      {icons[tone]}
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-semibold text-ink">{title}</p> : null}
        <div className="text-ink-secondary">{children}</div>
      </div>
    </div>
  );
}
