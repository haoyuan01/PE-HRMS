"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { claimPolicyApi } from "@/lib/api/claimPolicy";
import type { ClaimPolicy } from "@/types/claim-policy";

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <span className="text-sm text-on-surface">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? "bg-ds-primary" : "bg-surface-container-high"
        }`}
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
  const [policy, setPolicy] = useState<ClaimPolicy | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    claimPolicyApi
      .get()
      .then(setPolicy)
      .catch(() => setError("Could not load claim policy."))
      .finally(() => setLoading(false));
  }, []);

  const update = <K extends keyof ClaimPolicy>(key: K, value: ClaimPolicy[K]) => {
    setPolicy((current) => (current ? { ...current, [key]: value } : current));
    setSaved(false);
  };

  const save = async () => {
    if (!policy) return;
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
              These rules apply only to the manager stage and are independent of the director threshold below. To forward mixed decisions, reject only when all items are rejected; choose Continue to Director to always forward, even if all items are rejected.
            </p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <label className="space-y-2 text-sm font-medium text-on-surface">
                Reject the claim when
                <select
                  value={policy.manager_rejection_rule}
                  onChange={(event) => update("manager_rejection_rule", event.target.value as ClaimPolicy["manager_rejection_rule"])}
                  className="h-10 w-full rounded-lg border-0 bg-surface-container-low px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ds-primary/30"
                >
                  <option value="any_rejected">At least one item is rejected</option>
                  <option value="all_rejected">All items are rejected</option>
                </select>
              </label>
              <label className="space-y-2 text-sm font-medium text-on-surface">
                If threshold is reached
                <select
                  value={policy.manager_rejection_action}
                  onChange={(event) => update("manager_rejection_action", event.target.value as ClaimPolicy["manager_rejection_action"])}
                  className="h-10 w-full rounded-lg border-0 bg-surface-container-low px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ds-primary/30"
                >
                  <option value="reject_claim">Reject claim and stop approval</option>
                  <option value="send_to_director">Continue to director review</option>
                </select>
              </label>
            </div>
            <p className="mt-4 rounded-xl bg-surface-container-low p-4 text-sm leading-relaxed text-on-surface-variant">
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
                onChange={(event) => update("director_rejection_rule", event.target.value as ClaimPolicy["director_rejection_rule"])}
                className="h-10 w-full rounded-lg border-0 bg-surface-container-low px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ds-primary/30"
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
              onChange={(value) => update("notify_applicant_after_director_review", value)}
              label="Email the applicant after director review"
            />
            <div className="border-t border-outline-variant/30">
              <Toggle
                checked={policy.notify_accountants_after_director_approval}
                onChange={(value) => update("notify_accountants_after_director_approval", value)}
                label="CC all accounts when the claim is approved"
              />
            </div>
            <div className="border-t border-outline-variant/30">
              <Toggle
                checked={policy.notify_accountants_after_director_rejection}
                onChange={(value) => update("notify_accountants_after_director_rejection", value)}
                label="CC all accounts when the claim is rejected"
              />
            </div>
          </section>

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
        </div>
      )}
    </div>
  );
}
