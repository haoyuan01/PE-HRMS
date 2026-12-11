"use client";

import type { LeaveStatusSummary } from "@/types/leave-request";
import { CheckCircle2, Clock3, ClipboardList, XCircle } from "lucide-react";

interface LeaveStatusCardsProps {
  summary: LeaveStatusSummary | null;
  isLoading: boolean;
}

const CARDS: {
  key: keyof LeaveStatusSummary;
  label: string;
  valueClass: string;
  accent: string;
  icon: typeof ClipboardList;
  breakdown: { key: keyof LeaveStatusSummary; label: string; tone: string }[];
}[] = [
  {
    key: "total",
    label: "Total Requests",
    valueClass: "text-on-surface",
    accent: "before:bg-slate-400",
    icon: ClipboardList,
    breakdown: [],
  },
  {
    key: "pending",
    label: "Pending",
    valueClass: "text-amber-600",
    accent: "before:bg-amber-400",
    icon: Clock3,
    breakdown: [
      { key: "pending_handover", label: "Handover approval", tone: "text-amber-600" },
      { key: "pending_manager", label: "Manager approval", tone: "text-amber-600" },
      { key: "pending_director", label: "Director approval", tone: "text-amber-600" },
    ],
  },
  {
    key: "approved",
    label: "Approved",
    valueClass: "text-emerald-600",
    accent: "before:bg-emerald-500",
    icon: CheckCircle2,
    breakdown: [
      { key: "manager_approved", label: "Manager approved", tone: "text-emerald-600" },
      { key: "approved", label: "Director approved", tone: "text-emerald-600" },
    ],
  },
  {
    key: "rejected",
    label: "Rejected",
    valueClass: "text-ds-error",
    accent: "before:bg-ds-error",
    icon: XCircle,
    breakdown: [
      { key: "handover_rejected", label: "Handover rejected", tone: "text-ds-error" },
      { key: "manager_rejected", label: "Manager rejected", tone: "text-ds-error" },
      { key: "director_rejected", label: "Director rejected", tone: "text-ds-error" },
    ],
  },
];

export function LeaveStatusCards({ summary, isLoading }: LeaveStatusCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {CARDS.map((card) => (
        <div
          key={card.key}
          className={`relative flex min-h-48 flex-col overflow-hidden rounded-2xl bg-surface-container-lowest p-4 shadow-[var(--shadow-ambient)] ring-1 ring-outline-variant/10 before:absolute before:inset-x-0 before:top-0 before:h-1 sm:p-5 ${card.accent}`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant sm:tracking-widest">
              {card.label}
            </p>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-container-low ${card.valueClass}`}>
              <card.icon aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </span>
          </div>
          {isLoading || !summary ? (
            <div className="mt-3 h-9 w-14 animate-pulse rounded-lg bg-surface-container-high" />
          ) : (
            <p
              className={`mt-2 font-display text-4xl font-bold leading-none tracking-tight tabular-nums ${card.valueClass}`}
            >
              {summary[card.key]}
            </p>
          )}
          {card.key === "total" && !isLoading && summary && (
            <p className="mt-2 text-xs text-on-surface-variant">All requests in this view</p>
          )}
          {!isLoading && summary && (
            <div className={`${card.breakdown.length ? "mt-4 border-t border-outline-variant/20 pt-3" : "mt-auto"} space-y-2`}>
              {card.breakdown.map((item) => (
                <div key={item.key} className="flex min-w-0 items-center justify-between gap-2 text-xs">
                  <span className="flex min-w-0 items-center gap-2 text-on-surface-variant">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.tone.replace("text-", "bg-")}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className={`min-w-7 rounded-md bg-surface-container-low px-1.5 py-0.5 text-center font-semibold tabular-nums ${item.tone}`}>
                    {summary[item.key]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
