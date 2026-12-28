import { TimedMessage } from "./Status.jsx";
import { CircleAlert } from "lucide-react";

export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <TimedMessage key={String(children)}>
      <div
        id={id}
        role="alert"
        className="flex items-start gap-1.5 pt-1.5 text-meta text-danger"
      >
        <CircleAlert size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
        <span className="min-w-0 wrap-anywhere">{children}</span>
      </div>
    </TimedMessage>
  );
}
