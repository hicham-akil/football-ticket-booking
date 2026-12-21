import { allPages, get, post } from "../../../shared/api/services.js";
import { checkPayment } from "../model/orderPayment.js";

export const ordersPath = (page, filter, payment) =>
  "/orders?page=" +
  page +
  "&size=10" +
  (filter ? "&status=" + filter : "") +
  (payment ? "&paymentStatus=" + payment : "");

export const orderPath = (id) => "/orders/" + id;

export const getOrder = (id) => get(orderPath(id));

export const orderHistory = () => allPages("/orders");

export const ownedTickets = (matchId) => allPages("/tickets/me", { params: { matchId } });

export const createOrder = (data) => post("/orders", data);

export const cancelOrder = (id) => post(orderPath(id) + "/cancel");

export const processOrderPayment = (options) => checkPayment({ ...options, get, post });
