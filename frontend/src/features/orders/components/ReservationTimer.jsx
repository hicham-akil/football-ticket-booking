import { Countdown } from "../../../shared/ui/countdown.jsx";

export function ReservationTimer({ secondsLeft, order, expiresAt, onExpire }) {
  return secondsLeft === null ? (
    <p role="status">
      Expiration time unknown.{" "}
      {order
        ? "Check your order status."
        : "We could not confirm how long your seats are held."}
    </p>
  ) : (
    <Countdown
      expiry={expiresAt}
      onExpire={onExpire}
      label={order ? "Time left to pay" : "Seat hold remaining"}
      expired={order ? "Payment window closed" : "Reservation expired"}
    />
  );
}
