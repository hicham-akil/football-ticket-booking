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
import { ActionError } from "../../components/shared/ActionError.jsx";
import {
  myListingsPath,
  withdrawListing,
} from "../../utils/services/resaleService.js";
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
      <label>
        Status
        <select
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(0);
          }}
        >
          {["", "ACTIVE", "RESERVED", "SOLD", "WITHDRAWN"].map((x) => (
            <option key={x} value={x}>
              {x || "All"}
            </option>
          ))}
        </select>
      </label>
      <Status state={s} />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
        {list(s.data).map((v) => (
          <Listing key={v.id} v={v}>
            {Number(v.sellerId) === Number(user.id) &&
              v.status === "ACTIVE" && (
                <>
                  {withdrawalId === v.id && <ActionError action={a} />}
                  <Button disabled={a.busy} onClick={() => withdraw(v.id)}>
                    Withdraw listing
                  </Button>
                </>
              )}
            {resaleState(v, v.id, user, now).canPay && (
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
