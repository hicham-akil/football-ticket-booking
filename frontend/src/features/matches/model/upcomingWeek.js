import { timestamp } from "../../../shared/lib/rules.js";

// Kickoffs are UTC, but the matches endpoint accepts LocalDateTime without a suffix.
export function upcomingWeek(now = Date.now()) {
  const start = new Date(now);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { from: start.toISOString().slice(0, -1), to: end.toISOString().slice(0, -1) };
}

export function weekFixtures(matches, range) {
  const start = timestamp(range.from);
  const end = timestamp(range.to);
  return matches
    .filter((match) => {
      const kickoff = timestamp(match.kickoffAt);
      return match.published === true && kickoff >= start && kickoff <= end;
    })
    .sort((a, b) => timestamp(a.kickoffAt) - timestamp(b.kickoffAt) || a.id - b.id);
}
