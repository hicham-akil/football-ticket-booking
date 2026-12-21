import { filterQuery } from "../../utils/filters.js";
import React from "react";
import { Link, useSearchParams, generatePath } from "react-router-dom";
import { RESALE_DETAILS_ROUTE } from "../../routes/Routes.jsx";
import { list } from "../../utils/services.js";
import { useData } from "../../hooks/useData.js";
import { Status } from "../../components/shared/Status.jsx";
import { Pagination } from "../../components/ui/pagination.jsx";
import { matchesPath } from "../../utils/services/matchService.js";
import { resalePath } from "../../utils/services/resaleService.js";
import { Listing } from "../../components/shared/resale/Listing.jsx";
import { ResaleFilters } from "../../components/shared/resale/ResaleFilters.jsx";
import { buttonStyle } from "../../components/ui/button.jsx";

export function Marketplace() {
  const [search, setSearch] = useSearchParams();
  const { page, query, error } = filterQuery(search, true);
  const s = useData(error ? null : resalePath(query), { poll: 5000, publicOnly: true });
  const matches = useData(matchesPath("published=true"), {
    all: true,
    publicOnly: true,
  });
  return (
    <>
      <h1>Official resale</h1>
      <ResaleFilters search={search} setSearch={setSearch} matches={matches} />
      {error && <p role="alert">{error}</p>}
      <Status
        state={s}
        subject="listings"
        showStale
        empty={
          ["matchId", "minPrice", "maxPrice"].some((key) => search.get(key))
            ? "No listings match these filters. Try another match or price range."
            : "No tickets are listed for resale."
        }
      />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
        {list(s.data ?? s.stale).map((v) => (
          <Listing v={v} key={v.id}>
            <Link
              className={buttonStyle(false, "card")}
              to={generatePath(RESALE_DETAILS_ROUTE, { id: v.id })}
            >
              View listing
            </Link>
          </Listing>
        ))}
      </div>
      <Pagination
        data={s.data}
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
