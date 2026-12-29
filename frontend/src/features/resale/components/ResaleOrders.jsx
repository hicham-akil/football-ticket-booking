import { useState } from "react";
import { generatePath, Link } from "react-router-dom";
import { RESALE_DETAILS_ROUTE } from "../../../app/routes/Routes.jsx";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { buttonVariants } from "../../../shared/ui/button.jsx";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { Status } from "../../../shared/ui/Status.jsx";
import { purchasesPath } from "../api/resaleService.js";
import { resaleState } from "../model/resaleState.js";
import { Listing } from "./Listing.jsx";

export function ResaleOrders({ user, now }) {
  const [page, setPage] = useState(0);
  const purchases = useData(purchasesPath(page), { poll: 10000 });
  return (
    <section aria-label="Resale purchases">
      <Status
        state={purchases}
        layout="grid"
        subject="resale purchases"
        showStale
        empty="You have no resale purchases yet."
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list(purchases.data ?? purchases.stale).map((row) => {
          const { purchased, canPay } = resaleState(row, row.id, user, now);
          return (
            <Listing
              key={row.id}
              v={row}
              status={
                row.paymentStatus === "REFUNDED"
                  ? "REFUNDED"
                  : purchased
                    ? "PAID"
                    : row.status
              }
            >
              {purchases.data && canPay && (
                <Link
                  className={buttonVariants()}
                  to={generatePath(RESALE_DETAILS_ROUTE, { id: row.id })}
                >
                  Resume purchase
                </Link>
              )}
            </Listing>
          );
        })}
      </div>
      <PaginationBar data={purchases.data} page={page} setPage={setPage} />
    </section>
  );
}
