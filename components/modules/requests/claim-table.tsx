"use client";

import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table";
import { useState } from "react";
import Image from "next/image";
import { format } from "date-fns";
import { MapPin, ChevronRight } from "lucide-react";
import {
  RecordCard,
  RecordCardField,
  RecordCardFields,
} from "@/components/common/record-card";
import type { ClaimHeader } from "@/types/claim";
import { claimStatus } from "@/lib/claim-status";

function formatAmount(amount: string | number) {
  const value = Number(amount);
  if (Number.isNaN(value)) return `RM ${amount}`;
  return `RM ${value.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : format(date, "dd MMM yyyy");
}

function hasAdjustedPayableAmount(claim: ClaimHeader) {
  return Boolean(claim.director_reviewed_at) && (
    claim.status === "director_partially_approved" ||
    Number(claim.payable_amount ?? 0) < Number(claim.total_amount)
  );
}

function ClaimantAvatar({
  claim,
  align = "center",
  wrapName = false,
}: {
  claim: ClaimHeader;
  // Table cells centre their content; the mobile card aligns left and wraps
  // long names instead of truncating them.
  align?: "center" | "start";
  wrapName?: boolean;
}) {
  const personal = claim.user?.personal;
  const name = personal?.full_name ?? claim.user?.email ?? "—";
  const image = personal?.image_path;
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const fallbackImage = "/avatar-placeholder.svg";
  const src = image && image !== failedImage ? image : fallbackImage;

  return (
    <div
      className={`flex items-center gap-3 ${
        align === "start" ? "min-w-0 flex-1" : "justify-center"
      }`}
    >
      <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-surface-container-high">
        <Image
          src={src}
          alt={name}
          fill
          className="object-cover"
          sizes="32px"
          // Load API avatar URLs directly so host validation cannot bypass onError.
          unoptimized
          onError={() => {
            if (src !== fallbackImage) setFailedImage(src);
          }}
        />
      </div>
      <span
        className={`${wrapName ? "min-w-0 flex-1 whitespace-normal break-words" : "truncate"} font-medium text-on-surface`}
      >
        {name}
      </span>
    </div>
  );
}

const columns: ColumnDef<ClaimHeader>[] = [
  {
    id: "staff",
    header: "Staff Name",
    cell: ({ row }) => <ClaimantAvatar claim={row.original} align="start" />,
  },
  {
    id: "application_date",
    header: "Date of Application",
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-on-surface">
        {formatDate(row.original.created_at)}
      </span>
    ),
  },
  {
    accessorKey: "name",
    header: "Travel Location",
    cell: ({ row }) => (
      <span className="block truncate text-on-surface-variant">
        {row.original.name}
      </span>
    ),
  },
  {
    accessorKey: "total_amount",
    header: "Claim Total",
    cell: ({ row }) => (
      <div>
        <span className="text-on-surface">{formatAmount(row.original.total_amount)}</span>
        {hasAdjustedPayableAmount(row.original) && (
          <span className="mt-1 block text-xs font-medium text-emerald-700">
            Payable: {formatAmount(row.original.payable_amount ?? 0)}
          </span>
        )}
      </div>
    ),
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = claimStatus(row.original);
      return (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${status.className}`}
        >
          {status.label}
        </span>
      );
    },
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row, table }) => {
      const meta = table.options.meta as {
        onView?: (uuid: string) => void;
      };
      return (
        <div className="flex items-center justify-center">
          <button
            onClick={() => meta.onView?.(row.original.uuid)}
            className="text-sm font-medium text-ds-primary transition-colors hover:text-ds-primary-dim"
          >
            View Details
          </button>
        </div>
      );
    },
  },
];

// Mobile presentation of a single claim. The table columns become a tappable
// card with a stacked name/status header and readable claim details.
function ClaimCard({
  claim,
  onView,
}: {
  claim: ClaimHeader;
  onView?: (uuid: string) => void;
}) {
  const status = claimStatus(claim);

  return (
    <RecordCard
      onClick={() => onView?.(claim.uuid)}
      stackedHeader
      className="border border-outline-variant/20"
      title={<ClaimantAvatar claim={claim} align="start" wrapName />}
      status={
        <span
          className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${status.className}`}
        >
          {status.label}
        </span>
      }
      meta={
        <>
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 flex-1 whitespace-normal break-words">
            {claim.name}
          </span>
        </>
      }
      action={
        <>
          View Details
          <ChevronRight className="h-4 w-4" />
        </>
      }
    >
      <RecordCardFields>
        <RecordCardField
          label="Date of Application"
          value={formatDate(claim.created_at)}
          wide
        />
        <RecordCardField
          label="Claim Total"
          value={formatAmount(claim.total_amount)}
          wide
        />
        <RecordCardField
          label="Travel Start"
          value={formatDate(claim.start_date)}
        />
        <RecordCardField
          label="Travel End"
          value={formatDate(claim.end_date)}
        />
        {hasAdjustedPayableAmount(claim) && (
          <RecordCardField
            label="Payable"
            value={formatAmount(claim.payable_amount ?? 0)}
            wide
          />
        )}
      </RecordCardFields>
    </RecordCard>
  );
}

interface ClaimTableProps {
  claims: ClaimHeader[];
  isLoading: boolean;
  onView?: (uuid: string) => void;
}

export function ClaimTable({ claims, isLoading, onView }: ClaimTableProps) {
  const table = useReactTable({
    data: claims,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.uuid,
    meta: { onView },
  });

  if (isLoading) {
    return (
      <div className="space-y-3 p-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-14 animate-pulse rounded-lg bg-surface-container-low"
          />
        ))}
      </div>
    );
  }

  if (claims.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-on-surface-variant">
        <p className="text-sm">No claims found.</p>
      </div>
    );
  }

  return (
    <>
      {/* Card list — phones and small tablets */}
      <div className="space-y-3 p-4 md:hidden">
        {claims.map((claim) => (
          <ClaimCard key={claim.uuid} claim={claim} onView={onView} />
        ))}
      </div>

      {/* Table — md and up */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full table-fixed">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b border-outline-variant/20">
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-on-surface-variant ${header.column.id === "staff" ? "text-left" : "text-center"} ${
                      header.column.id === "name"
                        ? "w-[24%]"
                        : header.column.id === "staff"
                          ? "w-[20%]"
                          : header.column.id === "application_date"
                            ? "w-[16%]"
                            : "w-[13.33%]"
                    }`}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className="transition-colors hover:bg-surface-container-low/50"
              >
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className={`px-4 py-3 text-sm ${cell.column.id === "staff" ? "text-left" : "text-center"}`}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
