import * as React from "react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  className,
  showSubtext = false,
}: {
  className?: string;
  showSubtext?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="7"
          fill="#0A221D"
          stroke="rgba(45,212,191,0.45)"
          strokeWidth="1.2"
        />
        <path
          d="M7 10.5H21M14 10.5V20.5"
          stroke="#2DD4BF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="9" cy="18.5" r="2" fill="#10B981" />
        <circle cx="19" cy="18.5" r="2" fill="#2DD4BF" opacity="0.65" />
        <path
          d="M11 18.5H17"
          stroke="rgba(45,212,191,0.5)"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeDasharray="2 2"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-semibold tracking-tight text-ink">
          TokenPilot
        </span>
        {showSubtext ? (
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            by Meterline
          </span>
        ) : null}
      </span>
    </span>
  );
}
