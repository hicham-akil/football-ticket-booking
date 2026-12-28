import { z } from "zod";
import { orderExpiry, paymentReference, remaining } from "../../../shared/lib/rules.js";

const orderState = z.object({
  id: z.number().int().positive(),
  userId: z.number().int().positive(),
  matchId: z.number().int().positive(),
  status: z.enum(["PENDING", "PAID", "CANCELLED", "EXPIRED"]),
  paymentStatus: z.enum(["NOT_ATTEMPTED", "DECLINED", "ACCEPTED", "REFUNDED"]),
  orderedAt: z.string().nullish(),
  expiresAt: z.string().nullish(),
});

const uncertain = { outcome: "uncertain" };
const inFlight = new Set();
const conflicts = new Set();

function blocked(key) {
  if (conflicts.has(key)) return true;
  try {
    return sessionStorage.getItem("footpass.conflict." + key) === "1";
  } catch {
    return false;
  }
}

function recordConflict(key) {
  conflicts.add(key);
  try {
    sessionStorage.setItem("footpass.conflict." + key, "1");
  } catch {
    /* Keep the in-memory guard when storage is unavailable. */
  }
}

function classify(data, order, userId) {
  const result = orderState.safeParse(data);
  if (!result.success) return uncertain;

  const state = result.data;
  if (
    state.id !== order.id ||
    state.userId !== userId ||
    state.matchId !== order.matchId
  ) {
    return uncertain;
  }

  if (state.status === "EXPIRED") return { outcome: "expired" };
  if (state.status === "CANCELLED") return { outcome: "cancelled" };
  if (state.status === "PAID" && state.paymentStatus === "ACCEPTED")
    return { outcome: "paid", receipt: { ...order, ...state } };
  if (
    state.status !== "PENDING" ||
    !["NOT_ATTEMPTED", "DECLINED"].includes(state.paymentStatus)
  ) {
    return uncertain;
  }

  const expiresAt = orderExpiry(state);
  if (!expiresAt) return uncertain;
  let outcome = state.paymentStatus === "DECLINED" ? "declined" : "pending";
  if (remaining(expiresAt) === 0) outcome = "expired";
  return { outcome, order: { ...order, ...state }, expiresAt };
}

// Omitting accepted is a read-only reconciliation, never a payment retry.
export async function checkPayment({ booking, userId, accepted, get, post, isCurrent }) {
  const { order } = booking;
  const key = userId + ":" + order.id;
  if (inFlight.has(key)) return { outcome: "busy" };
  inFlight.add(key);

  const path = "/orders/" + order.id;
  const verify = async () => {
    const result = classify(await get(path), order, userId);
    if (blocked(key) && ["pending", "declined"].includes(result.outcome))
      return { outcome: "conflict" };
    return result;
  };
  try {
    const current = await verify();
    if (
      typeof accepted !== "boolean" ||
      booking.uncertain ||
      !["pending", "declined"].includes(current.outcome) ||
      !isCurrent()
    ) {
      return current;
    }

    try {
      const response = await post(path + "/pay", {
        paymentReference: paymentReference(),
        accepted,
      });
      const result = classify(response, order, userId);
      if (!["uncertain", "pending"].includes(result.outcome)) return result;
    } catch (error) {
      if (error.response?.status === 409) recordConflict(key);
      // A lost response does not tell us whether the server committed the payment.
    }
    return isCurrent() ? await verify() : uncertain;
  } catch {
    return uncertain;
  } finally {
    inFlight.delete(key);
  }
}
