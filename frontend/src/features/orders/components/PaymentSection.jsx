import { Button } from "../../../shared/ui/button.jsx";

export function PaymentSection({ disabled, onPay }) {
  return (
    <>
      <h3>Sandbox payment</h3>
      <p>Simulation only. No real card details are required.</p>
      <Button disabled={disabled} onClick={() => onPay(true)}>
        Simulate approved payment
      </Button>
      <Button secondary disabled={disabled} onClick={() => onPay(false)}>
        Simulate declined payment
      </Button>
    </>
  );
}
