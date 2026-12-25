import { Button } from "../../../shared/ui/button.jsx";

export function PaymentSection({ disabled, onPay }) {
  return (
    <div className="grid gap-2 border-t border-white/20 pt-4">
      <h3 className="m-0 text-subsection font-semibold text-canvas">Sandbox payment</h3>
      <p className="text-legend text-on-dark">
        Simulation only. No real card details are required.
      </p>
      <Button
        variant="inverse"
        className="mt-1 w-full"
        disabled={disabled}
        onClick={() => onPay(true)}
      >
        Simulate approved payment
      </Button>
      <Button
        variant="outline"
        className="w-full border-white/25 text-canvas hover:bg-white/10 hover:text-canvas"
        disabled={disabled}
        onClick={() => onPay(false)}
      >
        Simulate declined payment
      </Button>
    </div>
  );
}
