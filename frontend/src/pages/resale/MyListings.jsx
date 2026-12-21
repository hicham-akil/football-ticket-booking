import React, { useState } from "react";
import { Link, generatePath } from "react-router-dom";
import { RESALE_DETAILS_ROUTE } from "../../routes/Routes.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { list } from "../../utils/services.js";
import { useData } from "../../hooks/useData.js";
import { useNow } from "../../hooks/useNow.js";
import { resaleState } from "../../utils/resaleState.js";
import { Status } from "../../components/shared/Status.jsx";
import { useAction } from "../../hooks/useAction.js";
import { Pagination } from "../../components/ui/pagination.jsx";
import { FilterSelect } from "../../components/shared/Filters.jsx";
import { ActionError } from "../../components/shared/ActionError.jsx";
import { myListingsPath, withdrawListing } from "../../utils/services/resaleService.js";
import { Listing } from "../../components/shared/resale/Listing.jsx";
import { Button } from "../../components/ui/button.jsx";

export function MyListings() {
  const { user } = useAuth();
  const [page, setPage] = useState(0),
    [filter, setFilter] = useState("");
  const s = useData(myListingsPath(page, filter), { poll: 5000 });
  const a = useAction();
  const now = useNow();
  const [withdrawalId, setWithdrawalId] = useState(null);

  function withdraw(id) {
    a.run(async () => {
      setWithdrawalId(id);
      try {
        await withdrawListing(id);
      } finally {
        s.refresh();
      }
    });
  }

  return (
    <>
      <h1>My listings</h1>
      <FilterSelect
        label="Status"
        value={filter}
        options={["ACTIVE", "RESERVED", "SOLD", "WITHDRAWN"]}
        setValue={setFilter}
        setPage={setPage}
      />
      <Status
        state={s}
        subject="your listings"
        showStale
        empty={filter ? "No listings match this status." : "You have no listings yet."}
      />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
        {list(s.data ?? s.stale).map((v) => (
          <Listing key={v.id} v={v}>
            {s.data &&
              Number(v.sellerId) === Number(user.id) &&
              v.status === "ACTIVE" && (
                <>
                  {withdrawalId === v.id && <ActionError action={a} />}
                  <Button disabled={a.busy} onClick={() => withdraw(v.id)}>
                    Withdraw listing
                  </Button>
                </>
              )}
            {s.data && resaleState(v, v.id, user, now).canPay && (
              <Link to={generatePath(RESALE_DETAILS_ROUTE, { id: v.id })}>
                Resume purchase
              </Link>
            )}
          </Listing>
        ))}
      </div>
      <Pagination data={s.data} page={page} setPage={setPage} />
    </>
  );
}
