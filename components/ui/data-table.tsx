import type { ReactNode } from "react";

export type TableColumn<T> = {
  key: keyof T & string;
  label: string;
  align?: "left" | "right";
  accent?: boolean;
};

type DataTableProps<T extends Record<string, ReactNode>> = {
  columns: ReadonlyArray<TableColumn<T>>;
  rows: readonly T[];
  maxHeight?: string;
};

export function DataTable<T extends Record<string, ReactNode>>({
  columns,
  rows,
  maxHeight = "200px",
}: DataTableProps<T>) {
  return (
    <div
      className="overflow-y-auto rounded-lg border border-outline-variant bg-surface-container-lowest"
      style={{ maxHeight }}
    >
      <table className="w-full text-left">
        <thead className="sticky top-0 bg-surface-container-low text-label-sm text-on-surface-variant">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={`px-md py-2.5 font-semibold ${
                  column.align === "right" ? "text-right" : "text-left"
                }`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-body-md text-on-surface divide-y divide-outline-variant">
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`max-w-[180px] truncate px-md py-2.5 ${
                    column.align === "right" ? "text-right" : ""
                  } ${column.accent ? "font-semibold text-primary" : ""}`}
                >
                  {row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
