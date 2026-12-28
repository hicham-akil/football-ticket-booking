import { allPages, get, post } from "../../../shared/api/services.js";
import { timestamp } from "../../../shared/lib/rules.js";
import { checkPayment } from "../model/orderPayment.js";

export const ordersPath = (page, filter, payment) =>
  "/orders?page=" +
  page +
  "&size=10" +
  (filter ? "&status=" + filter : "") +
  (payment ? "&paymentStatus=" + payment : "");

const orderPath = (id) => "/orders/" + id;

export const getHolds = () => get("/orders/holds");

export const getOrder = (id) => get(orderPath(id));

export const orderByRequest = (key) =>
  get("/orders/by-request", { headers: { "Idempotency-Key": key } });

export const ownedTickets = (matchId) => allPages("/tickets/me", { params: { matchId } });

export const orderKey = (matchId, deadline, seatIds) =>
  [matchId, timestamp(deadline), ...[...seatIds].sort((a, b) => a - b)]
    .map((n) => n.toString(36))
    .join("-");

export const createOrder = (data, deadline) => {
  if (!deadline) return post("/orders", data);
  const key = orderKey(data.matchId, deadline, data.seatIds);
  return post("/orders", data, { headers: { "Idempotency-Key": key } });
};

export const cancelOrder = (id) => post(orderPath(id) + "/cancel");

export const processOrderPayment = (options) => checkPayment({ ...options, get, post });
