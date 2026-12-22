import { money } from "../../../shared/lib/formatters.js";

const normalize = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";
const validId = (id) => Number.isInteger(id) && id > 0;

export function assignedStadium(match, stadiums) {
  if (match?.stadiumId !== undefined) {
    if (!validId(match.stadiumId))
      return { error: "This match has no assigned stadium." };
    const stadium = stadiums?.find((venue) => venue?.id === match.stadiumId);
    return stadium
      ? { stadium }
      : { error: "The assigned stadium could not be verified." };
  }
  // Older match responses only identify the venue by name and location.
  const name = normalize(match?.stadiumName);
  const city = normalize(match?.stadiumCity);
  const country = normalize(match?.stadiumCountry);
  if (!name) return { error: "This match has no assigned stadium." };
  const candidates = (stadiums ?? []).filter(
    (stadium) =>
      normalize(stadium?.name) === name &&
      (!city || normalize(stadium.city) === city) &&
      (!country || normalize(stadium.country) === country),
  );
  if (candidates.length > 1) {
    return {
      error:
        "Multiple stadiums match this venue. Check the stadium records before publishing.",
    };
  }
  if (!validId(candidates[0]?.id)) {
    return {
      error:
        "The assigned stadium could not be verified. Check its name, city and country.",
    };
  }
  return { stadium: candidates[0] };
}

export function zoneError(stadiumId, zones) {
  if (!zones?.length)
    return "No zones found. Add zones to the assigned stadium before publishing.";
  const ids = new Set();
  for (const zone of zones) {
    if (!validId(stadiumId) || zone?.stadiumId !== stadiumId) {
      return "The zones do not match the assigned stadium. Refresh the match and check its zones.";
    }
    if (
      !validId(zone.id) ||
      ids.has(zone.id) ||
      !normalize(zone.name) ||
      !validId(zone.totalSeats)
    ) {
      return "Zone data is incomplete or duplicated. Check the stadium zones before publishing.";
    }
    ids.add(zone.id);
  }
  return "";
}

export function publicationPayload(stadiumId, zones, form) {
  const error = zoneError(stadiumId, zones);
  if (error) throw new Error(error);
  const fields = [...form.keys()].filter((key) => key.startsWith("zone-"));
  if (
    fields.length !== zones.length ||
    zones.some((z) => form.getAll("zone-" + z.id).length !== 1)
  ) {
    throw new Error(
      "The zone list has changed. Refresh the match and review all prices.",
    );
  }
  const zonePrices = zones.map((zone) => {
    const value = form.get("zone-" + zone.id);
    if (
      !/^\d+(?:\.\d{1,2})?$/.test(value) ||
      Number(value) < 0 ||
      Number(value) > 99999999.99
    ) {
      throw new Error(
        `Enter a price from ${money(0)} to ${money(99999999.99)} for each zone.`,
      );
    }
    return { zoneId: zone.id, price: Number(value) };
  });
  // The API preserves the current per-match limit when this field is omitted.
  if (form.get("cap") === "") return { zonePrices };
  const maxTicketsPerUser = Number(form.get("cap"));
  if (
    !Number.isInteger(maxTicketsPerUser) ||
    maxTicketsPerUser < 1 ||
    maxTicketsPerUser > 10
  ) {
    throw new Error("Enter a whole number from 1 to 10 for the ticket limit.");
  }
  return { zonePrices, maxTicketsPerUser };
}
