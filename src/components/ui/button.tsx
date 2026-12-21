import * as React from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-teal-accent text-[#041215] font-semibold hover:bg-[#5eead4] active:bg-teal-dim border border-transparent shadow-[0_0_0_1px_rgba(45,212,191,0.2)]",
  secondary:
    "bg-surface-elevated text-ink hover:bg-[#173240] border border-line hover:border-line-strong",
  ghost:
    "bg-transparent text-ink-secondary hover:text-ink hover:bg-white/[0.04] border border-transparent",
  danger:
    "bg-rose-accent/15 text-[#fda4af] hover:bg-rose-accent/25 border border-rose-accent/30",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-sm rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm rounded-lg gap-2",
  lg: "h-12 px-6 text-base rounded-xl gap-2.5",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    />
  )
);
Button.displayName = "Button";
