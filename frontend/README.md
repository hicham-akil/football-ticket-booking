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

- `src/main.jsx` mounts the router and authentication provider. `src/App.jsx` composes booking state and the route tree.
- `src/routes/` defines URL constants, the route tree and access checks. Browser routes include `/login`, `/matches`, `/resale`, `/cart`, `/orders`, `/tickets`, `/my-listings` and `/profile`. API paths remain unchanged.
- `src/pages/` contains route screens. `src/layouts/` contains the shared shell. Feature components live in `src/components/shared/` and reusable UI elements in `src/components/ui/`.
- `src/context/` manages authentication and account-specific bookings. `src/hooks/` provides data loading, action state and time updates.
- `src/api/axios.js` configures public and authenticated clients and token refresh. `src/utils/services.js` handles common requests, pagination and errors. Domain services live in `src/utils/services/`. Other utilities handle dates, prices, booking storage, seat reservations and payment reconciliation.
- Tailwind CSS runs through the Vite plugin. `src/css/index.css` defines theme tokens and global defaults. Native browser typography and spacing are preserved without Preflight.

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
npm test
npm run build
npm run test:smoke
```

The Playwright smoke script starts its own Vite server and intercepts API calls with fixtures. It uses installed Chrome or Edge on Windows, a browser selected via `CHROMIUM_PATH`, or Playwright Chromium (`npx playwright install chromium`). Set `SMOKE_WIDTH` to change the viewport width. Real Spring Boot, Docker, MySQL, Redis, concurrency and token renewal still need integration testing before production use.
