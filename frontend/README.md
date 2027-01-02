# FootPass frontend

The React and Vite client uses the [FootPass booking API](../backend/openapi.yaml). See the [deployment and verification guide](../README.md) for runtime requirements and release checks.

## Getting started on Windows

From the project root, copy the backend environment template if you do not already have a local configuration. Set the JWT secret, football-data token and database settings for your installation. Keep secrets out of version control.

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
# After configuring the environment
docker compose --env-file backend/.env up --build -d
docker compose --env-file backend/.env ps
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

- Registration creates a SUPPORTER. The backend manages MANAGEMENT and ADMIN accounts. Login and refresh use the `{message, data}` envelope. Logout returns HTTP 204. The client rotates both tokens together and shares one refresh request per tab. Sessions use `sessionStorage`. Production hardening should address XSS and duplicated sessions and consider server-managed HttpOnly cookies.
- Browse by competition, team or date. The API supplies crests, match details, zones and seat pages of 100 records.
- Guests can select seats before authentication. Only a confirmed server hold reserves them. Holds last up to ten minutes and checkout lasts up to fifteen minutes. Both windows end by kickoff. Repeating a hold does not reset its deadline. Recover active holds through GET /api/orders/holds and resume pending orders from order history.
- MatchResponse exposes maxTicketsPerUser. The backend checks buyer capacity, current availability and accepted prices. For ambiguous payment results, reconcile the order before deciding whether another attempt is allowed.
- Supporters can manage profiles, view orders, cancel eligible orders, access eligible QR tickets, list tickets for resale, withdraw listings, reserve tickets and resume purchases. The form caps resale prices at the original price. The server checks ownership and listing eligibility. Ticket details use the buyer’s actual purchase price.
- ADMIN and MANAGEMENT can manage stadiums, zones, match pricing and popularity ratings. Both roles check tickets against a selected match. Enter the code or scan using a keyboard scanner. On supported secure browsers, the native camera detector can fill the code. Only explicit confirmation consumes a valid ticket. A duplicate scan refuses entry. User management, competition management and provider synchronization require ADMIN.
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

The Playwright smoke script starts its own Vite server and intercepts API calls with fixtures. It uses installed Chrome or Edge on Windows, a browser selected via `CHROMIUM_PATH`, or Playwright Chromium (`npx playwright install chromium`). Set `SMOKE_WIDTH` to change the viewport width. The backend Maven suite exercises Spring Boot with disposable MySQL and Redis containers. Verify the deployed client against a staging instance before release. Camera tests use a controlled video stream and detector. Verify scanning on a supported HTTPS device, including denied permissions and the manual fallback.
