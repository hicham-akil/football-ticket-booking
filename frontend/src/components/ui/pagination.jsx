import React from "react";
import { Button } from "./button.jsx";

export function Pagination({ data, page, setPage, disabled = false }) {
  React.useEffect(() => {
    if (!disabled && data && page > 0 && page >= data.totalPages)
      setPage(Math.max(0, data.totalPages - 1));
  }, [data, page, setPage, disabled]);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button disabled={disabled || page === 0} onClick={() => setPage(page - 1)}>
        Previous
      </Button>
      <span>
        Page {page + 1}
        {data?.totalPages ? " / " + data.totalPages : ""}
      </span>
      <Button disabled={disabled || data?.last !== false} onClick={() => setPage(page + 1)}>
        Next
      </Button>
    </div>
  );
}
