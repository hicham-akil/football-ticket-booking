import { Card } from "../../shared/ui/card.jsx";

export function Unauthorized() {
  return (
    <Card as="section">
      <h1 className="m-0">Access denied</h1>
    </Card>
  );
}
