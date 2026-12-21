import { Link } from "react-router-dom";
import {
  MATCHES_ROUTE,
  MY_ORDERS_ROUTE,
  MY_TICKETS_ROUTE,
} from "../../../app/routes/Routes.jsx";
import { buttonStyle } from "../../../shared/ui/button.jsx";

export function CartLinks() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link className={buttonStyle(true)} to={MATCHES_ROUTE}>
        Back to matches
      </Link>
      <Link className={buttonStyle(true)} to={MY_ORDERS_ROUTE}>
        My orders
      </Link>
      <Link className={buttonStyle(true)} to={MY_TICKETS_ROUTE}>
        My tickets
      </Link>
    </div>
  );
}
