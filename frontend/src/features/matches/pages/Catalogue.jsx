import { useSandboxPayments } from "../../../shared/hooks/paymentCapabilities.js";
import { STAFF_ROLES, useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useState } from "react";
import { Link, useLocation, generatePath, useSearchParams } from "react-router-dom";
import { upcomingWeek, weekFixtures } from "../model/upcomingWeek.js";
import { MATCHES_ROUTE, MATCH_DETAILS_ROUTE } from "../../../app/routes/Routes.jsx";
import { filterQuery } from "../../../shared/lib/filters.js";
import { kickoff, money } from "../../../shared/lib/formatters.js";
import { primaryBookingOpen, timestamp } from "../../../shared/lib/rules.js";
import { list } from "../../../shared/api/services.js";
import { useData } from "../../../shared/hooks/useData.js";
import { Feedback, Status } from "../../../shared/ui/Status.jsx";
import { Skeleton } from "../../../shared/ui/skeleton.jsx";
import { PaginationBar } from "../../../shared/ui/pagination.jsx";
import { MatchTeams } from "../../../shared/ui/MatchTeams.jsx";
import { teamsPath, competitionsPath, matchesPath } from "../api/matchService.js";
import { FixtureRow } from "../components/FixtureRow.jsx";
import { MatchFilters } from "../components/MatchFilters.jsx";
import { buttonVariants } from "../../../shared/ui/button.jsx";

const benefits = [
  ["Personalized tickets", "Find your tickets and QR codes in one place."],
  [
    "Temporary seat hold",
    "Seats are held for up to 10 minutes, until kickoff at the latest.",
  ],
  ["Ticket prices", "All prices are shown in Moroccan dirhams."],
  ["Official resale", "List your ticket at or below its original price."],
];
function DiscoveryHero({ match, loading, weekly }) {
  const sandbox = useSandboxPayments();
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
            {kickoff(match.kickoffAt)} · {match.stadiumName}
            {match.fromPrice != null && <> · From {money(match.fromPrice)}</>}
          </p>
          <Link
            className={buttonVariants({ variant: "inverse" })}
            to={generatePath(MATCH_DETAILS_ROUTE, { id: match.id })}
          >
            {!sandbox || STAFF_ROLES.includes(user?.role) ? "View match" : "Reserve now"}
          </Link>
        </div>
      ) : weekly ? (
        <Link className={buttonVariants() + " justify-self-end"} to={MATCHES_ROUTE}>
          See all matches
        </Link>
      ) : (
        <a className={buttonVariants() + " justify-self-end"} href="#catalogue">
          Browse matches
        </a>
      )}
    </header>
  );
}
export function Catalogue() {
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [defaultFrom] = useState(() => new Date().toISOString().slice(0, 19));
  const { page, query, error } = filterQuery(params);
  if (!query.has("from")) query.set("from", defaultFrom);
  const matchesState = useData(error ? null : matchesPath(query), { publicOnly: true });
  const teams = useData(teamsPath, { all: true, publicOnly: true });
  const competitions = useData(competitionsPath, { all: true, publicOnly: true });
  return (
    <Discovery
      matchesState={matchesState}
      filters={
        <>
          <MatchFilters
            params={params}
            setParams={setParams}
            teams={teams}
            competitions={competitions}
          />
          <Feedback key={location.key} tone="error" timed>
            {error}
          </Feedback>
        </>
      }
      empty={
        [
          "teamId",
          "competitionId",
          "from",
          "to",
          "search",
          "maxPrice",
          "availableOnly",
        ].some((key) => params.get(key))
          ? "No matches fit these filters. Try a different team, competition or date."
          : "No upcoming matches are available."
      }
      pagination={
        <PaginationBar
          data={matchesState.data}
          page={page}
          setPage={(p) => {
            const n = new URLSearchParams(params);
            n.set("page", p);
            setParams(n);
          }}
        />
      }
    />
  );
}

export function UpcomingMatches() {
  const [range] = useState(upcomingWeek);
  const query = new URLSearchParams({ published: "true", ...range });
  const state = useData(matchesPath(query), { all: true, publicOnly: true });
  const matchesState = {
    ...state,
    data: state.data && weekFixtures(state.data, range),
    stale: state.stale && weekFixtures(state.stale, range),
  };
  const emptyWeek = !state.loading && !state.error && matchesState.data?.length === 0;
  const later = useData(
    emptyWeek
      ? matchesPath(
          new URLSearchParams({
            published: "true",
            from: range.to,
            availableOnly: "true",
            size: "5",
            sort: "kickoffAt,asc",
          }),
        )
      : null,
    { publicOnly: true },
  );
  if (emptyWeek)
    return (
      <>
        <p role="status" className="mb-3 text-meta">
          No matches are scheduled for the next seven days.
        </p>
        <Discovery
          matchesState={later}
          later
          empty="No later matches are currently available."
        />
      </>
    );
  return (
    <Discovery
      matchesState={matchesState}
      empty="No matches are scheduled for the next seven days."
    />
  );
}

function Discovery({ matchesState, filters, empty, pagination, later }) {
  const matches = list(matchesState.data ?? matchesState.stale);
  const next = list(matchesState.data).reduce(
    (first, match) =>
      primaryBookingOpen(match) &&
      (!first || timestamp(match.kickoffAt) < timestamp(first.kickoffAt))
        ? match
        : first,
    null,
  );
  return (
    <>
      <DiscoveryHero
        weekly={!filters}
        match={next}
        loading={matchesState.loading && !matchesState.refreshing}
      />
      <section id="catalogue">
        {filters ? (
          <>
            <h2 className="sr-only">Upcoming matches</h2>
            {filters}
          </>
        ) : (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0">{later ? "Next available matches" : "Next 7 days"}</h2>
            {(next || matchesState.loading) && (
              <Link
                className={buttonVariants({ variant: "outline", size: "sm" })}
                to={MATCHES_ROUTE}
              >
                See all matches
              </Link>
            )}
          </div>
        )}
        <Status state={matchesState} subject="matches" showStale empty={empty} />
        {matches.length > 0 && (
          <div className="mb-4 divide-y divide-divider overflow-hidden rounded-panel border border-divider">
            {matches.map((match) => (
              <FixtureRow key={match.id} match={match} featured={match.id === next?.id} />
            ))}
          </div>
        )}
        {pagination}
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
