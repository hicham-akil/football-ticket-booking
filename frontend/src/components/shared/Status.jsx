import { Button } from "../ui/button.jsx";

export function Status({ state }) {
  return state.loading ? (
    <p role="status">Loading…</p>
  ) : state.error ? (
    <p role="alert" className="text-[#fca5a5]">
      {state.error}{" "}
      <Button secondary onClick={state.refresh}>
        Try again
      </Button>
    </p>
  ) : null;
}
