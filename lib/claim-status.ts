import type { ClaimHeader, ClaimItem } from "@/types/claim";

export interface StatusBadge {
  label: string;
  className: string;
}

/** Status filter values for GET /claim-headers?status=…; "all" sends none. */
export const CLAIM_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All Statuses" },
  { value: "pending_manager_approval", label: "Pending Manager Approval" },
  { value: "manager_rejected", label: "Manager Rejected" },
  { value: "pending_manager_reviewed", label: "Pending Manager Reviewed" },
  { value: "pending_director_approval", label: "Pending Director Approval" },
  { value: "director_rejected", label: "Director Rejected" },
  { value: "director_partially_approved", label: "Director Partially Approved" },
  { value: "director_approved", label: "Director Approved" },
  { value: "pending_director_review", label: "Pending Director Review" },
];

const GREEN = "bg-emerald-500/10 text-emerald-600";
const PRIMARY = "bg-ds-primary/10 text-ds-primary";
const RED = "bg-ds-error/10 text-ds-error";
const BLUE = "bg-sky-500/10 text-sky-600";
const AMBER = "bg-amber-500/10 text-amber-600";
const PARTIAL = "bg-amber-500/10 text-amber-700";

/**
 * Claim status from the backend's current stage, with legacy definition fallback. Flow:
 * manager reviews → director (General Manager) reviews → accountant pays.
 * Manager and director outcomes reflect the configured claim policy.
 *
 * Falls back to the older fields for responses without the definitions.
 */
export function claimStatus(claim: ClaimHeader): StatusBadge {
  if (claim.paid_at) return { label: "Paid", className: GREEN };

  switch (claim.status) {
    case "pending_manager_approval":
      return { label: "Pending Manager Approval", className: AMBER };
    case "pending_manager_reviewed":
      return { label: "Pending Manager Reviewed", className: AMBER };
    case "manager_rejected":
      return { label: "Manager Rejected", className: RED };
    case "pending_director_approval":
      return { label: "Pending Director Approval", className: BLUE };
    case "pending_director_review":
      return { label: "Pending Director Review", className: BLUE };
    case "director_rejected":
      return { label: "Director Rejected", className: RED };
    case "director_partially_approved":
      return { label: "Director Partially Approved", className: PARTIAL };
    case "director_approved":
      return { label: "Director Approved", className: GREEN };
  }

  switch (claim.director_review_definition) {
    case "director_partially_approved":
      return { label: "Partially Approved", className: PARTIAL };
    case "director_approved":
      return { label: "Approved", className: PRIMARY };
    case "director_rejected":
      return { label: "Rejected", className: RED };
  }

  switch (claim.manager_review_definition) {
    case "manager_rejected":
      return { label: "Rejected by Manager", className: RED };
    case "manager_reviewed":
    case "manager_approved":
      return { label: "Pending GM Review", className: BLUE };
    case "manager_pending_review":
      return { label: "Pending Manager Reviewed", className: AMBER };
  }

  // Fallback: no definitions in this response.
  if (claim.rejected_at) return { label: "Rejected", className: RED };
  if (claim.approved_at) return { label: "Approved", className: PRIMARY };
  if (claim.manager_reviewed_by && !claim.director_reviewed_by)
    return { label: "Pending GM Review", className: BLUE };
  if (claim.director_reviewed_by) return { label: "Reviewed", className: BLUE };
  return { label: "Pending Manager Reviewed", className: AMBER };
}

/** True when the configured manager rule marks the claim rejected. */
export function isManagerRejected(claim: ClaimHeader): boolean {
  return claim.manager_review_definition === "manager_rejected";
}

/**
 * An item's current outcome: the director's decision once made, otherwise
 * the manager's. Falls back to the action_at/approved flags.
 */
export function claimItemStatus(item: ClaimItem): StatusBadge {
  const director = item.director_approve_definition;
  if (director === "director_approved") return { label: "Approved", className: GREEN };
  if (director === "director_rejected") return { label: "Rejected", className: RED };
  if (director === undefined && item.director_action_at)
    return item.director_approved
      ? { label: "Approved", className: GREEN }
      : { label: "Rejected", className: RED };

  const manager = item.manager_approve_definition;
  if (manager === "manager_approved") return { label: "Approved", className: GREEN };
  if (manager === "manager_rejected") return { label: "Rejected", className: RED };
  if (manager === undefined && item.manager_action_at)
    return item.manager_approved
      ? { label: "Approved", className: GREEN }
      : { label: "Rejected", className: RED };

  return { label: "Pending", className: AMBER };
}
