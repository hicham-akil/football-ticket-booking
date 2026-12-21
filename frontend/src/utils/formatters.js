import { timestamp } from "./rules.js";

export const money = (n) =>
  n === undefined || n === null
    ? "—"
    : new Intl.NumberFormat("en-MA", {
        style: "currency",
        currency: "MAD",
      }).format(Number(n));

export const date = (d) =>
  Number.isFinite(timestamp(d))
    ? new Date(timestamp(d)).toLocaleString("en-MA")
    : "Date to be confirmed";

export const matchName = (m) =>
  [m?.homeTeamName, m?.awayTeamName].filter(Boolean).join(" — ") || "Match";
