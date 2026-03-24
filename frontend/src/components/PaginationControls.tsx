import type { PageInfo } from "../api/types";

type PaginationControlsProps = {
  pageInfo: PageInfo;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  limitOptions?: number[];
};

export function PaginationControls({
  pageInfo,
  onPageChange,
  onLimitChange,
  limitOptions = [5, 10, 25, 50]
}: PaginationControlsProps) {
  return (
    <div className="flex flex-col gap-3 border-t border-black/5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="text-sm text-steel">
        Page {pageInfo.totalPages === 0 ? 0 : pageInfo.page} of {pageInfo.totalPages} • {pageInfo.totalItems} total items
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex items-center gap-2 text-sm text-steel">
          <span>Rows</span>
          <select
            value={pageInfo.limit}
            onChange={(event) => onLimitChange(Number(event.target.value))}
            className="rounded-full border border-black/10 bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-black/30"
          >
            {limitOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPageChange(pageInfo.page - 1)}
            disabled={!pageInfo.hasPreviousPage}
            className="rounded-full border border-black/10 px-3 py-2 text-sm font-medium text-ink transition hover:border-black/20 disabled:cursor-not-allowed disabled:text-steel"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => onPageChange(pageInfo.page + 1)}
            disabled={!pageInfo.hasNextPage}
            className="rounded-full border border-black/10 px-3 py-2 text-sm font-medium text-ink transition hover:border-black/20 disabled:cursor-not-allowed disabled:text-steel"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
