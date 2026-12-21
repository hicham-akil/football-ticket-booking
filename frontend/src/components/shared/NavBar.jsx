import { Link } from "react-router-dom";
import {
  HOME_ROUTE,
  MATCHES_ROUTE,
  MARKETPLACE_ROUTE,
  CART_ROUTE,
  MY_ORDERS_ROUTE,
  MY_TICKETS_ROUTE,
  MY_LISTINGS_ROUTE,
  PROFILE_ROUTE,
  ADMIN_ROUTE,
  KPI_ROUTE,
} from "../../routes/Routes.jsx";
import { LogoutButton } from "./LogoutButton.jsx";
import { SignInLink } from "./SignInLink.jsx";
import { STAFF_ROLES, useAuth } from "../../context/AuthContext.jsx";
import { buttonStyle } from "../ui/button.jsx";

const navLinkStyle =
  "text-[13px] font-[650] uppercase tracking-[0.08em] text-[#c8c8c8] hover:text-gold max-[521px]:text-[11px]";
export function NavBar() {
  const { user } = useAuth();
  return (
    <nav className="sticky top-3 z-10 mx-auto mt-4 flex max-w-[1320px] flex-wrap items-center justify-between gap-5 rounded-[60px] border border-solid border-[#353025] bg-[#111110f5] px-6 py-3 backdrop-blur-[12px] max-[901px]:static max-[901px]:mx-3 max-[901px]:my-2 max-[901px]:rounded-[20px] max-[701px]:gap-2">
      <Link
        className="text-[29px] font-[950] italic tracking-[-1px] text-white hover:text-gold [&_span]:text-gold"
        to={HOME_ROUTE}
      >
        Foot<span>Pass</span>
      </Link>
      <div className="flex flex-wrap items-center gap-3 flex-1 justify-end max-[651px]:justify-start max-[761px]:text-[13px]">
        <Link className={navLinkStyle} to={MATCHES_ROUTE}>
          Matches
        </Link>
        <Link className={navLinkStyle} to={MARKETPLACE_ROUTE}>
          Resale
        </Link>
        {user?.role === "SUPPORTER" && (
          <>
            <Link className={navLinkStyle} to={CART_ROUTE}>
              Cart
            </Link>
            <Link className={navLinkStyle} to={MY_ORDERS_ROUTE}>
              Orders
            </Link>
            <Link className={navLinkStyle} to={MY_TICKETS_ROUTE}>
              Tickets
            </Link>
            <Link className={navLinkStyle} to={MY_LISTINGS_ROUTE}>
              Listings
            </Link>
          </>
        )}
        {STAFF_ROLES.includes(user?.role) && (
          <>
            <Link className={navLinkStyle} to={ADMIN_ROUTE}>
              Management
            </Link>
            <Link className={navLinkStyle} to={KPI_ROUTE}>
              KPI
            </Link>
          </>
        )}
        {user ? (
          <>
            <Link className={navLinkStyle} to={PROFILE_ROUTE}>
              Profile
            </Link>
            <LogoutButton />
          </>
        ) : (
          <SignInLink className={buttonStyle()}>
            Sign in
          </SignInLink>
        )}
      </div>
    </nav>
  );
}
