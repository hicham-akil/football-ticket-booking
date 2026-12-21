# FootPass frontend

This React and Vite client integrates with the December 19, 2026 backend. The Premium and Power BI frontend replaced the original Vite scaffold in `frontend/`. The backend and Docker Compose configuration are unchanged.

## Getting started on Windows

From the project root, copy the backend environment template if you do not already have a local configuration. Set the JWT secret, football-data token and database settings for your installation. Keep secrets out of version control.

```powershell
Copy-Item backend/.env.example backend/.env
# After configuring the environment
docker compose up --build -d
docker compose ps
```

Open http://localhost:5173. Spring Boot listens on http://localhost:8080. To develop outside Docker, keep the backend, MySQL and Redis running and free port 5173 for Vite.

```powershell
cd frontend
npm ci
npm run dev
```

Vite proxies `/api` to http://localhost:8080 or `API_PROXY_TARGET`. The default Docker build serves the production bundle with Nginx on port 5173, forwards `/api/` to the Compose service `backend:8080` and serves the SPA entry point for browser routes. Use HTTPS at the public ingress. For containerized Vite development, build the `development` target and join the backend's Docker network. Local `npm run dev` remains available. If you use a different API origin, configure CORS and allow the `X-Refresh-Token` header on the server or use the proxy.

## Frontend structure

- `src/main.jsx` mounts the router and authentication provider. `src/app/App.jsx` composes the booking provider and route tree.
- `src/app/` contains layouts, navigation, error pages and routing. `routes/Routes.jsx` defines URL constants. `routes/Router.jsx` groups protected pages by role using `ProtectedRoute`.
- `src/features/` groups code by domain. Each of `auth`, `matches`, `orders`, `tickets`, `resale` and `admin` contains the directories it uses from `pages/`, `components/`, `hooks/`, `api/` and `model/`. Domain services live in `api/` and business rules in `model/`.
- For booking, start with `matches/pages/MatchDetails.jsx` and `matches/hooks/useSeatSelection.js`. Follow the reservation through `orders/hooks/BookingContext.jsx` to `orders/pages/Cart.jsx` and `orders/hooks/useCheckout.js`.
- `src/shared/` contains reusable UI, hooks, API clients and library functions. `api/axios.js` manages sessions and token refresh. `api/services.js` handles common requests, pagination and errors. Shared code does not import from features or the app.
- `src/styles/index.css` imports the design tokens from `tokens.css` and Tailwind utilities through the Vite plugin. Preflight remains disabled.

## Features and integration limits

- Registration creates a SUPPORTER. The backend manages MANAGEMENT and ADMIN accounts. Login, logout and refresh use the existing `{message, data}` envelope. The client rotates both tokens together and shares one refresh request per tab. Sessions use `sessionStorage`. Production hardening should address XSS and duplicated sessions and consider server-managed HttpOnly cookies.
- Browse by competition, team or date. The API supplies crests, match details, zones and seat pages of 100 records.
- Seats are held for 10 minutes. Orders have a 15-minute payment window. Simulated approvals and declines use unique UUID references. Reservations are stored per user in the tab. Pending orders can be resumed from order history. A seat hold without an order cannot be restored in another browser because there is no cart retrieval endpoint.
- The server enforces ticket limits from 1 to 10, with a default of 4. `MatchResponse` does not expose `maxTicketsPerUser`. Cancellation and resale eligibility use kickoff time, replacing the older 48-hour and 2-hour limits.
- Supporters can manage profiles, view orders, cancel eligible orders, access eligible QR tickets, list tickets for resale, withdraw listings, reserve tickets and resume purchases. The form caps resale prices at the original price. The server must enforce prices, ownership, limits and transaction consistency.
- Both staff roles manage stadiums, zones and team assignments and validate QR values by scanner or manual entry. There is no integrated camera. Administrators also manage users, competitions, publication, pricing, status and synchronization.
- The original Power BI report is in `bi/`. Embedding requires a separately configured server endpoint. The dashboard uses no simulated KPI data.

The client uses UTC timestamps and the browser clock. No server clock endpoint is provided. Check uncertain outcomes against order history before retrying. The forms display server errors and validation details.

## Verification

```sh
npm run lint
npm run format:check
npm test
npm run build
npm run test:smoke
```

The Playwright smoke script starts its own Vite server and intercepts API calls with fixtures. It uses installed Chrome or Edge on Windows, a browser selected via `CHROMIUM_PATH`, or Playwright Chromium (`npx playwright install chromium`). Set `SMOKE_WIDTH` to change the viewport width. Real Spring Boot, Docker, MySQL, Redis, concurrency and token renewal still need integration testing before production use.
