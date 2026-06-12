import React from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "success" | "warning" | "error" | "info";

const styles: Record<Variant, { wrap: string; badge: string; label: string }> = {
  success: {
    wrap: "bg-emerald-100",
    badge: "bg-white text-emerald-700",
    label: "text-emerald-800",
  },
  warning: {
    wrap: "bg-amber-100",
    badge: "bg-white text-amber-800",
    label: "text-amber-900",
  },
  error: {
    wrap: "bg-red-100",
    badge: "bg-white text-red-700",
    label: "text-red-800",
  },
  info: {
    wrap: "bg-sky-100",
    badge: "bg-white text-sky-700",
    label: "text-sky-800",
  },
};

const defaultBadgeText: Record<Variant, string> = {
  success: "Success",
  warning: "Warning",
  error: "Error",
  info: "Info",
};

export interface ProjectBannerProps {
  variant?: Variant;
  label: React.ReactNode;
  badgeText?: string;
  callToAction?: { label?: string; href?: string; onClick?: () => void };
  className?: string;
}

export const ProjectBanner = ({
  variant = "info",
  label,
  badgeText,
  callToAction,
  className,
}: ProjectBannerProps) => {
  const s = styles[variant];
  const badge = badgeText ?? defaultBadgeText[variant];

  const inner = (
    <div
      className={cn(
        "inline-flex max-w-full items-center gap-2 rounded-full p-1 pr-4 shadow-[0_4px_14px_rgba(0,0,0,0.06)]",
        s.wrap,
        className,
      )}
    >
      <span
        className={cn(
          "shrink-0 rounded-full px-3 py-1 text-xs font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]",
          s.badge,
        )}
      >
        {badge}
      </span>
      <span className={cn("min-w-0 truncate text-sm font-semibold", s.label)}>{label}</span>
      {(callToAction || true) && (
        <ArrowUpRight className={cn("ml-1 h-4 w-4 shrink-0", s.label)} aria-hidden />
      )}
    </div>
  );

  if (callToAction?.href) {
    return (
      <a href={callToAction.href} aria-label={callToAction.label ?? badge}>
        {inner}
      </a>
    );
  }
  if (callToAction?.onClick) {
    return (
      <button type="button" onClick={callToAction.onClick} aria-label={callToAction.label ?? badge}>
        {inner}
      </button>
    );
  }
  return inner;
};
