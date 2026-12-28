import { Feedback } from "./Status.jsx";

export function ActionError({ action }) {
  return (
    <Feedback key={action.attempt} tone="error" timed>
      {action.error}
    </Feedback>
  );
}
