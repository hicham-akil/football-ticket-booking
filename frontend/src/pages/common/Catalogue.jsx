import { StadiumHeader } from "../../components/shared/matches/StadiumHeader.jsx";
import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { list } from "../../utils/services.js";
import { useData } from "../../hooks/useData.js";
import { Status } from "../../components/shared/Status.jsx";
import { Pagination } from "../../components/ui/pagination.jsx";
import {
  teamsPath,
  competitionsPath,
  matchesPath,
} from "../../utils/services/matchService.js";
import { MatchCard } from "../../components/shared/matches/MatchCard.jsx";
import { MatchFilters } from "../../components/shared/matches/MatchFilters.jsx";
import { buttonStyle } from "../../components/ui/button.jsx";

export function Catalogue() {
  const [params, setParams] = useSearchParams();
  const [defaultFrom] = useState(() => new Date().toISOString().slice(0, 19));
  const page = Number(params.get("page") || 0);
  const q = new URLSearchParams(params);
  q.set("published", "true");
  if (!q.has("from")) q.set("from", defaultFrom);
  q.set("page", String(page));
  q.set("size", "12");
  const s = useData(matchesPath(q), { publicOnly: true });
  const teams = useData(teamsPath, { all: true, publicOnly: true });
  const competitions = useData(competitionsPath, {
    all: true,
    publicOnly: true,
  });
  return (
    <>
      <StadiumHeader catalogue>
        <div className="w-full max-w-[680px]">
          <h1>
            EXPERIENCE THE BIGGEST
            <br />
            <em>MATCHES</em>
            <br />
            LIVE.
          </h1>
          <p>Book your seats and access your tickets on FootPass.</p>
          <a className={buttonStyle()} href="#catalogue">
            Browse matches
          </a>
        </div>
      </StadiumHeader>
      <section className="my-10">
        <div className="mt-[18px] grid grid-cols-4 gap-4 max-[901px]:grid-cols-2 max-[521px]:grid-cols-1">
          {[
            [
              "✓",
              "Personalized tickets",
              "Find your tickets and QR codes in one place.",
            ],
            [
              "◷",
              "Temporary seat hold",
              "You have 10 minutes to confirm your seats.",
            ],
            ["◇", "Sandbox payment", "No real banking details required."],
            [
              "↔",
              "Official resale",
              "Prices cannot exceed the original ticket price.",
            ],
          ].map(([icon, title, desc]) => (
            <article
              key={title}
              className="relative min-h-[205px] rounded-[18px] border border-solid border-line bg-[linear-gradient(140deg,#191919,#101010)] p-6 [&_p]:text-muted [&_p]:leading-[1.6]"
            >
              <span className="grid size-12 place-items-center rounded-[14px] border border-solid border-[#76612c] bg-[#3a311b] text-[24px] text-gold">
                {icon}
              </span>
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="catalogue" className="scroll-mt-[110px]">
        <h2>Upcoming matches</h2>
        <MatchFilters
          params={params}
          setParams={setParams}
          teams={teams}
          competitions={competitions}
        />
        <Status state={s} />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
          {list(s.data).map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
        {!s.loading && !s.error && !list(s.data).length && (
          <p>No matches found.</p>
        )}
        <Pagination
          data={s.data}
          page={page}
          setPage={(p) => {
            const n = new URLSearchParams(params);
            n.set("page", p);
            setParams(n);
          }}
        />
      </section>
    </>
  );
}
