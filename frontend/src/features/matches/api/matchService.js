import { get, getPublic, post, seatPages } from "../../../shared/api/services.js";
import { reserveSeats } from "../model/seatReservation.js";

export const teamsPath = "/teams";

export const competitionsPath = "/competitions";

export const matchesPath = (query) => "/matches?" + query;

export const matchPath = (id) => "/matches/" + id;

export const matchZonesPath = (id) => matchPath(id) + "/zones";

export const seatsPath = (id, zoneId) =>
  matchPath(id) + "/seats" + (zoneId ? "?zoneId=" + zoneId : "");

export const unlockSeats = (id, seatIds) => post(seatsPath(id) + "/unlock", { seatIds });

export const suggestSeats = (id, zoneId, count, signal) =>
  getPublic(seatsPath(id) + "/suggestions", { params: { zoneId, count }, signal });

export const reserveMatchSeats = (options) =>
  reserveSeats({
    ...options,
    allPages: async (path, { signal }) =>
      (await seatPages(path, { ...options.inventory, signal })).rows,
    recoverHolds: (signal) => get("/orders/holds", { signal }),
    post,
  });
