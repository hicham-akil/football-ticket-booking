import { STAFF_ROLES, useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useState } from "react";
import { Link, generatePath, useSearchParams } from "react-router-dom";
import { MATCH_DETAILS_ROUTE } from "../../../app/routes/Routes.jsx";
import { filterQuery } from "../../../shared/lib/filters.js";
import { date } from "../../../shared/lib/formatters.js";
import { bookingOpen, timestamp } from "../../../shared/lib/rules.js";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { Status } from "../../../shared/ui/Status.jsx";
import { Skeleton } from "../../../shared/ui/skeleton.jsx";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { MatchTeams } from "../../../shared/ui/MatchTeams.jsx";
import { teamsPath, competitionsPath, matchesPath } from "../api/matchService.js";
import { FixtureRow } from "../components/FixtureRow.jsx";
import { MatchFilters } from "../components/MatchFilters.jsx";
import { buttonVariants } from "../../../shared/ui/button.jsx";

const benefits = [
  ["Personalized tickets", "Find your tickets and QR codes in one place."],
  ["Temporary seat hold", "You have 10 minutes to confirm your seats."],
  ["Sandbox payment", "No real banking details required."],
  ["Official resale", "List your ticket at or below its original price."],
];
function DiscoveryHero({ match, loading }) {
  const { user } = useAuth();
  return (
    <header className="mb-section grid items-center gap-8 rounded-hero bg-discovery p-6 min-[801px]:grid-cols-[1fr_minmax(340px,440px)] min-[801px]:p-12">
      <div>
        <h1 className="text-hero">Choose a match</h1>
        <p className="text-ink-soft">
          Book your seats and access your tickets on FootPass.
        </p>
      </div>
      {loading ? (
        <Skeleton className="h-49 bg-canvas/60" />
      ) : match ? (
        <div className="fp-inverse grid justify-items-center gap-3 rounded-panel p-5 text-center">
          <span className="text-legend font-semibold text-highlight">
            Next match{match.competitionName && " · " + match.competitionName}
          </span>
          <MatchTeams match={match} />
          <p className="text-meta text-on-dark">
            {date(match.kickoffAt)} · {match.stadiumName}
          </p>
          <Link
            className={buttonVariants({ variant: "inverse" })}
            to={generatePath(MATCH_DETAILS_ROUTE, { id: match.id })}
          >
            {STAFF_ROLES.includes(user?.role) ? "View match" : "Reserve now"}
          </Link>
        </div>
      ) : (
        <a className={buttonVariants() + " justify-self-end"} href="#catalogue">
          Browse matches
        </a>
      )}
    </header>
  );
}
export function Catalogue() {
  const [params, setParams] = useSearchParams();
  const [defaultFrom] = useState(() => new Date().toISOString().slice(0, 19));
  const { page, query, error } = filterQuery(params);
  if (!query.has("from")) query.set("from", defaultFrom);
  const matchesState = useData(error ? null : matchesPath(query), { publicOnly: true });
  const teams = useData(teamsPath, { all: true, publicOnly: true });
  const competitions = useData(competitionsPath, { all: true, publicOnly: true });
  const matches = list(matchesState.data ?? matchesState.stale);
  const next = list(matchesState.data).reduce(
    (first, match) =>
      bookingOpen(match) &&
      (!first || timestamp(match.kickoffAt) < timestamp(first.kickoffAt))
        ? match
        : first,
    null,
  );
  return (
    <>
      <DiscoveryHero
        match={next}
        loading={matchesState.loading && !matchesState.refreshing}
      />
      <section id="catalogue">
        <h2 className="sr-only">Upcoming matches</h2>
        <MatchFilters
          params={params}
          setParams={setParams}
          teams={teams}
          competitions={competitions}
        />
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <Status
          state={matchesState}
          subject="matches"
          showStale
          empty={
            ["teamId", "competitionId", "from", "to"].some((key) => params.get(key))
              ? "No matches fit these filters. Try a different team, competition or date."
              : "No upcoming matches are available."
          }
        />
        {matches.length > 0 && (
          <div className="mb-4 divide-y divide-divider overflow-hidden rounded-panel border border-divider">
            {matches.map((match) => (
              <FixtureRow key={match.id} match={match} featured={match.id === next?.id} />
            ))}
          </div>
        )}
        <PaginationBar
          data={matchesState.data}
          page={page}
          setPage={(p) => {
            const n = new URLSearchParams(params);
            n.set("page", p);
            setParams(n);
          }}
        />
      </section>
      <section
        data-testid="information-strip"
        className="mt-12 grid grid-cols-4 divide-x divide-divider border-y border-divider max-[801px]:grid-cols-2"
      >
        {benefits.map(([title, description]) => (
          <article className="px-5 py-6 max-tablet:p-3" key={title}>
            <h3 className="text-control">{title}</h3>
            <p className="text-meta text-ink-soft">{description}</p>
          </article>
        ))}
      </section>
    </>
  );
}
