"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  ChevronDown,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  FileText,
  SlidersHorizontal,
  Search,
  X,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useCertificateUsers } from "@/hooks/useCertificateUsers";
import { usePermissions } from "@/hooks/usePermissions";
import { certificateApi } from "@/lib/api/certificate";
import { CertificateFormModal } from "@/components/modules/account/certificate-form-modal";
import {
  CertificateFilterModal,
  type CertificateFilters,
} from "@/components/modules/certificate/certificate-filter-modal";
import { TablePagination } from "@/components/common/table-pagination";
import {
  RecordCard,
  RecordCardField,
  RecordCardFields,
} from "@/components/common/record-card";
import type { CertificateUser, UserCertificate } from "@/types/certificate";

// "Days left to expire" for one certificate. The backend sends days_to_expiry,
// which is negative once past valid_until and null when the certificate was
// saved with no expiry date.
function DaysToExpiry({ value }: { value?: number | null }) {
  if (value == null) {
    return <span className="text-on-surface-variant">—</span>;
  }
  const days = Number(value);
  if (Number.isNaN(days)) {
    return <span className="text-on-surface-variant">—</span>;
  }
  if (days < 0) {
    return <span className="font-medium text-ds-error">Expired</span>;
  }
  if (days === 0) {
    return <span className="font-medium text-ds-error">Expires today</span>;
  }
  return (
    <span
      className={
        // A month out is the point where it needs chasing up.
        days <= 30 ? "font-medium text-amber-600" : "text-on-surface"
      }
    >
      {days} {days === 1 ? "day" : "days"}
    </span>
  );
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return format(new Date(value), "dd MMM yyyy");
}

function Avatar({ user }: { user: CertificateUser }) {
  const [failed, setFailed] = useState(false);
  const personal = user.personal;
  const name = personal?.full_name ?? user.email;
  const image = personal?.image_path;
  const initials =
    (personal?.first_name?.[0] ?? "") + (personal?.last_name?.[0] ?? "") ||
    (user.email[0]?.toUpperCase() ?? "?");
  return (
    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-surface-container-high">
      {image && !failed ? (
        <Image
          src={image}
          alt={name}
          fill
          className="object-cover"
          sizes="36px"
          unoptimized
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-xs font-medium text-on-surface-variant">
          {initials}
        </span>
      )}
    </div>
  );
}

