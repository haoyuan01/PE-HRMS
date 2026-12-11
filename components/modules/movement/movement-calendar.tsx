"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { AttendanceCalendar } from "@/components/modules/leave/attendance-calendar";
import { MovementDayModal } from "@/components/modules/movement/movement-day-modal";
import { movementApi } from "@/lib/api/movement";
import { leaveRequestApi } from "@/lib/api/leaveRequest";
import { usePermissions } from "@/hooks/usePermissions";
import type { AttendanceEvent } from "@/types/leave-entitlement";
import type { Movement } from "@/types/movement";
import type { CalendarDaySummary } from "@/types/leave-request";

export function MovementCalendar({
  showApprovedLeaves = false,
}: {
  showApprovedLeaves?: boolean;
}) {
  const { can } = usePermissions();
  const canReadMovements = can("movement_read");
  const [movementSummaries, setMovementSummaries] = useState<
    Record<string, Movement[]>
  >({});
  const [leaveSummaries, setLeaveSummaries] = useState<
    Record<string, CalendarDaySummary>
  >({});
  const [isLoading, setIsLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const requestId = useRef(0);

  const handleMonthChange = useCallback(
    async (startDate: string, endDate: string) => {
      const currentRequestId = ++requestId.current;
      setIsLoading(true);
      setMovementSummaries({});
      setLeaveSummaries({});
      setSelectedDate(null);
      try {
        const movementRequest: Promise<Record<string, Movement[]>> =
          canReadMovements
            ? movementApi
                .getCalendarSummaries(startDate, endDate)
                .catch(() => ({}))
            : Promise.resolve({});
        const leaveRequest: Promise<Record<string, CalendarDaySummary>> =
          showApprovedLeaves
            ? leaveRequestApi
                .getCalendarSummaries(startDate, endDate)
                .catch(() => ({}))
            : Promise.resolve({});
        const [movements, leaves] = await Promise.all([
          movementRequest,
          leaveRequest,
        ]);
        if (currentRequestId === requestId.current) {
          setMovementSummaries(movements);
          setLeaveSummaries(leaves);
        }
      } catch {
        if (currentRequestId === requestId.current) {
          setMovementSummaries({});
          setLeaveSummaries({});
        }
      } finally {
        if (currentRequestId === requestId.current) setIsLoading(false);
      }
    },
    [canReadMovements, showApprovedLeaves]
  );

  // Movement chips are blue; completed director-approved leaves are green.
  const events = useMemo(() => {
    const map: Record<string, AttendanceEvent[]> = {};
    for (const [date, movements] of Object.entries(movementSummaries)) {
      if (movements.length) {
        map[date] = [
          ...(map[date] ?? []),
          ...movements.map((m) => ({
            label: `Movement · ${m.user?.personal?.full_name ?? m.user?.email ?? "—"}`,
            tone: "blue" as const,
          })),
        ];
      }
    }
    for (const [date, summary] of Object.entries(leaveSummaries)) {
      if (summary.leave_requests.length) {
        map[date] = [
          ...(map[date] ?? []),
          ...summary.leave_requests.map((leave) => ({
            label: `Leave · ${leave.user.personal?.full_name ?? leave.user.email}`,
            tone: "green" as const,
          })),
        ];
      }
    }
    return map;
  }, [movementSummaries, leaveSummaries]);

  if (showApprovedLeaves && !canReadMovements) return null;

  return (
    <>
      <AttendanceCalendar
        title={
          showApprovedLeaves
            ? "Staff Movement & Approved Leave"
            : "Staff Movement Calendar"
        }
        events={events}
        isLoading={isLoading}
        onMonthChange={handleMonthChange}
        onDayClick={setSelectedDate}
      />

      {showApprovedLeaves && (
        <div
          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-on-surface-variant"
          aria-label="Calendar legend"
        >
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
            Staff Movement
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Director-approved Leave
          </span>
        </div>
      )}

      {selectedDate && (
        <MovementDayModal
          date={selectedDate}
          movements={movementSummaries[selectedDate] ?? []}
          leaves={leaveSummaries[selectedDate]?.leave_requests ?? []}
          onClose={() => setSelectedDate(null)}
        />
      )}
    </>
  );
}
