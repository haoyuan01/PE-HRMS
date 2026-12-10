export type ClaimRejectionRule = "any_rejected" | "all_rejected";
export type ManagerRejectionAction = "reject_claim" | "send_to_director";

export interface ClaimPolicy {
  uuid: string;
  manager_rejection_rule: ClaimRejectionRule;
  manager_rejection_action: ManagerRejectionAction;
  director_rejection_rule: ClaimRejectionRule;
  notify_applicant_after_director_review: boolean;
  notify_accountants_after_director_approval: boolean;
  notify_accountants_after_director_rejection: boolean;
}

export interface ClaimPolicyResponse {
  success: boolean;
  message?: string;
  data: ClaimPolicy;
}
