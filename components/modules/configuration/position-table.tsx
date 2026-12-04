"use client";

import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table";
import { Pencil, Trash2 } from "lucide-react";
import { RecordCard } from "@/components/common/record-card";
import type { Position } from "@/types/position";

function formatName(name: string) {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

const columns: ColumnDef<Position>[] = [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <span className="font-medium text-on-surface">
        {formatName(row.original.name)}
      </span>
    ),
  },
  {
    accessorKey: "description",
    header: "Description",
    cell: ({ row }) => {
      const value = row.original.description;
      return value ? (
        <span className="line-clamp-2 break-words text-on-surface-variant">
          {value}
        </span>
      ) : (
        <span className="text-on-surface-variant">—</span>
      );
    },
  },
  {
    accessorKey: "is_manager",
    header: "Manager Eligible",
    cell: ({ row }) => row.original.is_manager ? (
      <span className="inline-flex rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700">Yes</span>
    ) : <span className="text-on-surface-variant">—</span>,
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row, table }) => {
      const meta = table.options.meta as {
        canEdit?: boolean;
        canDelete?: boolean;
        onEdit?: (uuid: string) => void;
        onDelete?: (uuid: string) => void;
      };
      return (
        <div className="flex items-center justify-end gap-2">
          {meta.canEdit && (
            <button
              onClick={() => meta.onEdit?.(row.original.uuid)}
              className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
              title="Edit position"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {meta.canDelete && (
            <button
              onClick={() => meta.onDelete?.(row.original.uuid)}
              className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-ds-error/10 hover:text-ds-error"
              title="Delete position"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      );
    },
  },
];

interface PositionTableProps {
  positions: Position[];
  isLoading: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onEdit?: (uuid: string) => void;
  onDelete?: (uuid: string) => void;
}

export function PositionTable({
  positions,
  isLoading,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: PositionTableProps) {
  const table = useReactTable({
    data: positions,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.uuid,
    meta: { canEdit, canDelete, onEdit, onDelete },
  });

  if (isLoading) {
    return (
      <div className="space-y-3 p-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-14 animate-pulse rounded-lg bg-surface-container-low"
          />
        ))}
      </div>
    );
  }

  if (positions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-on-surface-variant">
        <p className="text-sm">No positions found.</p>
      </div>
    );
  }

  return (
    <>
      {/* Card list — phones and small tablets */}
      <div className="space-y-3 p-4 md:hidden">
        {positions.map((item) => (
          <RecordCard
            key={item.uuid}
            title={<p className="truncate font-medium text-on-surface">{formatName(item.name)}</p>}
            action={
              <div className="flex gap-1">
                {canEdit && <button onClick={() => onEdit?.(item.uuid)} className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container-high" title="Edit position"><Pencil className="h-4 w-4" /></button>}
                {canDelete && <button onClick={() => onDelete?.(item.uuid)} className="rounded-lg p-1.5 text-on-surface-variant hover:bg-ds-error/10 hover:text-ds-error" title="Delete position"><Trash2 className="h-4 w-4" /></button>}
              </div>
            }
          >
            <div className="space-y-2">
              <p className="line-clamp-2 break-words text-xs text-on-surface-variant">{item.description || "—"}</p>
              <span className={`inline-flex rounded-full px-2.5 py-1 text-[0.65rem] font-medium ${item.is_manager ? "bg-emerald-500/10 text-emerald-700" : "bg-surface-container-low text-on-surface-variant"}`}>
                {item.is_manager ? "Manager eligible" : "Not a manager"}
              </span>
            </div>
          </RecordCard>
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
                    className={`py-3 text-xs font-semibold uppercase tracking-wider text-on-surface-variant ${
                      header.column.id === "name"
                        ? "w-[24%] pl-12 pr-4 text-left"
                        : header.column.id === "description"
                          ? "w-[46%] pl-4 pr-4 text-left"
                          : header.column.id === "is_manager"
                            ? "w-[18%] px-4 text-center"
                            : "w-[12%] pl-4 pr-12 text-right"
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
                    className={`py-3 text-sm ${
                      cell.column.id === "name"
                        ? "pl-12 pr-4"
                        : cell.column.id === "actions"
                          ? "pl-4 pr-12"
                          : cell.column.id === "is_manager"
                            ? "px-4 text-center"
                          : "pl-4 pr-12"
                    }`}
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
