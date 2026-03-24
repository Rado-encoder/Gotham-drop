import type { ReactNode } from "react";

type Column<T> = {
  key: string;
  header: string;
  render: (item: T) => ReactNode;
  align?: "left" | "right";
  className?: string;
};

type DataTableProps<T> = {
  title: string;
  description: string;
  items: T[];
  columns: Array<Column<T>>;
  emptyMessage: string;
  getRowKey?: (item: T, index: number) => string;
  onRowClick?: (item: T) => void;
  headerActions?: ReactNode;
  footer?: ReactNode;
};

export function DataTable<T>({
  title,
  description,
  items,
  columns,
  emptyMessage,
  getRowKey,
  onRowClick,
  headerActions,
  footer
}: DataTableProps<T>) {
  return (
    <section className="rounded-[1.75rem] border border-black/10 bg-white shadow-[0_20px_70px_rgba(17,17,17,0.06)]">
      <div className="border-b border-black/5 px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-steel">{description}</p>
          </div>
          {headerActions ? <div className="shrink-0">{headerActions}</div> : null}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="px-5 py-10 text-sm text-steel sm:px-6">{emptyMessage}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-black/5 text-sm">
            <thead className="bg-black/[0.03] text-left text-steel">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className={`px-5 py-3 font-medium ${column.align === "right" ? "text-right" : "text-left"} ${
                      column.className ?? ""
                    }`}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {items.map((item, index) => (
                <tr
                  key={getRowKey ? getRowKey(item, index) : index}
                  className={`align-top ${onRowClick ? "cursor-pointer transition hover:bg-black/[0.025]" : ""}`}
                  onClick={onRowClick ? () => onRowClick(item) : undefined}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-5 py-4 ${column.align === "right" ? "text-right" : "text-left"} ${
                        column.className ?? ""
                      }`}
                    >
                      {column.render(item)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {footer ? footer : null}
    </section>
  );
}
