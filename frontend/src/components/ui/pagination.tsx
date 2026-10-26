interface PaginationProps {
  offset: number
  limit: number
  total: number
  onOffsetChange: (offset: number) => void
}

export default function Pagination({ offset, limit, total, onOffsetChange }: PaginationProps) {
  if (total <= limit) return null

  return (
    <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900/50">
      <span className="text-sm text-gray-600 dark:text-gray-400">
        Showing {offset + 1}&ndash;{Math.min(offset + limit, total)} of {total}
      </span>
      <div className="flex gap-2">
        <button
          onClick={() => onOffsetChange(Math.max(0, offset - limit))}
          disabled={offset === 0}
          className="rounded border border-gray-300 px-3 py-1 text-sm transition-colors hover:bg-gray-100 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-800 dark:text-gray-300"
        >
          Previous
        </button>
        <button
          onClick={() => onOffsetChange(offset + limit)}
          disabled={offset + limit >= total}
          className="rounded border border-gray-300 px-3 py-1 text-sm transition-colors hover:bg-gray-100 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-800 dark:text-gray-300"
        >
          Next
        </button>
      </div>
    </div>
  )
}
