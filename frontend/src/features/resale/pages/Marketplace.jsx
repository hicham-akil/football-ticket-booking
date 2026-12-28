import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { filterQuery } from "../../../shared/lib/filters.js";
import { Link, useLocation, useSearchParams, generatePath } from "react-router-dom";
import { RESALE_DETAILS_ROUTE } from "../../../app/routes/Routes.jsx";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { matchesPath } from "../../matches/api/matchService.js";
import { resalePath } from "../api/resaleService.js";
import { Listing } from "../components/Listing.jsx";
import { ResaleFilters } from "../components/ResaleFilters.jsx";
import { buttonVariants } from "../../../shared/ui/button.jsx";

export function Marketplace() {
  const { user } = useAuth();
  const location = useLocation();
  const [search, setSearch] = useSearchParams();
  const { page, query, error } = filterQuery(search, true);
  const listingsState = useData(error ? null : resalePath(query, !!user), {
    poll: 5000,
    publicOnly: !user,
  });
  const matches = useData(matchesPath("published=true"), {
    all: true,
    publicOnly: true,
  });
  return (
    <>
      <h1>Official resale</h1>
      <ResaleFilters search={search} setSearch={setSearch} matches={matches} />
      <Feedback key={location.key} tone="error" timed>
        {error}
      </Feedback>
      <Status
        state={listingsState}
        layout="grid"
        subject="listings"
        showStale
        empty={
          ["matchId", "minPrice", "maxPrice"].some((key) => search.get(key))
            ? "No listings match these filters. Try another match or price range."
            : "No tickets are listed for resale."
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list(listingsState.data ?? listingsState.stale).map((v) => (
          <Listing v={v} key={v.id}>
            <Link
              className={buttonVariants() + " w-full"}
              to={generatePath(RESALE_DETAILS_ROUTE, { id: v.id })}
            >
              View listing
            </Link>
          </Listing>
        ))}
      </div>
      <PaginationBar
        data={listingsState.data}
        page={page}
        setPage={(p) => {
          const n = new URLSearchParams(search);
          n.set("page", p);
          setSearch(n);
        }}
      />
    </>
  );
}
