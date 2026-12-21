export function ActionError({ action }) {
  return action.error ? (
    <p role="alert" className="text-[#fca5a5]">
      {action.error}
    </p>
  ) : null;
}
