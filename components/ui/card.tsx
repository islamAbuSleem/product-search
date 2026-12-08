import type { ReactNode } from "react";
import { Icon } from "./icon";

type PanelCardProps = {
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function PanelCard({ title, actions, children, className = "" }: PanelCardProps) {
  return (
    <section
      className={`bg-surface-container-lowest border border-outline-variant rounded-lg p-lg shadow-card ${className}`}
    >
      {title ? (
        <div className="flex justify-between items-center border-b border-outline-variant pb-sm mb-md">
          <h2 className="text-title-md text-on-surface">{title}</h2>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function GlassCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <article className={`glass-card rounded-lg ${className}`}>{children}</article>;
}

type MetricCardProps = {
  label: string;
  value: string;
  caption?: string;
  icon?: string;
  delta?: {
    text: string;
    trend: "up" | "down" | "flat";
  };
};

const trendConfig = {
  up: { icon: "trending_up", classes: "text-primary" },
  down: { icon: "trending_down", classes: "text-error" },
  flat: { icon: "remove", classes: "text-on-surface-variant" },
} as const;

export function MetricCard({ label, value, caption, icon, delta }: MetricCardProps) {
  const trend = delta ? trendConfig[delta.trend] : null;
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-lg shadow-card">
      <div className="flex items-start justify-between gap-md">
        <div className="min-w-0">
          <p className="text-label-md text-secondary uppercase tracking-wider mb-2">{label}</p>
          <p className="text-headline-lg text-on-surface leading-none mb-2">{value}</p>
          {caption ? <p className="text-label-md text-secondary">{caption}</p> : null}
          {delta && trend ? (
            <p className={`flex items-center text-label-sm ${trend.classes}`}>
              <span className="material-symbols-outlined text-[14px] mr-xs" aria-hidden="true">
                {trend.icon}
              </span>
              {delta.text}
            </p>
          ) : null}
        </div>
        {icon ? (
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-fixed text-primary">
            <Icon name={icon} size={20} />
          </span>
        ) : null}
      </div>
    </div>
  );
}
