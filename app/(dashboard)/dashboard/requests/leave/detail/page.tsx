"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, FileText, Loader2, Users, X } from "lucide-react";
import { format } from "date-fns";
import { useAuthStore } from "@/stores/useAuthStore";
import { leaveRequestApi } from "@/lib/api/leaveRequest";
import { LeaveReviewModal } from "@/components/modules/requests/leave-review-modal";
import type {
  LeaveRequestDetail,
  LeaveRequestDay,
} from "@/types/leave-request";

const FIELD_LABEL =
  "text-xs font-medium uppercase tracking-widest text-on-surface-variant";
const FIELD_BOX =
  "rounded-lg bg-surface-container-low px-4 py-3 text-sm text-on-surface";

const LIST_ROUTE = "/dashboard/requests/leave";

function formatDays(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  return `${n} ${n === 1 ? "day" : "days"}`;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return format(new Date(value), "dd MMM yyyy");
}

// Start/end come from the earliest/latest leave_request_dates entry.
function leaveDateBounds(dates: LeaveRequestDay[]) {
  const sorted = (dates ?? [])
    .map((d) => d.date)
    .filter(Boolean)
    .sort();
  return { start: sorted[0] ?? null, end: sorted[sorted.length - 1] ?? null };
}

function dayDurationLabel(d: LeaveRequestDay) {
  if (!d.is_half_day) return "Full Day";
  return d.is_first_half ? "First Half (AM)" : "Second Half (PM)";
}