// One certificate inside an expanded staff card on mobile. A white block on the
// tinted card, matching the field tiles; its own values are plain label/value
// pairs rather than nested tiles, which would be white on white.
function CertificateEntry({
  cert: c,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}: {
  cert: UserCertificate;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="rounded-lg bg-surface-container-lowest p-3">
      <div className="flex items-start gap-2">
        {c.attachment_path && (
          <a
            href={c.attachment_path}
            target="_blank"
            rel="noopener noreferrer"
            title="View file"
            className="mt-0.5 shrink-0 text-ds-primary transition-colors hover:text-ds-primary-dim"
          >
            <FileText className="h-4 w-4" />
          </a>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-on-surface">{c.name}</p>
          <p className="truncate text-xs text-on-surface-variant">
            {c.organization || "—"}
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-on-surface-variant">
            Date Applied
          </p>
          <p className="mt-0.5 truncate text-xs text-on-surface">
            {formatDate(c.date_applied)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-on-surface-variant">
            Valid Until
          </p>
          <p className="mt-0.5 truncate text-xs text-on-surface">
            {formatDate(c.valid_until)}
          </p>
        </div>
        <div className="col-span-2 min-w-0">
          <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-on-surface-variant">
            Days Left To Expire
          </p>
          <p className="mt-0.5 truncate text-xs">
            <DaysToExpiry value={c.days_to_expiry} />
          </p>
        </div>
      </div>

      {(canUpdate || canDelete) && (
        <div className="mt-2 flex items-center justify-end gap-1">
          {canUpdate && (
            <button
              onClick={onEdit}
              className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
              title="Edit"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {canDelete && (
            <button
              onClick={onDelete}
              className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-ds-error/10 hover:text-ds-error"
              title="Delete"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Mobile stand-in for one staff row — see RESPONSIVE.md. The disclosure toggle
// lives in children rather than the `action` slot, because it has to sit above
// the certificate list it reveals.
function StaffCertificateCard({
  user: u,
  isOpen,
  canCreate,
  canUpdate,
  canDelete,
  onToggle,
  onAdd,
  onEdit,
  onDelete,
}: {
  user: CertificateUser;
  isOpen: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onToggle: () => void;
  onAdd: () => void;
  onEdit: (cert: UserCertificate) => void;
  onDelete: (cert: UserCertificate) => void;
}) {
  const certs = u.certificates ?? [];

  return (
    <RecordCard
      title={
        <div className="flex items-center gap-3">
          <Avatar user={u} />
          <p className="min-w-0 truncate font-medium text-on-surface">
            {u.personal?.full_name ?? u.email}
          </p>
        </div>
      }
      status={
        <span className="inline-flex shrink-0 rounded-full bg-surface-container-high px-2.5 py-0.5 text-xs font-bold text-on-surface">
          {certs.length} {certs.length === 1 ? "cert" : "certs"}
        </span>
      }
    >
      <RecordCardFields>
        <RecordCardField
          label="Department"
          value={u.employment?.department?.name ?? "—"}
        />
        <RecordCardField
          label="Branch Office"
          value={u.employment?.office?.name ?? "—"}
        />
      </RecordCardFields>

      <div className="flex justify-end">
        <button
          onClick={onToggle}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ds-primary transition-colors hover:text-ds-primary-dim"
        >
          View Cert
          <ChevronDown
            className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {isOpen && (
        <div className="space-y-2">
          {certs.map((c) => (
            <CertificateEntry
              key={c.uuid}
              cert={c}
              canUpdate={canUpdate}
              canDelete={canDelete}
              onEdit={() => onEdit(c)}
              onDelete={() => onDelete(c)}
            />
          ))}
          {certs.length === 0 && (
            <p className="py-2 text-center text-xs text-on-surface-variant">
              No certificates yet.
            </p>
          )}
          {canCreate && (
            <button
              onClick={onAdd}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-surface-container-lowest px-4 py-2.5 text-xs font-medium text-ds-primary transition-colors hover:bg-surface-container-high"
            >
              <Plus className="h-3.5 w-3.5" />
              Add New Certificate
            </button>
          )}
        </div>
      )}
    </RecordCard>
  );
}

function DeleteConfirm({
  certificate,
  onClose,
  onDeleted,
}: {
  certificate: UserCertificate;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const remove = async () => {
    setIsDeleting(true);
    try {
      await certificateApi.deleteCertificate(certificate.uuid);
      toast.success("Certificate deleted.");
      onDeleted();
    } catch {
      toast.error("Failed to delete certificate.");
    } finally {
      setIsDeleting(false);
    }
  };
  return (
    <div
      ref={overlayRef}
      onClick={(e) => e.target === overlayRef.current && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl bg-surface-container-lowest p-6 shadow-[var(--shadow-ambient)]">
        <h2 className="font-display text-lg font-bold text-on-surface">
          Delete Certificate
        </h2>
        <p className="mt-2 text-sm text-on-surface-variant">
          Are you sure you want to delete{" "}
          <span className="font-medium text-on-surface">{certificate.name}</span>?
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            disabled={isDeleting}
            className="rounded-lg px-4 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={remove}
            disabled={isDeleting}
            className="flex items-center gap-2 rounded-lg bg-ds-error px-5 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

export function CertificateUsersTable() {
  const { users, isLoading, error, refetch } = useCertificateUsers();
  const { can } = usePermissions();
  const canCreate = can("user_certificate_create");
  const canUpdate = can("user_certificate_update");
  const canDelete = can("user_certificate_delete");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const defaultFilters: CertificateFilters = { department: "all", branch: "all" };
  const [filters, setFilters] = useState<CertificateFilters>(defaultFilters);
  const { department, branch } = filters;
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;
  // Modals
  const [addFor, setAddFor] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ userUuid: string; cert: UserCertificate } | null>(null);
  const [del, setDel] = useState<UserCertificate | null>(null);

  const isFiltered = department !== "all" || branch !== "all";

  // Department / branch options derived from the loaded users.
  const departments = useMemo(
    () =>
      Array.from(
        new Set(
          users
            .map((u) => u.employment?.department?.name)
            .filter((n): n is string => !!n)
        )
      ).sort(),
    [users]
  );
  const branches = useMemo(
    () =>
      Array.from(
        new Set(
          users
            .map((u) => u.employment?.office?.name)
            .filter((n): n is string => !!n)
        )
      ).sort(),
    [users]
  );

  const rows = useMemo(
    () =>
      users.filter((u) => {
        if (department !== "all" && u.employment?.department?.name !== department)
          return false;
        if (branch !== "all" && u.employment?.office?.name !== branch)
          return false;
        const q = search.trim().toLowerCase();
        if (
          q &&
          !(u.personal?.full_name ?? u.email).toLowerCase().includes(q) &&
          !u.email.toLowerCase().includes(q)
        )
          return false;
        return true;
      }),
    [users, department, branch, search]
  );

  // Chips summarising the applied filters, shown in the toolbar.
  const activeChips = [
    department !== "all" ? department : null,
    branch !== "all" ? branch : null,
  ].filter((c): c is string => !!c);

  // Reset to the first page whenever the filtered result set changes.
  useEffect(() => {
    setPage(1);
  }, [department, branch, search]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = rows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const toggle = (uuid: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(uuid) ? next.delete(uuid) : next.add(uuid);
      return next;
    });

  if (error) {
    return (
      <div className="rounded-2xl bg-surface-container-lowest p-8 shadow-[var(--shadow-ambient)]">
        <p className="text-sm text-ds-error">{error}</p>
        <button
          onClick={refetch}
          className="mt-3 text-sm font-medium text-ds-primary transition-colors hover:text-ds-primary-dim"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search + Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="text"
            placeholder="Search staff name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full rounded-lg border-0 bg-surface-container-low pl-9 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-1 focus:ring-ds-primary/30 transition-all"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
          {activeChips.map((chip) => (
            <span
              key={chip}
              className="inline-flex items-center rounded-full bg-surface-container-high px-3 py-1 text-xs font-medium text-on-surface-variant"
            >
              {chip}
            </span>
          ))}
          {isFiltered && (
            <button
              type="button"
              onClick={() => setFilters(defaultFilters)}
              className="flex items-center gap-1.5 rounded-lg border border-ds-error/30 px-3 py-2 text-sm font-medium text-ds-error transition-colors hover:bg-ds-error/10"
            >
              <X className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            className="flex items-center gap-2 rounded-lg border border-outline-variant/30 px-4 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>
        </div>
      </div>

      {/* Table Card */}
      <div className="rounded-2xl bg-surface-container-lowest shadow-[var(--shadow-ambient)]">
        {isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-lg bg-surface-container-low" />
            ))}
          </div>
        ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-on-surface-variant">
          <p className="text-sm">No employees found.</p>
        </div>
      ) : (
        <>
        {/* Card list — phones and small tablets */}
        <div className="space-y-3 p-4 md:hidden">
          {pagedRows.map((u) => (
            <StaffCertificateCard
              key={u.uuid}
              user={u}
              isOpen={expanded.has(u.uuid)}
              canCreate={canCreate}
              canUpdate={canUpdate}
              canDelete={canDelete}
              onToggle={() => toggle(u.uuid)}
              onAdd={() => setAddFor(u.uuid)}
              onEdit={(c) => setEdit({ userUuid: u.uuid, cert: c })}
              onDelete={(c) => setDel(c)}
            />
          ))}
        </div>

        {/* Table — md and up */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full">
            <thead>
              <tr className="border-b border-outline-variant/20">
                <th className="py-3 pl-6 pr-4 text-center text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Name
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Department
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Branch Office
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Certificates
                </th>
                <th className="py-3 pl-4 pr-6 text-center text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {pagedRows.map((u) => {
                const certs = u.certificates ?? [];
                const isOpen = expanded.has(u.uuid);
                return (
                  <Fragment key={u.uuid}>
                    <tr className="transition-colors hover:bg-surface-container-low/50">
                      <td className="py-3 pl-6 pr-4 text-center text-sm">
                        <div className="flex items-center gap-3">
                          <Avatar user={u} />
                          <p className="min-w-0 truncate font-medium text-on-surface">
                            {u.personal?.full_name ?? u.email}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-on-surface-variant">
                        {u.employment?.department?.name ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-on-surface-variant">
                        {u.employment?.office?.name ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-on-surface">
                        {certs.length}
                      </td>
                      <td className="py-3 pl-4 pr-6 text-center">
                        <button
                          onClick={() => toggle(u.uuid)}
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-ds-primary transition-colors hover:text-ds-primary-dim"
                        >
                          View Cert
                          <ChevronDown
                            className={`h-4 w-4 transition-transform ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      </td>
                    </tr>

                    {isOpen && (
                      <tr className="bg-surface-container-low/30">
                        <td colSpan={5} className="px-6 py-4">
                          <div className="overflow-hidden rounded-lg border border-outline-variant/20 bg-surface-container-lowest">
                            {certs.length > 0 && (
                              <table className="w-full table-fixed">
                                <thead>
                                  <tr className="border-b border-outline-variant/20 bg-surface-container-low/60">
                                    <th className="w-[22%] px-4 py-2 text-center text-[0.65rem] font-semibold uppercase tracking-wider text-on-surface-variant">
                                      Certificate
                                    </th>
                                    <th className="w-[18%] px-4 py-2 text-center text-[0.65rem] font-semibold uppercase tracking-wider text-on-surface-variant">
                                      Organization
                                    </th>
                                    <th className="w-[15%] px-4 py-2 text-center text-[0.65rem] font-semibold uppercase tracking-wider text-on-surface-variant">
                                      Date Applied
                                    </th>
                                    <th className="w-[15%] px-4 py-2 text-center text-[0.65rem] font-semibold uppercase tracking-wider text-on-surface-variant">
                                      Valid Until
                                    </th>
                                    <th className="w-[18%] px-4 py-2 text-center text-[0.65rem] font-semibold uppercase tracking-wider text-on-surface-variant">
                                      Days Left To Expire
                                    </th>
                                    <th className="w-[12%] px-4 py-2 text-center text-[0.65rem] font-semibold uppercase tracking-wider text-on-surface-variant">
                                      Action
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-outline-variant/20">
                                  {certs.map((c) => (
                                    <tr key={c.uuid} className="bg-surface-container-lowest">
                                      <td className="px-4 py-2.5 text-center text-xs font-medium text-on-surface">
                                        <div className="flex items-center gap-2">
                                          {c.attachment_path && (
                                            <a
                                              href={c.attachment_path}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              title="View file"
                                              className="shrink-0 text-ds-primary hover:text-ds-primary-dim"
                                            >
                                              <FileText className="h-4 w-4" />
                                            </a>
                                          )}
                                          <span className="truncate">{c.name}</span>
                                        </div>
                                      </td>
                                      <td className="truncate px-4 py-2.5 text-center text-xs text-on-surface-variant">
                                        {c.organization || "—"}
                                      </td>
                                      <td className="px-4 py-2.5 text-center text-xs text-on-surface">
                                        {formatDate(c.date_applied)}
                                      </td>
                                      <td className="px-4 py-2.5 text-center text-xs text-on-surface">
                                        {formatDate(c.valid_until)}
                                      </td>
                                      <td className="px-4 py-2.5 text-center text-xs">
                                        <DaysToExpiry value={c.days_to_expiry} />
                                      </td>
                                      <td className="px-4 py-2.5 text-center">
                                        <div className="flex items-center justify-center gap-1">
                                          {canUpdate && (
                                          <button
                                            onClick={() =>
                                              setEdit({ userUuid: u.uuid, cert: c })
                                            }
                                            className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
                                            title="Edit"
                                          >
                                            <Pencil className="h-4 w-4" />
                                          </button>
                                          )}
                                          {canDelete && (
                                          <button
                                            onClick={() => setDel(c)}
                                            className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-ds-error/10 hover:text-ds-error"
                                            title="Delete"
                                          >
                                            <Trash2 className="h-4 w-4" />
                                          </button>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                            {/* Full-width add line */}
                            {canCreate && (
                            <button
                              onClick={() => setAddFor(u.uuid)}
                              className={`flex w-full items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-ds-primary transition-colors hover:bg-surface-container-low ${
                                certs.length > 0
                                  ? "border-t border-outline-variant/20"
                                  : ""
                              }`}
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add New Certificate
                            </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
        )}
        {!error && !isLoading && rows.length > 0 && (
          <TablePagination
            shown={pagedRows.length}
            total={rows.length}
            label="staff"
            currentPage={currentPage}
            lastPage={totalPages}
            onPageChange={setPage}
          />
        )}
      </div>

      <CertificateFilterModal
        open={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        initialFilters={filters}
        departments={departments}
        branches={branches}
        onApply={(next) => {
          setFilters(next);
          setIsFilterOpen(false);
        }}
      />

      {/* Add */}
      {addFor && (
        <CertificateFormModal
          userUuid={addFor}
          onClose={() => setAddFor(null)}
          onSaved={() => {
            setAddFor(null);
            refetch();
          }}
        />
      )}

      {/* Edit */}
      {edit && (
        <CertificateFormModal
          userUuid={edit.userUuid}
          certificate={edit.cert}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            refetch();
          }}
        />
      )}

      {/* Delete */}
      {del && (
        <DeleteConfirm
          certificate={del}
          onClose={() => setDel(null)}
          onDeleted={() => {
            setDel(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}
