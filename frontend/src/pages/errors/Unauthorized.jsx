import { cardStyle } from "../../components/ui/card.js";

export function Unauthorized() {
  return (
    <section className={cardStyle}>
      <h1>Access denied</h1>
    </section>
  );
}
