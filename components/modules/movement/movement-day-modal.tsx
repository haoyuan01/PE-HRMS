"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { format } from "date-fns";
import {
  RecordCard,
  RecordCardField,
  RecordCardFields,
} from "@/components/common/record-card";
import type { Movement, MovementUser } from "@/types/movement";
import type { CalendarLeaveRequest } from "@/types/leave-request";

function formatDate(value: string | null) {
  if (!value) return "—";
  // These fields are calendar dates, not instants. Read the date portion as a
  // local date so UTC serialization cannot shift the displayed day backward.
  const datePart = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = datePart
    ? new Date(Number(datePart[1]), Number(datePart[2]) - 1, Number(datePart[3]))
    : new Date(value);
  return Number.isNaN(d.getTime()) ? value : format(d, "dd MMM yyyy");
}

function Avatar({ user }: { user: MovementUser | null }) {
  const [failed, setFailed] = useState(false);
  const personal = user?.personal;
  const name = personal?.full_name ?? user?.email ?? "—";
  const image = personal?.image_path;
  const initials =
    (personal?.first_name?.[0] ?? "") + (personal?.last_name?.[0] ?? "") ||
    (user?.email?.[0]?.toUpperCase() ?? "?");
  return (
    <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-surface-container-high">
      {image && !failed ? (
        <Image
          src={image}
          alt={name}
          fill
          className="object-cover"
          sizes="32px"
          unoptimized
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-[0.65rem] font-medium text-on-surface-variant">
          {initials}
        </span>
      )}
    </div>
  );
}

function ApprovedLeaveDayCard({ leave }: { leave: CalendarLeaveRequest }) {
  const leaveType = leave.leave_entitlement?.leave_policy?.name ?? "Leave";
  const totalDays = Number(leave.total_days);

  return (
    <RecordCard
      className="border border-emerald-500/20"
      backgroundClassName="bg-emerald-500/5"
      title={
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-xs font-semibold text-emerald-800">
            {(leave.user.personal?.first_name?.[0] ?? "") +
              (leave.user.personal?.last_name?.[0] ?? "") ||
              leave.user.email[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium text-on-surface">
              {leave.user.personal?.full_name ?? leave.user.email}
            </p>
          </div>
        </div>
      }
      status={
        <span className="inline-flex shrink-0 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700">
          Approved
        </span>
      }
    >
      <RecordCardFields>
        <RecordCardField label="Start Date" value={formatDate(leave.start_date)} />
        <RecordCardField label="End Date" value={formatDate(leave.end_date)} />
        <RecordCardField label="Leave Type" value={leaveType} />
        <RecordCardField
          label="Total Days"
          value={`${totalDays} ${totalDays === 1 ? "day" : "days"}`}
        />
      </RecordCardFields>
    </RecordCard>
  );
}

interface MovementDayModalProps {
  date: string;
  movements: Movement[];
  leaves?: CalendarLeaveRequest[];
  onClose: () => void;
}

// Movement details use the same card treatment at every breakpoint, with blue
// styling to distinguish them from the green approved-leave cards.
function MovementDayCard({ movement: m }: { movement: Movement }) {
  return (
    <RecordCard
      className="border border-blue-500/20"
      backgroundClassName="bg-blue-500/5"
      title={
        <div className="flex items-center gap-3">
          <Avatar user={m.user} />
          <div className="min-w-0">
            <p className="truncate font-medium text-on-surface">
              {m.user?.personal?.full_name ?? m.user?.email ?? "—"}
            </p>
            <p className="truncate text-xs text-on-surface-variant">
              {m.user?.employment?.department?.name ?? "—"}
            </p>
          </div>
        </div>
      }
      status={
        <span className="inline-flex shrink-0 rounded-full bg-blue-500/10 px-2.5 py-0.5 text-xs font-medium text-blue-700">
          {m.movement_type?.name ?? "—"}
        </span>
      }
    >
      <RecordCardFields>
        <RecordCardField label="Start Date" value={formatDate(m.start_date)} />
        <RecordCardField label="End Date" value={formatDate(m.end_date)} />
        <RecordCardField label="Location" value={m.location || "—"} wide />
      </RecordCardFields>
    </RecordCard>
  );
}

export function MovementDayModal({
  date,
  movements,
  leaves = [],
  onClose,
}: MovementDayModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={overlayRef}
      onClick={(e) => e.target === overlayRef.current && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-surface-container-lowest shadow-[var(--shadow-ambient)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-outline-variant/20 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              {leaves.length > 0
                ? "Staff Movement & Approved Leave"
                : "Staff Movement"}
            </h2>
            <p className="text-xs text-on-surface-variant">
              {formatDate(date)} · {movements.length}{" "}
              {movements.length === 1 ? "movement" : "movements"}
              {leaves.length > 0 && (
                <>
                  {" · "}
                  {leaves.length} approved {leaves.length === 1 ? "leave" : "leaves"}
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {movements.length === 0 && leaves.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-on-surface-variant">
              <p className="text-sm">No scheduled items on this day.</p>
            </div>
          ) : (
            <>
              {movements.length > 0 && (
                <>
                  <div className="mx-4 mt-4 flex items-center justify-between rounded-lg border-l-4 border-blue-600 bg-blue-500/10 px-3 py-2 sm:mx-6">
                    <h3 className="text-sm font-bold uppercase tracking-wide text-blue-800">
                      Staff Movement
                    </h3>
                    <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-blue-800">
                      {movements.length}
                    </span>
                  </div>
                  <div className="space-y-3 p-4">
                    {movements.map((m) => (
                      <MovementDayCard key={m.uuid} movement={m} />
                    ))}
                  </div>
                </>
              )}
              {leaves.length > 0 && (
                <section className="border-t border-outline-variant/20 px-4 py-4 sm:px-6">
                  <div className="mb-3 flex items-center justify-between rounded-lg border-l-4 border-emerald-600 bg-emerald-500/10 px-3 py-2">
                    <h3 className="text-sm font-bold uppercase tracking-wide text-emerald-800">
                      Director-approved leave
                    </h3>
                    <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                      {leaves.length}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {leaves.map((leave) => (
                      <ApprovedLeaveDayCard key={leave.uuid} leave={leave} />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
