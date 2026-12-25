import { useState } from "react";
import { Link, generatePath } from "react-router-dom";
import { RESALE_DETAILS_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { useNow } from "../../../shared/hooks/useNow.js";
import { resaleState } from "../model/resaleState.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { useFlash } from "../../../shared/hooks/FlashContext.jsx";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { FilterSelect } from "../../../shared/ui/Filters.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { myListingsPath, withdrawListing } from "../api/resaleService.js";
import { Listing } from "../components/Listing.jsx";
import { buttonVariants, Button } from "../../../shared/ui/button.jsx";

export function MyListings() {
  const { user } = useAuth();
  const [page, setPage] = useState(0),
    [filter, setFilter] = useState("");
  const listingsState = useData(myListingsPath(page, filter), { poll: 5000 });
  const action = useAction();
  const flash = useFlash();
  const now = useNow();
  const [withdrawalId, setWithdrawalId] = useState(null);

  function withdraw(id) {
    action.run(async () => {
      setWithdrawalId(id);
      try {
        await withdrawListing(id);
        flash.success("Listing withdrawn from resale.");
      } finally {
        listingsState.refresh();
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
        state={listingsState}
        layout="grid"
        subject="your listings"
        showStale
        empty={filter ? "No listings match this status." : "You have no listings yet."}
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list(listingsState.data ?? listingsState.stale).map((v) => (
          <Listing key={v.id} v={v}>
            {listingsState.data && v.isSeller === true && v.canWithdraw === true && (
              <>
                {withdrawalId === v.id && <ActionError action={action} />}
                <Button disabled={action.busy} onClick={() => withdraw(v.id)}>
                  Withdraw listing
                </Button>
              </>
            )}
            {listingsState.data && resaleState(v, v.id, user, now).canPay && (
              <Link
                className={buttonVariants({ variant: "outline" })}
                to={generatePath(RESALE_DETAILS_ROUTE, { id: v.id })}
              >
                Resume purchase
              </Link>
            )}
          </Listing>
        ))}
      </div>
      <PaginationBar data={listingsState.data} page={page} setPage={setPage} />
    </>
  );
}
