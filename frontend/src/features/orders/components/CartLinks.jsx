import { Link } from "react-router-dom";
import {
  MATCHES_ROUTE,
  MY_ORDERS_ROUTE,
  MY_TICKETS_ROUTE,
} from "../../../app/routes/Routes.jsx";
import { buttonVariants } from "../../../shared/ui/button.jsx";

export function CartLinks() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link className={buttonVariants({ variant: "outline" })} to={MATCHES_ROUTE}>
        Back to matches
      </Link>
      <Link className={buttonVariants({ variant: "outline" })} to={MY_ORDERS_ROUTE}>
        My orders
      </Link>
      <Link className={buttonVariants({ variant: "outline" })} to={MY_TICKETS_ROUTE}>
        My tickets
      </Link>
    </div>
  );
}
