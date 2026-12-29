import { post } from "../../../shared/api/services.js";

export const myTicketsPath = (page, filter) =>
  "/tickets/me?page=" + page + "&size=12" + (filter ? "&status=" + filter : "");

export const ticketPath = (id) => "/tickets/" + id;

export const validateQR = (qrToken, matchId) =>
  post("/tickets/validate-qr", { qrToken, matchId });
