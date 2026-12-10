"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { claimPolicyApi } from "@/lib/api/claimPolicy";
import { usePermissions } from "@/hooks/usePermissions";
import { useRequirePermission } from "@/hooks/useRequirePermission";
import type { ClaimPolicy } from "@/types/claim-policy";

function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <span className="text-sm text-on-surface">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? "bg-ds-primary" : "bg-surface-container-high"
        } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? "translate-x-5" : ""
          }`}
        />
      </button>
    </div>
  );
}

export default function ClaimPolicyPage() {
  const allowed = useRequirePermission("claim_policy_read", "/dashboard");
  const { can } = usePermissions();
  const canUpdate = can("claim_policy_update");
  const [policy, setPolicy] = useState<ClaimPolicy | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!allowed) return;

    claimPolicyApi
      .get()
      .then(setPolicy)
      .catch(() => setError("Could not load claim policy."))
      .finally(() => setLoading(false));
  }, [allowed]);

  const update = <K extends keyof ClaimPolicy>(key: K, value: ClaimPolicy[K]) => {
    if (!canUpdate) return;
    setPolicy((current) => (current ? { ...current, [key]: value } : current));
    setSaved(false);
  };

  const save = async () => {
    if (!policy || !canUpdate) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      setPolicy(await claimPolicyApi.update(policy));
      setSaved(true);
    } catch {
      setError("Could not save claim policy. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const managerOutcome = !policy
    ? ""
    : policy.manager_rejection_action === "send_to_director"
      ? "Regardless of how many items the manager rejects, the claim proceeds to director review. The director determines the final claim status."
      : policy.manager_rejection_rule === "any_rejected"
        ? "If at least one item is rejected (including when all items are rejected), the claim becomes Manager Rejected and stops before director review."
        : "If all items are rejected, the claim becomes Manager Rejected. If the manager approves at least one item, it proceeds to director review."

  const directorOutcome = policy?.director_rejection_rule === "all_rejected"
    ? "After all items are reviewed: all rejected → Director Rejected; a mix of approved and rejected → Director Partially Approved; all approved → Director Approved."
    : "After all items are reviewed: one or more rejected (including all rejected) → Director Rejected; all approved → Director Approved."

  if (!allowed) return null;

  if (loading) {
    return <div className="h-40 animate-pulse rounded-2xl bg-surface-container-low" />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-on-surface-variant">
          Configuration
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-on-surface">
          Claim Policy
        </h1>
        <p className="mt-2 text-sm text-on-surface-variant">
          Set how item decisions affect the claim and who receives the final notification.
        </p>
      </div>

      {error && <p className="rounded-xl bg-ds-error/10 p-3 text-sm text-ds-error">{error}</p>}

      {policy && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-[var(--shadow-ambient)] sm:p-6">
            <h2 className="font-semibold text-on-surface">Manager decisions</h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              Choose how many rejected items are needed for the manager to reject the whole claim. The director has a separate threshold below.
            </p>
            <label className="mt-5 block max-w-md space-y-2 text-sm font-medium text-on-surface">
              Reject the claim when
              <select
                value={policy.manager_rejection_rule}
                disabled={!canUpdate}
                onChange={(event) => update("manager_rejection_rule", event.target.value as ClaimPolicy["manager_rejection_rule"])}
                className="h-10 w-full rounded-lg border-0 bg-surface-container-low px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ds-primary/30 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="any_rejected">At least one item is rejected</option>
                <option value="all_rejected">All items are rejected</option>
              </select>
            </label>
          </section>

          <section className="rounded-2xl bg-surface-container-lowest px-5 py-3 shadow-[var(--shadow-ambient)] sm:px-6">
            <h2 className="pt-2 font-semibold text-on-surface">After manager review</h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              Choose whether a claim that reaches the manager rejection threshold stops or continues to the director.
            </p>
            <Toggle
              checked={policy.manager_rejection_action === "send_to_director"}
              disabled={!canUpdate}
              onChange={(value) => update("manager_rejection_action", value ? "send_to_director" : "reject_claim")}
              label="Continue to director review even when the threshold is reached"
            />
            <p className="border-t border-outline-variant/30 py-3 text-sm leading-relaxed text-on-surface-variant">
              {managerOutcome}
            </p>
          </section>

          <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-[var(--shadow-ambient)] sm:p-6">
            <h2 className="font-semibold text-on-surface">Director decisions</h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              The director’s item decisions determine the final claim status.
            </p>
            <label className="mt-5 block max-w-md space-y-2 text-sm font-medium text-on-surface">
              Reject the claim when
              <select
                value={policy.director_rejection_rule}
                disabled={!canUpdate}
                onChange={(event) => update("director_rejection_rule", event.target.value as ClaimPolicy["director_rejection_rule"])}
                className="h-10 w-full rounded-lg border-0 bg-surface-container-low px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ds-primary/30 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="any_rejected">At least one item is rejected</option>
                <option value="all_rejected">All items are rejected</option>
              </select>
            </label>
            <p className="mt-4 rounded-xl bg-surface-container-low p-4 text-sm leading-relaxed text-on-surface-variant">
              {directorOutcome}
            </p>
          </section>

          <section className="rounded-2xl bg-surface-container-lowest px-5 py-3 shadow-[var(--shadow-ambient)] sm:px-6">
            <h2 className="pt-2 font-semibold text-on-surface">After director review</h2>
            <Toggle
              checked={policy.notify_applicant_after_director_review}
              disabled={!canUpdate}
              onChange={(value) => update("notify_applicant_after_director_review", value)}
              label="Email the applicant after director review"
            />
            <div className="border-t border-outline-variant/30">
              <Toggle
                checked={policy.notify_accountants_after_director_approval}
                disabled={!canUpdate}
                onChange={(value) => update("notify_accountants_after_director_approval", value)}
                label="CC all accounts when the claim is approved or partially approved"
              />
            </div>
            <div className="border-t border-outline-variant/30">
              <Toggle
                checked={policy.notify_accountants_after_director_rejection}
                disabled={!canUpdate}
                onChange={(value) => update("notify_accountants_after_director_rejection", value)}
                label="CC all accounts when the claim is rejected"
              />
            </div>
          </section>

          {canUpdate && (
            <div className="flex items-center justify-end gap-3">
              {saved && <span className="text-sm text-emerald-600">Policy saved.</span>}
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-br from-ds-primary to-ds-primary-dim px-4 py-2.5 text-sm font-medium text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Policy"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
