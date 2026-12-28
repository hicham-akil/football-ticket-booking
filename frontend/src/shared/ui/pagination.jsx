import { ChevronLeft, ChevronRight } from "lucide-react";
import React from "react";
import { Button } from "./button.jsx";

export function PaginationBar({ data, page, setPage, disabled = false }) {
  React.useEffect(() => {
    if (!disabled && data && page > 0 && page >= data.totalPages)
      setPage(Math.max(0, data.totalPages - 1));
  }, [data, page, setPage, disabled]);
  if (page === 0 && !(data?.totalPages > 1 || data?.last === false)) return null;
  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-center gap-3 text-control"
    >
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Previous"
        title="Previous"
        disabled={disabled || page === 0}
        onClick={() => setPage(page - 1)}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <span
        aria-live="polite"
        aria-atomic="true"
        className="text-meta font-medium text-ink tabular-nums"
      >
        Page {page + 1}
        {data?.totalPages ? " / " + data.totalPages : ""}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Next"
        title="Next"
        disabled={disabled || data?.last !== false}
        onClick={() => setPage(page + 1)}
      >
        <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  );
}
