import { apiClient } from "@/lib/api/client";
import type { ClaimPolicy, ClaimPolicyResponse } from "@/types/claim-policy";

export const claimPolicyApi = {
  get: async (): Promise<ClaimPolicy> => {
    const response = await apiClient.get<ClaimPolicyResponse>("/claim-policies");
    return response.data.data;
  },

  update: async (policy: ClaimPolicy): Promise<ClaimPolicy> => {
    const response = await apiClient.put<ClaimPolicyResponse>(
      `/claim-policies/${policy.uuid}`,
      policy
    );
    return response.data.data;
  },
};
