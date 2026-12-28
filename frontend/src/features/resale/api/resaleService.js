import { post } from "../../../shared/api/services.js";

export const resalePath = (query, signedIn = false) =>
  (signedIn ? "/resale/viewer?" : "/resale?") + query;

export const purchasesPath = (page) =>
  "/resale/purchases?page=" + page + "&size=12&sort=id,desc";

export const myListingsPath = (page, filter) =>
  "/resale/me?page=" + page + "&size=12" + (filter ? "&status=" + filter : "");

export const listingPath = (id) => "/resale/" + id;

export const viewerListingPath = (id) => "/resale/viewer/" + id;

export const createListing = (data) => post("/resale", data);

export const reserveListing = (id) => post(listingPath(id) + "/reserve");

export const payForListing = (id, data) => post(listingPath(id) + "/pay", data);

export const withdrawListing = (id) => post(listingPath(id) + "/withdraw");
