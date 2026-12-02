"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { Search } from "lucide-react";
import { useLeaveEntitlements } from "@/hooks/useLeaveEntitlements";
import { usePermissions } from "@/hooks/usePermissions";
import { leaveRequestApi } from "@/lib/api/leaveRequest";
import { AttendanceCalendar } from "@/components/modules/leave/attendance-calendar";
import { LeaveEntitlementTable } from "@/components/modules/leave/leave-entitlement-table";
import { LeaveDayModal } from "@/components/modules/leave/leave-day-modal";
import { LeaveEntitlementEditModal } from "@/components/modules/leave/leave-entitlement-edit-modal";
import { TablePagination } from "@/components/common/table-pagination";
import type {
  AttendanceEvent,
  LeaveEntitlementUser,
} from "@/types/leave-entitlement";
import type { CalendarDaySummary } from "@/types/leave-request";

// Rows per page. The hook loads every entitlement at once, so paging is
// client-side over the filtered rows, as on the certificate list.
const PAGE_SIZE = 10;

export default function LeaveEntitlementPage() {
  const { can } = usePermissions();
  const canEdit = can("leave_entitlement_update");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { users, policyColumns, isLoading, error, refetch } =
    useLeaveEntitlements(search);

  // Debounced live search — the API filters by name, so don't fire per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const [summaries, setSummaries] = useState<
    Record<string, CalendarDaySummary>
  >({});
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const calendarRequest = useRef(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [editUser, setEditUser] = useState<LeaveEntitlementUser | null>(null);

  // Fetch the attendance summary for the calendar's visible month.
  const handleMonthChange = useCallback(
    async (startDate: string, endDate: string) => {
      const requestId = ++calendarRequest.current;
      setCalendarLoading(true);
      setCalendarError(null);
      setSummaries({});
      setSelectedDate(null);
      try {
        const result = await leaveRequestApi.getCalendarSummaries(startDate, endDate);
        if (requestId === calendarRequest.current) setSummaries(result);
      } catch {
        if (requestId === calendarRequest.current)
          setCalendarError("Could not load approved leaves. Switch months to try again.");
      } finally {
        if (requestId === calendarRequest.current) setCalendarLoading(false);
      }
    },
    []
  );

  // Chips (counts) derived from the day summaries.
  const calendarEvents = useMemo(() => {
    const events: Record<string, AttendanceEvent[]> = {};
    for (const [date, summary] of Object.entries(summaries)) {
      if (summary.total > 0) {
        events[date] = [{ label: `${summary.total} On Leave`, tone: "green" }];
      }
    }
    return events;
  }, [summaries]);

  const totalPages = Math.max(1, Math.ceil(users.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedUsers = useMemo(
    () => users.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [users, currentPage]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">
          Leave Entitlement
        </h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          View and manage leave balances and entitlements.
        </p>
      </div>

      {/* Attendance calendar — fetches per-day leave counts on month change. */}
      <AttendanceCalendar
        events={calendarEvents}
        isLoading={calendarLoading}
        onMonthChange={handleMonthChange}
        onDayClick={setSelectedDate}
      />
      <p role={calendarError ? "alert" : undefined} className={`text-sm ${calendarError ? "text-ds-error" : "text-on-surface-variant"}`}>
        {calendarError ?? (calendarLoading
          ? "Loading approved leaves…"
          : Object.keys(summaries).length === 0
            ? "No director-approved leaves this month."
            : "Showing director-approved leaves. Select a day to view staff details.")}
      </p>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="text"
            placeholder="Search employees..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-9 w-full rounded-lg border-0 bg-surface-container-low pl-9 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-1 focus:ring-ds-primary/30 transition-all"
          />
        </div>
      </div>

      {/* Table Card */}
      <div className="rounded-2xl bg-surface-container-lowest shadow-[var(--shadow-ambient)]">
        {error ? (
          <div className="p-8">
            <p className="text-sm text-ds-error">{error}</p>
            <button
              onClick={refetch}
              className="mt-3 text-sm font-medium text-ds-primary transition-colors hover:text-ds-primary-dim"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <LeaveEntitlementTable
              users={pagedUsers}
              policyColumns={policyColumns}
              isLoading={isLoading}
              canEdit={canEdit}
              onEdit={setEditUser}
            />
            {!isLoading && users.length > 0 && (
              <TablePagination
                shown={pagedUsers.length}
                total={users.length}
                label="employees"
                currentPage={currentPage}
                lastPage={totalPages}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </div>

      {/* Day detail modal — who's on leave on the clicked date */}
      {selectedDate && (
        <LeaveDayModal
          date={selectedDate}
          requests={summaries[selectedDate]?.leave_requests ?? []}
          onClose={() => setSelectedDate(null)}
        />
      )}

      {/* Edit entitlement modal */}
      {editUser && (
        <LeaveEntitlementEditModal
          user={editUser}
          policies={policyColumns}
          onClose={() => setEditUser(null)}
          onSaved={() => {
            setEditUser(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}
