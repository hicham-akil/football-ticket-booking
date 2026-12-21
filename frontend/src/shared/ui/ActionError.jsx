import { Feedback } from "./Status.jsx";

export function ActionError({ action }) {
  return <Feedback tone="error">{action.error}</Feedback>;
}
