# FootPass

FootPass is a football ticketing application. Supporters can browse fixtures, select seats, reserve tickets, complete a simulated checkout and resell tickets. Staff manage fixtures, prices and stadiums, and check tickets at the gate. **Payments, refunds and resale transactions are simulated.** Prices are in Moroccan dirhams (DH).

| What you want to do | Where to start |
| --- | --- |
| Run the full stack with Docker | [Local setup](#local-setup), then [Docker sandbox](#docker-sandbox) |
| Try a complete booking without a football-data API key | [Local setup](#local-setup), then [Booking demo](#booking-demo) |
| Explore the UI without a backend | [Frontend preview](#frontend-preview) |
| Understand or extend the application | [Architecture](#architecture), [frontend guide](frontend/README.md) and [OpenAPI contract](backend/openapi.yaml) |

## Architecture

FootPass uses a React single-page application and a **Spring Boot modular monolith**. The backend modules share one deployment and database, so a booking can update inventory, orders and tickets within a database transaction.

```mermaid
flowchart TD
    Browser["Browser · React"] -->|"Pages and /api requests"| Web["Nginx or Vite · 5173"]
    Web -->|"/api"| API["Spring Boot · 8080"]
    API --> SQL[("MySQL · bookings and inventory")]
    API --> Redis[("Redis · sessions, limits and cache")]
    API -->|"Import fixtures"| Provider["football-data.org"]
    API -->|"Send email"| SMTP["SMTP server"]
```

Nginx serves the built frontend in Compose. Vite replaces it during development. Both forward `/api` requests to Spring Boot. The provider and email integrations are optional for the booking demo.

### Technologies

| Layer | Technologies | Responsibility |
| --- | --- | --- |
| Browser | React 18, JavaScript, React Router, Context, Axios, Zod | Routing, session state, HTTP requests and validation |
| Presentation | Tailwind CSS 4, Motion, Lucide, qrcode.react | Responsive controls, transitions, icons and digital tickets |
| Backend | Java 21, Spring Boot 4.2, Spring MVC, Spring Security, JAVA JWT | REST API, authentication, authorization and business rules |
| Persistence | Spring Data JPA, Hibernate, JDBC, MySQL 8.0, Flyway | Transactions, inventory locking, queries and schema migrations |
| Shared state | Redis 7, Spring Data Redis | Refresh grants, password recovery, rate limits and caching |
| Integrations | football-data.org, Spring Mail, Power BI client | Fixtures, email delivery and optional reporting |
| Build and delivery | Maven Wrapper, Node.js 22, npm, Vite 6, Docker Compose, Nginx | Build the JAR and static assets, run local services |
| Quality | JUnit, MockMvc, Testcontainers, Node test runner, Playwright, ESLint, Prettier, GitHub Actions | Unit, integration, concurrency, browser and CI checks |

### Repository map

```text
backend/
  src/main/java/com/backend/    Domain modules, security and shared API code
  src/main/resources/           Spring configuration and db/migration SQL
  src/test/                     Backend and database integration tests
  openapi.yaml                  OpenAPI 3.1 for core client workflows
frontend/
  src/app/                      Router, route guards, layouts and navigation
  src/features/                 Auth, matches, orders, tickets, resale and admin
  src/shared/                   API client, hooks, UI controls and utilities
  src/styles/                   Tailwind entry point and design tokens
  tests/                        Frontend unit tests
  scripts/                      Playwright workflow and design checks
docker-compose.yml              Local services, health checks and volumes
.github/workflows/ci.yml        Automated verification
```

### How a booking works

1. The browser loads fixtures from `GET /api/matches`, then requests zones and seats for a fixture. A guest selection stays in the cart until authentication. Selecting seats alone does not reserve them.
2. The backend checks prices, availability and the buyer's ticket limit when the client requests a hold. A retry keeps the original deadline.
3. The client creates an order using `POST /api/orders` and an `Idempotency-Key`. After an interrupted request, it can recover the order with `GET /api/orders/by-request`.
4. A successful simulated payment issues tickets. Supporters retrieve them from `GET /api/tickets/me`. A resale transfer replaces the previous QR code.
5. Staff choose the admission match before submitting `POST /api/tickets/validate-qr`. Only a successful check-in consumes the ticket. HTTP 200 can also carry a refusal, so clients must inspect the result.

The [OpenAPI file](backend/openapi.yaml) documents authentication, booking, admission and resale, including request bodies, pagination and error codes. It covers selected response fields and excludes administrative CRUD and reporting.

## Local setup

### 1. Choose a run mode

Use **one** of the following modes at a time. The Docker sandbox builds Java and Node inside containers. The booking demo runs the application locally and uses Docker for MySQL and Redis.

| Mode | Required software | Data |
| --- | --- | --- |
| Docker sandbox | Docker with Linux containers and Compose v2 | Your configured database and optional provider import |
| Booking demo | Docker Compose v2, JDK 21, Node.js 22 and npm | Five sample fixtures in a dedicated local database |
| Frontend preview | Node.js 22 and npm | Read-only browser fixtures |

### 2. Open the repository

Clone the repository using its Git clone URL if you have not already done so. Open a terminal in the directory containing `docker-compose.yml`. Start Docker Desktop or Docker Engine, then check that the daemon and Compose are available.

```sh
docker info
docker compose version
```

Commands below start in the repository root unless a step says otherwise. For the UI-only mode, skip directly to [Frontend preview](#frontend-preview).

### 3. Create the local environment file

Skip the copy and secret generation if you already have a working `backend/.env`. Keep existing database passwords and the signing key. Changing the signing key invalidates existing sessions.

**Linux, macOS or Git Bash** with OpenSSL

```sh
test -f backend/.env || (umask 077 && cp backend/.env.example backend/.env)
openssl rand -base64 48
```

**Windows PowerShell**

```powershell
if (-not (Test-Path backend/.env)) {
    Copy-Item backend/.env.example backend/.env
}
$key = New-Object byte[] 48
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($key)
[Convert]::ToBase64String($key)
```

Each example prints a fresh signing key. Paste it into `JWT_SECRET` in `backend/.env`. Keep that file private. Never put credentials in `VITE_*` variables, which are bundled into browser code.

### 4. Configure the selected mode

Edit **`backend/.env`** using the [template](backend/.env.example) as a reference.

| Setting | Docker sandbox | Booking demo |
| --- | --- | --- |
| `MYSQL_ROOT_PASSWORD` and `DB_PASSWORD` | Choose two different passwords on first setup | Same requirement |
| `DB_NAME` | `backend_db` by default | `footpass_demo` |
| `SPRING_PROFILES_ACTIVE` | `sandbox` | `demo` |
| `FOOTBALL_DATA_TOKEN` | Set for provider imports or leave blank | Leave blank |
| `APP_SEED_ZONES` | Optional `true` for schematic zones in empty stadiums | Leave `false` |
| `JWT_SECRET` | Generated Base64 key | Generated Base64 key |

Use exactly one profile. The template's `default` profile disables simulated checkout. Keep the default host ports for these instructions.

**Existing database warning.** MySQL applies initial passwords and database creation settings only when initializing an empty volume. Changing `DB_NAME` later does not create another database. Use an isolated development environment for the demo or have the database owner provision `footpass_demo` and grant the application user access. Preserve existing volumes. Flyway automatically applies pending migrations at startup, so back up persistent databases before upgrades.

## Docker sandbox

### 1. Validate and start the stack

```sh
docker compose --env-file backend/.env config --quiet
docker compose --env-file backend/.env up --build -d
docker compose --env-file backend/.env ps
```

Compose starts MySQL and Redis, waits for their health checks, starts Spring Boot and then starts the frontend. The first build downloads dependencies. Repeat the last command until all four services are healthy.

### 2. Verify the application

Open the links in a browser. The last two requests pass through Nginx, which also verifies the connection between the frontend and backend.

| Address | Expected result |
| --- | --- |
| [Frontend](http://localhost:5173) | FootPass catalogue |
| [Backend health](http://localhost:8080/actuator/health) | Status `UP` |
| [Checkout capabilities](http://localhost:5173/api/payments/capabilities) | `data.sandbox` is `true` |
| [Matches](http://localhost:5173/api/matches?page=0&size=5) | A paginated response with `data.content` |

A new sandbox can have an empty catalogue. A provider token enables imports. A staff member still needs to ensure that stadium zones, prices and publication are ready. For a first booking with sample fixtures, use the dedicated demo below.

### 3. Stop or restart

```sh
docker compose --env-file backend/.env stop
docker compose --env-file backend/.env start
```

Use `up --build -d` again after code or configuration changes. Avoid `down -v` because it removes persistent data.

## Booking demo

Use this path on a fresh local setup to try a full purchase without provider credentials. The demo requires the **sole** profile `demo` and a MySQL connection to `localhost` or `127.0.0.1` with database `footpass_demo`. The containerized backend connects to the host named `mysql`, so run Spring Boot on your computer for this mode.

### 1. Start only the data services

After completing local setup with the demo settings, check the local tools and start MySQL and Redis.

```sh
java -version
node --version
npm --version
docker compose --env-file backend/.env up -d mysql redis
docker compose --env-file backend/.env ps
```

Wait for both services to become healthy. Set this additional line in `backend/.env` for the standalone backend.

```dotenv
DB_URL=jdbc:mysql://localhost:3307/footpass_demo?connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true&rewriteBatchedStatements=true
```

### 2. Start Spring Boot in the first terminal

```sh
cd backend
sh mvnw spring-boot:run
```

On Windows PowerShell use `./mvnw.cmd spring-boot:run` from `backend/`. Starting here lets Spring read the local `.env`. Wait for [backend health](http://localhost:8080/actuator/health) to report `UP`.

### 3. Start Vite in a second terminal

```sh
cd frontend
npm ci
npm run dev
```

Vite uses port 5173 and forwards `/api` to `http://localhost:8080`. Both ports must be free before starting the respective applications.

### 4. Book a ticket

Open [FootPass](http://localhost:5173). On first initialization, the demo creates five upcoming fixtures with seats. Choose a match, select a stand and seat, and add it to the cart. At payment, register a supporter account or sign in. Simulate approval and check **Orders** and **My tickets**. The demo skips existing fixtures on restart, so it does not refresh their dates.

Press Ctrl+C in each terminal to stop the applications. From the repository root, run `docker compose --env-file backend/.env stop mysql redis` to stop the data services.

## Frontend preview

For a read-only UI walkthrough, run the following from the repository root with Node.js 22.

```sh
cd frontend
npm ci
npm run dev
```

Open [the demo catalogue](http://localhost:5173/matches?demo=1) or [the UI kit](http://localhost:5173/ui-kit). These development-only views use browser fixtures. Use the booking demo to test real database writes.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Backend is unhealthy | Run `docker compose --env-file backend/.env logs --tail=100 backend`. Check database connectivity, Flyway validation and the JWT signing key. Redact secrets before sharing logs. |
| Checkout is unavailable | Inspect `/api/payments/capabilities`. Confirm the active profile and restart the backend after editing its environment. |
| Vite reports a port conflict | Stop the Compose frontend before running Vite. Both use 5173. |
| MySQL denies access | Compare the configured database and user with the existing volume. Host applications use port 3307 by default. Containers connect to `mysql:3306`. |
| No fixtures appear | Check publication and date filters. A blank provider token skips imports. Demo fixtures belong to the separate local demo database. |
| No recovery email arrives | Configure the SMTP settings below and verify that the sender can deliver mail. |

## Runtime and release

1. Build the executable JAR and frontend bundle with the checks below. Keep backend/.env outside the release artifacts. Deploy the JAR with Java 21 and serve frontend/dist with SPA fallback and the configured /api origin.
2. Use SPRING_PROFILES_ACTIVE=prod for hardened deployment. Set DB_URL, DB_USERNAME, DB_PASSWORD, REDIS_HOST, REDIS_PORT, REDIS_PASSWORD, JWT_SECRET and explicit HTTPS CORS_ALLOWED_ORIGINS through the deployment environment. Supply TLS at the ingress or in Spring. Restrict database and Redis access. Enable native forwarding only behind a trusted proxy with TRUSTED_PROXY_REGEX set. Keep authentication limits enabled. The local Compose stack is for development. Production excludes sandbox and demo.
3. All replicas must share the same MySQL primary and schema, Redis and JWT secret. Provider import and periodic pricing each use a dedicated MySQL session while running. Reserve two extra pool connections per instance alongside normal transaction capacity. Avoid connection multiplexing, forced idle disconnects during imports and multi-primary routing. Named locks prevent overlapping executions while connected. A lost connection releases the lock, so monitor database failovers and check the last import before retrying. The running flag is shared. Detailed reports remain per instance.
4. FOOTBALL_DATA_SYNC_INTERVAL defaults to 30m. Use 7d for weekly polling. FOOTBALL_DATA_SEASON=0 selects the season starting in July. Monitor failed competitions. Email delivery needs SPRING_MAIL_HOST, SPRING_MAIL_PORT, SPRING_MAIL_USERNAME, SPRING_MAIL_PASSWORD and FOOTPASS_RECOVERY_FROM. Verify STARTTLS and the sender. Purchase mail uses database claims and up to five attempts. SMTP is at-least-once and a crash after delivery can cause duplicates.
5. Test upgrades on a restored staging copy. Upgrade the backend before the client. Drain old authentication instances together because old binaries cannot consume newly hashed Redis refresh keys. Existing UUID refresh keys are accepted until rotation or expiry. On rollback, users with new keys may need to sign in again. Never log tokens, recovery codes, QR values or raw request bodies.

## Verification

Use a disposable working copy without a local provider key, SMTP account or production credentials. Docker must be available to Testcontainers.

```sh
(cd backend && JWT_SECRET="$(openssl rand -base64 48)" sh mvnw --batch-mode clean verify)
(cd frontend && npm ci && npm run lint && npm run format:check && npm test && npm run build && npx playwright install chromium && npm run test:smoke && npm run test:design)
```

Browser suites use fixtures. Before release, exercise these checks on a staging sandbox.

- Restore a guest cart after sign-in. Repeat the same seat hold and verify its original expiry. Create an order with an Idempotency-Key. Recover uncertain writes through /orders/by-request and /orders/{id} before retrying. Respect the server deadlines of up to ten minutes for the seat hold and fifteen minutes for checkout, both capped by kickoff.
- Pay, list and transfer a ticket. Check the buyer's price paid and the original face value separately. Verify the replaced QR is refused. Keep ticket codes private.
- On HTTPS or localhost, choose a match and scan with a supported camera or enter the code manually. Scanning only fills the field. Confirm once at the gate. Verify wrong-match rejection and duplicate refusal. Defaults allow admission from two hours before kickoff through thirty minutes after. Configure ADMISSION_BEFORE_KICKOFF and ADMISSION_AFTER_KICKOFF for other windows.
- Retry a failed recovery delivery and reset the password. Check that prior tokens fail, the grant is single-use and a second account cannot inherit another cart.

NOTE: THIS PROJECT IS FOR LEARNING PURPOSES ONLY
