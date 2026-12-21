import { post } from "../../../shared/api/services.js";

export const resalePath = (query) => "/resale?" + query;

export const myListingsPath = (page, filter) =>
  "/resale/me?page=" + page + "&size=12" + (filter ? "&status=" + filter : "");

export const listingPath = (id) => "/resale/" + id;

export const createListing = (data) => post("/resale", data);

export const reserveListing = (id) => post(listingPath(id) + "/reserve");

export const payForListing = (id, data) => post(listingPath(id) + "/pay", data);

export const withdrawListing = (id) => post(listingPath(id) + "/withdraw");
