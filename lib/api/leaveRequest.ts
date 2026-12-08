import { apiClient } from "@/lib/api/client";
import { downloadBlobResponse } from "@/lib/api/download";
import { approvedLeaveCalendar, type CalendarLeaveDate } from "@/lib/leave-calendar";
import type { Pagination } from "@/types/user";
import type {
  CalendarDaySummary,
  LeaveRequest,
  LeaveRequestDetail,
  LeaveStatusSummary,
} from "@/types/leave-request";

export interface LeaveRequestListResponse {
  success: boolean;
  data: LeaveRequest[];
  pagination: Pagination;
}

// One leave day, using the backend's request_dates field names.
export interface LeaveRequestDate {
  date: string;
  is_half_day: boolean;
  is_first_half: boolean;
}

export interface LeaveRequestPayload {
  manager_approver_uuid: string;
  leave_entitlement_uuid: string;
  resume_date: string;
  total_days: number;
  reason: string;
  request_dates: LeaveRequestDate[];
  handover_by_uuid?: string;
  handover_remark?: string;
}

export const leaveRequestApi = {
  // Per-day leave summaries for the given (inclusive) date range, e.g. a month.
  getCalendarSummaries: async (
    startDate: string,
    endDate: string
  ): Promise<Record<string, CalendarDaySummary>> => {
    const response = await apiClient.get<{ data: Record<string, CalendarLeaveDate[]> | [] }>(
      "/leave-requests/calendar-summaries",
      { params: { start_date: startDate, end_date: endDate } }
    );
    return approvedLeaveCalendar(response.data.data);
  },

  // Totals shown in the cards above the Leave Requests table. Takes the same
  // show_all and month_year as the table so the cards match the rows below.
  getStatusSummaries: async (params: {
    show_all: boolean;
    month_year: string | null;
  }): Promise<LeaveStatusSummary> => {
    const response = await apiClient.get<{ data: LeaveStatusSummary }>(
      "/leave-requests/status-summaries",
      {
        params: {
          show_all: params.show_all ? 1 : 0,
          ...(params.month_year ? { month_year: params.month_year } : {}),
        },
      }
    );
    return response.data.data;
  },

  // The backend scopes the list from the token: show_all=1 returns the Staff
  // List (requests the current user can review), show_all=0 their own (My List).
  // month_year is "MM-YYYY"; null (omitted) shows every month.
  // status identifies the handover, manager, or director stage; null shows all.
  getLeaveRequests: async (params: {
    page: number;
    size: number;
    show_all: boolean;
    month_year: string | null;
    status: string | null;
    name?: string;
  }): Promise<LeaveRequestListResponse> => {
    const response = await apiClient.get<LeaveRequestListResponse>(
      "/leave-requests",
      {
        params: {
          page: params.page,
          size: params.size,
          sortBy: "status_priority",
          show_all: params.show_all ? 1 : 0,
          ...(params.month_year ? { month_year: params.month_year } : {}),
          ...(params.status ? { status: params.status } : {}),
          ...(params.name ? { name: params.name } : {}),
        },
      }
    );
    return response.data;
  },

  getLeaveRequest: async (uuid: string): Promise<LeaveRequestDetail> => {
    const response = await apiClient.get<{ data: LeaveRequestDetail }>(
      `/leave-requests/${uuid}`
    );
    return response.data.data;
  },

  // Manager approve/reject — the `approve` boolean decides the outcome.
  managerReviewLeaveRequest: async (
    uuid: string,
    approve: boolean,
    remark: string
  ): Promise<void> => {
    await apiClient.patch(`/leave-requests/manager-approves/${uuid}`, {
      approve,
      remark,
    });
  },

  // Director (General Manager) approve/reject — mirrors the manager endpoint.
  directorReviewLeaveRequest: async (
    uuid: string,
    approve: boolean,
    remark: string
  ): Promise<void> => {
    await apiClient.patch(`/leave-requests/director-approves/${uuid}`, {
      approve,
      remark,
    });
  },

  createLeaveRequest: async (
    data: LeaveRequestPayload,
    attachment?: File
  ): Promise<void> => {
    const formData = new FormData();
    formData.append("manager_approver_uuid", data.manager_approver_uuid);
    formData.append("leave_entitlement_uuid", data.leave_entitlement_uuid);
    formData.append("resume_date", data.resume_date);
    formData.append("total_days", String(data.total_days));
    formData.append("reason", data.reason);
    data.request_dates.forEach((d, i) => {
      formData.append(`request_dates[${i}][date]`, d.date);
      formData.append(`request_dates[${i}][is_half_day]`, d.is_half_day ? "1" : "0");
      formData.append(`request_dates[${i}][is_first_half]`, d.is_first_half ? "1" : "0");
    });
    if (data.handover_by_uuid)
      formData.append("handover_by_uuid", data.handover_by_uuid);
    if (data.handover_remark)
      formData.append("handover_remark", data.handover_remark);
    if (attachment) formData.append("attachment", attachment);
    formData.append("_method", "POST");

    await apiClient.post("/leave-requests", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  // Match the listing scope: true exports Staff List, false exports My List.
  exportExcel: async (params: {
    created_from?: string;
    created_to?: string;
    show_all: boolean;
  }): Promise<void> => {
    const response = await apiClient.get("/leave-requests/export-excel", {
      params: {
        ...(params.created_from ? { created_from: params.created_from } : {}),
        ...(params.created_to ? { created_to: params.created_to } : {}),
        show_all: params.show_all ? 1 : 0,
      },
      responseType: "blob",
    });

    downloadBlobResponse(response, "leave-requests.xlsx");
  },
};