// Identify the reviewer and their role for each completed approval stage.
function ReviewDecisionBar({
  approved,
  role,
  name,
  position,
  remark,
  actionAt,
}: {
  approved: boolean;
  role: "Handover Person" | "Manager" | "Director";
  name: string;
  position?: string | null;
  remark?: string | null;
  actionAt: string;
}) {
  return (
    <div
      className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium ${
        approved
          ? "bg-emerald-500/10 text-emerald-600"
          : "bg-ds-error/10 text-ds-error"
      }`}
    >
      {approved ? (
        <Check className="h-4 w-4 shrink-0" />
      ) : (
        <X className="h-4 w-4 shrink-0" />
      )}
      <div>
        <p>
          {approved ? "Approved" : "Rejected"} by <strong>{name}</strong>
          {position && <span className="font-normal"> - {position}</span>}{" "}
          {role === "Handover Person" && (
            <span className="font-normal opacity-80">({role})</span>
          )}{" "}
          on{" "}
          <time dateTime={actionAt}>{formatDate(actionAt)}</time>
        </p>
        {(role === "Manager" || role === "Director") && (
          <p className="mt-1 text-sm font-normal">
            {role} Remark: {remark?.trim() || "--"}
          </p>
        )}
      </div>
    </div>
  );
}

function personName(p: LeaveRequestDetail["user"] | null | undefined) {
  return p?.personal?.full_name || p?.email || null;
}

function requestStatus(r: LeaveRequestDetail) {
  const handoverRejected =
    !!r.handover_by && !!r.handover_action_at && !r.handover_approved;
  const rejected =
    handoverRejected ||
    (r.manager_action_at && !r.manager_approved) ||
    (r.director_action_at && !r.director_approved);
  if (rejected)
    return { label: "Rejected", className: "bg-ds-error/10 text-ds-error" };
  if (r.manager_approved && r.director_approved)
    return { label: "Approved", className: "bg-emerald-500/10 text-emerald-600" };

  // Still pending: name the first step that hasn't been done yet, in the order
  // handover (only when there is one) → manager → director.
  const pending = "bg-amber-500/10 text-amber-600";
  if (r.handover_by && !r.handover_action_at)
    return {
      label: "Pending Handover",
      className: pending,
      waitingFor: personName(r.handover_by),
      role: "handover person",
    };
  if (!r.manager_approved)
    return {
      label: "Pending Manager Approval",
      className: pending,
      waitingFor: personName(r.manager_approver),
      role: "manager",
    };
  return {
    label: "Pending Director Approval",
    className: pending,
    waitingFor: null,
    role: "director",
  };
}

function LeaveDetailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const uuid = searchParams.get("uuid") ?? "";
  // Opened from the Staff List (?tab=staff): show who applied. From My List
  // the applicant is the viewer, so the name is hidden.
  const fromStaffList = searchParams.get("tab") === "staff";
  const listRoute = fromStaffList ? `${LIST_ROUTE}?tab=staff` : LIST_ROUTE;
  const isManager = useAuthStore((s) => s.isManager);
  const isDirector = useAuthStore((s) => s.isDirector);
  const currentUserUuid = useAuthStore((s) => s.user?.uuid);

  const [leave, setLeave] = useState<LeaveRequestDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // null = closed; true = approve modal; false = reject modal.
  const [reviewApprove, setReviewApprove] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    if (!uuid) return;
    try {
      setLeave(await leaveRequestApi.getLeaveRequest(uuid));
      setError(null);
    } catch {
      setError("Failed to load leave request.");
    } finally {
      setIsLoading(false);
    }
  }, [uuid]);

  useEffect(() => {
    load();
  }, [load]);

  const status = leave ? requestStatus(leave) : null;
  const hasHandover = !!(leave?.handover_by || leave?.handover_remark);

  // Directors act once the manager has (director_action_at still null); managers
  // act while manager_action_at is null. You can't review your own request.
  const notOwn = !!leave && leave.user.uuid !== currentUserUuid;
  const reviewRole: "director" | "manager" | null = !leave
    ? null
    : isDirector && notOwn && !leave.director_action_at
      ? "director"
      : isManager && notOwn && !leave.manager_action_at
        ? "manager"
        : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push(listRoute)}
            className="rounded-lg p-2 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">
              Leave Detail
            </h1>
            <p className="mt-1 text-sm text-on-surface-variant">
              {status && "role" in status
                ? `Waiting for ${
                    status.waitingFor
                      ? `${status.waitingFor} (${status.role})`
                      : `the ${status.role}`
                  } to review this request.`
                : "Review the details of this leave request."}
            </p>
          </div>
        </div>
        {status && (
          <span
            className={`inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${status.className}`}
          >
            {status.label}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-surface-container-lowest py-20 shadow-[var(--shadow-ambient)]">
          <Loader2 className="h-5 w-5 animate-spin text-on-surface-variant" />
          <span className="text-sm text-on-surface-variant">Loading...</span>
        </div>
      ) : error || !leave ? (
        <div className="rounded-2xl bg-surface-container-lowest p-8 shadow-[var(--shadow-ambient)]">
          <p className="text-sm text-ds-error">
            {error ?? "Leave request not found."}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Main info */}
          <section className="rounded-2xl bg-surface-container-lowest p-4 shadow-[var(--shadow-ambient)] sm:p-6">
            <div
              className={`grid grid-cols-1 gap-x-6 gap-y-5 ${
                fromStaffList ? "md:grid-cols-3" : "md:grid-cols-2"
              }`}
            >
              {fromStaffList && (
                <div className="space-y-2">
                  <p className={FIELD_LABEL}>Applicant Name</p>
                  <div className={FIELD_BOX}>
                    {leave.user?.personal?.full_name ?? leave.user?.email ?? "—"}
                  </div>
                </div>
              )}
              <div className="space-y-2">
                <p className={FIELD_LABEL}>Leave Type</p>
                <div className={FIELD_BOX}>
                  {leave.leave_entitlement?.leave_policy?.name ?? "—"}
                </div>
              </div>
              <div className="space-y-2">
                <p className={FIELD_LABEL}>Available Balance</p>
                <div className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-ds-primary/15 bg-gradient-to-r from-ds-primary/5 to-surface-container-lowest px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-on-surface">
                      {leave.leave_entitlement?.leave_policy?.name ?? "Leave entitlement"}
                    </p>
                    <p className="text-xs text-on-surface-variant">Remaining balance</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-ds-primary/10 px-3 py-1.5 font-display text-base font-bold text-ds-primary">
                    {formatDays(leave.leave_entitlement?.balance_days)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 border-b border-outline-variant/30" />

            <div className="mt-5 grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
              <div className="space-y-2">
                <p className={FIELD_LABEL}>Date of Application</p>
                <div className={FIELD_BOX}>
                  {format(new Date(leave.created_at), "dd MMM yyyy")}
                </div>
              </div>
              <div className="space-y-2">
                <p className={FIELD_LABEL}>Approving Manager</p>
                <div className={FIELD_BOX}>
                  {leave.manager_approver?.personal?.full_name ??
                    leave.manager_approver?.email ??
                    "—"}
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-4">
              <div className="space-y-2">
                <p className={FIELD_LABEL}>Start Date</p>
                <div className={FIELD_BOX}>
                  {formatDate(leaveDateBounds(leave.leave_request_dates).start)}
                </div>
              </div>
              <div className="space-y-2">
                <p className={FIELD_LABEL}>End Date</p>
                <div className={FIELD_BOX}>
                  {formatDate(leaveDateBounds(leave.leave_request_dates).end)}
                </div>
              </div>
              <div className="space-y-2">
                <p className={FIELD_LABEL}>Resume Date</p>
                <div className={FIELD_BOX}>{formatDate(leave.resume_date)}</div>
              </div>
              <div className="space-y-2">
                <p className={FIELD_LABEL}>Duration</p>
                <div className={FIELD_BOX}>
                  {formatDays(leave.total_days)}
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <p className={FIELD_LABEL}>Reason for Leave</p>
              <div className={`${FIELD_BOX} ${leave.reason ? "" : "text-on-surface-variant"}`}>
                {leave.reason || "—"}
              </div>
            </div>
          </section>

          {/* Date on Leave — the individual days and their duration config */}
          {leave.leave_request_dates.length > 0 && (
            <section className="rounded-2xl bg-surface-container-lowest p-4 shadow-[var(--shadow-ambient)] sm:p-6">
              <h2 className="font-display text-sm font-semibold text-on-surface">
                Date on Leave
              </h2>
              <div className="mt-4 divide-y divide-outline-variant/20 overflow-hidden rounded-lg border border-outline-variant/20">
                {[...leave.leave_request_dates]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((d) => (
                    <div
                      key={d.uuid}
                      className="flex items-center gap-3 bg-surface-container-low/40 px-4 py-3"
                    >
                      <span className="flex-1 text-sm text-on-surface">
                        {formatDate(d.date)}
                      </span>
                      <span className="rounded-md bg-surface-container-lowest px-3 py-1 text-sm text-on-surface-variant">
                        {dayDurationLabel(d)}
                      </span>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* Handover Protocol */}
          {hasHandover && (
            <section className="rounded-2xl bg-surface-container-lowest p-4 shadow-[var(--shadow-ambient)] sm:p-6">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-ds-primary" />
                <h2 className="font-display text-sm font-semibold text-on-surface">
                  Handover Protocol
                </h2>
              </div>
              <div className="mt-4 space-y-4">
                <div className="space-y-2">
                  <p className={FIELD_LABEL}>Handover To</p>
                  <div className={FIELD_BOX}>
                    {leave.handover_by?.personal?.full_name ??
                      leave.handover_by?.email ??
                      "—"}
                  </div>
                </div>
                <div className="space-y-2">
                  <p className={FIELD_LABEL}>Handover Note</p>
                  <div
                    className={`${FIELD_BOX} ${
                      leave.handover_remark ? "" : "text-on-surface-variant"
                    }`}
                  >
                    {leave.handover_remark || "—"}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Attachment */}
          {leave.attachment_url && (
            <section className="rounded-2xl bg-surface-container-lowest p-4 shadow-[var(--shadow-ambient)] sm:p-6">
              <h2 className="font-display text-sm font-semibold text-on-surface">
                Supporting Document
              </h2>
              <p className="text-xs text-on-surface-variant">
                Attached documentation
              </p>
              <a
                href={leave.attachment_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex items-center gap-3 rounded-lg border border-outline-variant/30 bg-surface-container-low px-4 py-3 transition-colors hover:border-ds-primary/40"
              >
                <FileText className="h-5 w-5 shrink-0 text-ds-primary" />
                <span className="truncate text-sm text-ds-primary">
                  View attachment
                </span>
              </a>
            </section>
          )}

          {/* Completed decisions in approval order: handover, manager, director. */}
          {((hasHandover && leave.handover_action_at) || leave.manager_action_at || leave.director_action_at) && (
            <div className="space-y-3">
              {hasHandover && leave.handover_action_at && (
                <ReviewDecisionBar
                  approved={leave.handover_approved}
                  actionAt={leave.handover_action_at}
                  role="Handover Person"
                  name={personName(leave.handover_by) ?? "—"}
                  position={leave.handover_by?.employment?.position?.name}
                />
              )}
              {leave.manager_action_at && (
                <ReviewDecisionBar
                  approved={leave.manager_approved}
                  actionAt={leave.manager_action_at}
                  role="Manager"
                  position={(leave.manager_action_by ?? leave.manager_approver)?.employment?.position?.name}
                  remark={leave.manager_remark}
                  name={
                    personName(leave.manager_action_by) ??
                    personName(leave.manager_approver) ??
                    "—"
                  }
                />
              )}
              {leave.director_action_at && (
                <ReviewDecisionBar
                  approved={leave.director_approved}
                  actionAt={leave.director_action_at}
                  role="Director"
                  name={personName(leave.director_action_by) ?? "—"}
                  position={leave.director_action_by?.employment?.position?.name}
                  remark={leave.director_remark}
                />
              )}
            </div>
          )}

          {/* Manager / director review actions */}
          {reviewRole && (
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setReviewApprove(false)}
                className="flex items-center gap-2 rounded-lg border border-ds-error/30 px-4 py-2 text-sm font-medium text-ds-error transition-colors hover:bg-ds-error/10"
              >
                <X className="h-4 w-4" />
                Reject
              </button>
              <button
                type="button"
                onClick={() => setReviewApprove(true)}
                className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
              >
                <Check className="h-4 w-4" />
                Approve
              </button>
            </div>
          )}
        </div>
      )}

      {/* Approve / Reject modal */}
      {leave && reviewApprove !== null && reviewRole && (
        <LeaveReviewModal
          leaveUuid={leave.uuid}
          approve={reviewApprove}
          role={reviewRole}
          onClose={() => setReviewApprove(null)}
          onDone={() => {
            setReviewApprove(null);
            load();
          }}
        />
      )}
    </div>
  );
}

export default function LeaveDetailPage() {
  // useSearchParams() must be inside a Suspense boundary.
  return (
    <Suspense>
      <LeaveDetailContent />
    </Suspense>
  );
}
