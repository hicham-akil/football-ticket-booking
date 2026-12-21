import { cardStyle } from "../../shared/ui/card.js";

export function Unauthorized() {
  return (
    <section className={cardStyle}>
      <h1>Access denied</h1>
    </section>
  );
}
