export type LeaveRequestStatus =
  | "pending_handover_approved"
  | "handover_rejected"
  | "pending_manager_approved"
  | "manager_rejected"
  | "pending_director_approved"
  | "director_rejected"
  | "director_approved";

export interface CalendarLeaveRequestUser {
  uuid: string;
  email: string;
  personal: {
    full_name: string | null;
    first_name: string | null;
    last_name: string | null;
    image_path: string | null;
  } | null;
}

export interface CalendarLeaveRequest {
  uuid: string;
  start_date: string;
  end_date: string;
  resume_date: string | null;
  total_days: string;
  is_half_day: boolean;
  is_first_half: boolean;
  reason: string | null;
  attachment_url: string | null;
  manager_action_at: string | null;
  manager_approved: boolean;
  director_action_at: string | null;
  director_approved: boolean;
  user: CalendarLeaveRequestUser;
  leave_entitlement: {
    leave_policy: { name: string; code: string } | null;
  } | null;
}

export interface CalendarDaySummary {
  date: string;
  total: number;
  leave_requests: CalendarLeaveRequest[];
}

export interface CalendarSummaryResponse {
  success: boolean;
  message: string;
  data: Record<string, CalendarDaySummary>;
}

export interface LeaveRequestDay {
  uuid: string;
  date: string;
  is_half_day: boolean;
  is_first_half: boolean;
}

// A row in the Leave Requests table. Start/end are derived from the first/last
// leave_request_dates entry (the API no longer sends a top-level range).
export interface LeaveRequest {
  uuid: string;
  status?: LeaveRequestStatus | null;
  resume_date: string | null;
  total_days: string;
  reason: string | null;
  leave_request_dates: LeaveRequestDay[];
  attachment_url: string | null;
  manager_action_at: string | null;
  manager_approved: boolean;
  director_action_at: string | null;
  director_approved: boolean;
  handover_action_at: string | null;
  handover_approved: boolean;
  handover_by: { uuid: string } | null;
  is_active: boolean;
  created_at: string;
  user: {
    uuid: string;
    email: string;
    personal: {
      full_name: string | null;
      first_name: string | null;
      last_name: string | null;
      image_path: string | null;
    } | null;
    employment: {
      department: { name: string } | null;
    } | null;
  };
  leave_entitlement: {
    leave_policy: { name: string; code: string } | null;
  } | null;
}

export interface LeaveStatusSummary {
  total: number;
  pending: number;
  pending_handover: number;
  pending_manager: number;
  pending_director: number;
  manager_approved: number;
  handover_rejected: number;
  manager_rejected: number;
  director_rejected: number;
  approved: number;
  rejected: number;
}

export interface LeaveRequestPerson {
  uuid: string;
  email: string;
  personal: {
    full_name: string | null;
    first_name: string | null;
    last_name: string | null;
    image_path: string | null;
  } | null;
  employment?: {
    position: { name: string } | null;
    department: { name: string } | null;
  } | null;
}

export interface LeaveRequestDetail {
  uuid: string;
  status?: LeaveRequestStatus | null;
  resume_date: string | null;
  total_days: string;
  reason: string | null;
  attachment_url: string | null;
  handover_remark: string | null;
  manager_remark: string | null;
  director_remark: string | null;
  manager_action_at: string | null;
  manager_approved: boolean;
  director_action_at: string | null;
  director_approved: boolean;
  handover_action_at: string | null;
  handover_approved: boolean;
  created_at: string;
  leave_request_dates: LeaveRequestDay[];
  user: LeaveRequestPerson;
  manager_approver: LeaveRequestPerson | null;
  /** Who actually approved/rejected at each stage; null until they act. */
  manager_action_by?: LeaveRequestPerson | null;
  director_action_by?: LeaveRequestPerson | null;
  handover_by: LeaveRequestPerson | null;
  leave_entitlement: {
    /** Days left for this leave type, e.g. "6.00". */
    balance_days?: string | null;
    leave_policy: { name: string; code: string } | null;
  } | null;
}
