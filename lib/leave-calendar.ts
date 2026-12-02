import type { CalendarDaySummary, CalendarLeaveRequest, LeaveRequest } from "@/types/leave-request";

export interface CalendarLeaveDate {
  date: string;
  is_half_day: boolean;
  is_first_half: boolean;
  leave_request: LeaveRequest | null;
}

export function approvedLeaveCalendar(
  days: Record<string, CalendarLeaveDate[]> | [],
): Record<string, CalendarDaySummary> {
  const summaries: Record<string, CalendarDaySummary> = {};

  for (const [date, entries] of Object.entries(days)) {
    const requests: CalendarLeaveRequest[] = [];
    for (const entry of entries) {
      const request = entry.leave_request;
      if (!request?.is_active || !request.director_action_at || !request.director_approved) continue;

      const dates = request.leave_request_dates.map((day) => day.date.slice(0, 10)).sort();
      requests.push({
        ...request,
        start_date: dates[0] ?? date,
        end_date: dates[dates.length - 1] ?? date,
        is_half_day: entry.is_half_day,
        is_first_half: entry.is_first_half,
      });
    }

    if (requests.length > 0) {
      summaries[date] = { date, total: requests.length, leave_requests: requests };
    }
  }

  return summaries;
}
