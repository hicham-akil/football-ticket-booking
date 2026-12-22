# FootPass API gap report

## P0 implementation

Both P0 changes are approved and implemented. P1 and P2 are approved for later stages, pending review of this stage. No database migration or purchase-role restriction was added.

- **Price cap (922feeb).** POST `/api/resale` compares the new asking price to the locked ticket's originalPrice. Above face value returns HTTP 400 with `fieldErrors.price` before any write. Equal and lower valid prices are accepted. Existing listings are unchanged.
- **Public reads.** GET `/api/resale` and `/api/resale/{id}` always return only id, matchId, homeTeamName, awayTeamName, kickoffAt, zoneName, seatRow, seatNumber, price, status and createdAt. This applies even when a token is sent. Public list filters and the existing active-only rule are unchanged.
- **Signed-in reads.** GET `/api/resale/viewer` and `/api/resale/viewer/{id}` require authentication. They add isSeller, isBuyer, canReserve, canPay and canWithdraw for the current principal. Only the buyer gets paymentStatus and a non-null reservedUntil when applicable. Actions reflect current ownership, listing state and relevant timing and inventory limits. The write endpoints recheck their rules. GET `/api/resale/me` retains its participant fields and adds the flags.
- **Frontend.** Signed-in marketplace and detail requests use the viewer endpoints. Guests use the public endpoints. Personal listings use the authenticated /me response. Existing frontend role checks and payment reconciliation remain in place. Deploy both sides together because older clients rely on the redacted IDs.
- **P0 verification.** Both implementation snapshots passed all 20 backend tests in 13 suites. Existing integration scenarios now cover the cap, unchanged ticket state on rejection, grandfathered prices, redaction across listing states, guest denial and buyer-only payment context. Frontend checks passed 88 unit tests, production build, formatting, desktop and mobile browser workflows and design smoke at 1440, 768 and 375px. Lint had five existing warnings. Browser tests used simulated responses. The new backend contracts were exercised separately through MockMvc and Testcontainers.
- **Open question.** Should the backend limit booking and resale purchases to SUPPORTER accounts? Current authorization is unchanged.

| Gap or completed item | Fix | Breaking? | Priority |
|---|---|---|---|
| Public resale privacy | Public allowlist and authenticated viewer actions implemented. | Yes, redaction | P0 done |
| Face-value cap on new listings | Server rejects overpriced listings before changing ticket status. | Yes, stricter writes | P0 done |
| Some 400s omit fieldErrors or use different keys | Preserve existing keys, add aliases and a form-level fallback. | No, additive | P1 |
| No match price floor, availability summary, stadium ID or current cap | Add fields and one grouped inventory query per page. | No | P1 |
| Order history loads items once per order | Batch items by page of order IDs. | No | P1 |
| Order, ticket and resale cards lack match context and authoritative prices or expiry | Extend existing DTOs with the missing fields per screen. | No | P1 |
| Invalid stadium sort returns 500 | Validate list sorts and return a field-specific 400. | Yes, status change | P1 |
| Direct Vite logout preflight omits X-Refresh-Token | Allow the header and explicitly configured dev origins. | No | P1 |
| Admin search and flag values vary | Add optional search and stable flag identifiers alongside country names. | No | P2 |
| Five league rows exist without a complete demo profile | Add opt-in synthetic fixtures, venues, prices and inventory. | No migration proposed | P2 |

## Original audit at 3b9c31b

The following findings describe the pre-P0 baseline. The P0 section above supersedes the original resale findings. P1 and P2 work has not started.

## Screen coverage

Reviewed all 12 reference images in `ui-design/images/`. Used `design.patch` only to identify data shapes. Paths below are relative to `/api`. Read endpoints use GET unless marked otherwise. Existing success envelopes use `message` and `data`. Paged data includes `content, page, size, totalElements, totalPages, first, last`.

| Screen | Existing endpoint and fields | Finding |
|---|---|---|
| 01 Home and catalogue | `/matches` returns MatchResponse with id, home/away team names, short names and crest URLs, competitionCode/Name, stadiumName/City/Country, season, matchday, kickoffAt, status, published. `/teams` and `/competitions` supply filter IDs and names. | Week query works. No fromPrice or availableSeats. Bookable by time/status is distinct from having inventory. |
| 02 Sign in and 02b registration | POST `/auth/login`, `/auth/register` return AuthResponse with id, firstName, lastName, email, role and tokens. | Artwork and copy are local. Registration phone is optional. No extra public profile fields needed. |
| 03 Match details and seats | `/matches/{id}`, `/matches/{id}/zones` (zoneId, zoneName, price and total/available/locked/sold counts), `/matches/{id}/seats` (id, zoneId, zoneName, seatRow, seatNumber, price, status, lockExpiresAt). | MatchResponse lacks stadiumId and maxTicketsPerUser. Publication returns a cap but later reads do not. Use the existing match fields rather than matching stadium labels in publication. Stadium illustration is client-side. |
| Cart and checkout | POST `/matches/{id}/seats/lock` returns matchId, lockExpiresAt, seats. POST `/orders`, `/orders/{id}/pay`, `/orders/{id}/cancel` and GET `/orders/{id}` use OrderResponse. | Initial hold is 10 minutes. Creating an order renews locks for 15 minutes. Add pending expiresAt from the authoritative deadline, retaining orderedAt. |
| 06 Orders | `/orders` and detail include matchId, team names, kickoffAt, status, totalAmount, paymentStatus, paymentReference, orderedAt/paidAt/cancelledAt/refundedAt, items with seatId, zoneId/Name, seatRow/Number, price. | Add both crests, competition and stadium name/city. Item price is the order snapshot. |
| 07 Tickets and 08 ticket detail | `/tickets/me`, `/tickets/{id}` include orderId, matchId, teams, kickoffAt, stadiumName, seatId, zoneName, seatRow/Number, originalPrice, status, qrToken, createdAt. | Add both crests, competition and stadiumCity. No independent ticket expiry rule found. Keep QR data restricted to authorized reads. |
| 09 My listings | `/resale/me` includes seller or buyer involvement, ticketId, matchId, parties, seat, price, status, reservedUntil, paymentStatus, paidAt, transferredAt, createdAt. POST `/resale` takes ticketId and price. | Add originalPrice, both crests, competition and venue. Reservation TTL is 10 minutes. Withdrawal, reserve and pay are authenticated POST actions. |
| 10 Marketplace and 11 listing | `/resale` filters by status, matchId, minPrice, maxPrice and restricts results to ACTIVE. `/resale/{id}` reads any status. Both use ResaleListingResponse with team names, kickoffAt, zoneName, seatRow, seatNumber and asking price. | Same presentation gaps as 09. Public and participant responses need separate privacy rules. No public QR token was found. |
| 12 Profile | GET/PATCH `/users/me` uses UserResponse with id, firstName, lastName, email, phone, role, createdAt, updatedAt. | Initials derive from names. No password should be returned. |
| 13 Admin | `/stadiums` name/city/country, `/zones` and `/stadiums/{id}/zones` stadiumId/name/rowCount/seatsPerRow/totalSeats, `/teams` crestUrl/venueName/stadiumId/stadiumName, `/competitions` code/name/country, `/users` identity/role, `/matches` publication and status. | POST `/admin/matches/{id}/publish` accepts zonePrices and optional maxTicketsPerUser. Admin status and unpublish routes exist. Country and list gaps below. |
| Staff QR and KPI | POST `/tickets/validate-qr` takes qrToken and returns valid, message, ticketId, matchId, zone and seat details, status. KPI uses optional VITE_POWERBI_EMBED_ENDPOINT. | QR success consumes the ticket and returns USED. No read-only scan implied. No built-in Power BI embed endpoint found. External deployment unverified. |

## Contract evidence and approval boundaries

- **Privacy (P0).** `ResaleController`, `ResaleService.getById` and `ResaleMapper` share a DTO across public and private reads. Public records include ticketId and sellerId. Detail can also expose buyerId, reservedUntil, paymentStatus, paidAt and transferredAt. `ResalePurchase.jsx` uses publicOnly even for signed-in users, and `resaleState.js` compares IDs. Add an authorized participant view with viewer-relative permissions first. Removing fields or restricting existing public detail is a separate approval decision. An additive endpoint alone cannot close the exposure.
- **Price integrity (P0).** `ResaleForm.jsx` caps price at originalPrice. `CreateResaleListingRequest` checks minimum 0.01 and 8 integer/2 fractional digits. `ResaleService.createListing` checks ownership, ticket state and match timing, then saves the requested price without comparing face value. No equivalent check found in migrations. Rejecting a formerly accepted price needs approval. Test equal, below, above and unchanged ticket state on rejection.
- **Guests and roles.** `SecurityConfig` permits public match, match zone/seat, team, stadium, zone, competition and resale GETs. Draft detail is admin-only. Seat and zone reads require publication. Lock/unlock, orders, tickets, personal listings and mutations require authentication. QR check-in requires ADMIN or MANAGEMENT. Authentication alone does not enforce a SUPPORTER-only purchase policy. Confirm that policy before tightening access.
- **Time and paging.** `MatchController` accepts zoneless ISO LocalDateTime from/to. `BackendApplication` and football-data sync use UTC. `MatchSpecifications` includes both boundaries and limits public results to published future SCHEDULED/TIMED fixtures. `MatchService` defaults to kickoffAt ascending. Allowed sort keys are id, kickoffAt, season, matchday, status and published. Default size 5, configured cap 100. Existing frontend fetches all week pages. Consider id as a stable tie-breaker.
- **Query cost.** `MatchRepository` fetches competition, teams and stadium together. `SeatRepository.findZoneAvailability` aggregates one match. Add one grouped query over page IDs using the same effective-availability predicate including expired locks. Return the minimum available price or null when sold out, and zero available seats. `OrderService.java:119-120` calls findByOrderId for every result. Fetch items with seats/zones once per page and group by order ID. `TicketStore` and `ResaleListingRepository` already fetch several associations. Include new competition and venue joins where needed. Verify query counts against multiple page sizes.
- **Admin lists.** Pageable resources support stadium name/city/country, zone name/stadiumId, team name/stadiumId, competition country/code, user name/role and structured match filters. Common CRUD lists default to id ascending except zones by name. Competition name and free-text fixture search are missing. Preserve existing params and sort defaults. `adminService.js` requests ten rows per resource page. Add optional searches and include new filters in cache keys.
- **Flags and demo.** V4 seeds PL England, PD Spain, BL1 Germany, SA Italy and FL1 France. The sync configuration lists all five. Country is free text, and stadiums also include Monaco. Keep display names and add an optional flag key with a fallback. No complete backend demo profile found. Frontend demo data is isolated. Keep synthetic fixtures opt-in and separate from production. No migration authorized.
- **CORS.** `SecurityConfig` allows localhost:5173 by default, Authorization and Content-Type. `authService.js` sends X-Refresh-Token on logout. Live preflight allowed only Authorization from that pair. The 127.0.0.1:5173 origin returned 403. The same-origin Vite proxy avoids this problem. Configure extra origins explicitly.

## Errors and validation

`ErrorResponse` uses timestamp, status, error, message, path and optional fieldErrors. NON_EMPTY omits null or empty maps. `GlobalExceptionHandler` maps body validation errors by field and retains full constraint paths. Unreadable bodies, type mismatches, generic framework errors and ResponseStatusException can omit the map. Preserve existing keys and messages. Return exact field keys where known and a documented nonempty form-level entry for unassignable 400s. Never echo submitted secrets.

| Case | Evidence |
|---|---|
| 400 | User integration test covers fieldErrors.email/password. Live invalid from and match sort omitted fieldErrors. |
| 401 / 403 / 429 | SecurityErrorResponseWriter uses the same envelope without fieldErrors. Anonymous private reads returned 401. Security tests cover forbidden and throttled requests. CORS failures occur before controller handling. |
| 404 / 409 | Live missing match, seat list, match zones and resale detail returned 404 envelopes. Service conflicts preserve the reason, integrity violations use a generic 409. Conflict statuses covered by integration tests. |
| 5xx | Unexpected failures use generic 500. Live invalid stadium sort returned 500 with the five base keys. Proxy and external-service errors were not verified. |

- Registration and user creation require nonblank names up to 60, email up to 120, password 8–72 and optional international phone (+ and 2–15 digits, first nonzero). HTML required does not reject whitespace like NotBlank. Login UI caps password at 72 while LoginRequest only requires nonblank. Profile PATCH allows omitted names while the form requires both. Admin user creation also requires role.
- Stadium name max 100, optional city max 60 and country max 60. Competition code/name/country max 10/80/60. Zone name max 40 and positive integer dimensions. UI limits largely align. Team assignment requires stadiumId. Publish prices are nonnegative with 8 integer and 2 fractional digits, optional cap 1–10. Map zonePrices[i].price to zone-{zoneId} using submitted order and maxTicketsPerUser to cap. Preserve indexed keys.
- QR input trims and requires a value but lacks the DTO's 36-character limit. Map to qrToken. Seat lock and order requests take 1–10 seat IDs, with the match-specific cap checked during locking. PaymentReference is nonblank up to 40. The UI validates reversed date/price ranges, while list filters can return no results instead. New rejections require approval.

**Enums checked.** Match SCHEDULED, TIMED, IN_PLAY, PAUSED, EXTRA_TIME, PENALTY_SHOOTOUT, FINISHED, SUSPENDED, POSTPONED, CANCELLED, AWARDED. Seat AVAILABLE, LOCKED, SOLD. Order PENDING, PAID, CANCELLED. Payment NOT_ATTEMPTED, ACCEPTED, DECLINED, REFUNDED. Ticket VALID, FOR_SALE, CANCELLED, USED. Resale ACTIVE, RESERVED, SOLD, WITHDRAWN. Roles SUPPORTER, ADMIN, MANAGEMENT. Expiry is represented by deadlines and transitions, not a separate EXPIRED enum.

## Baseline and limits

`backend/mvnw.cmd test` passed 20 tests across 13 suites, with 0 failures, errors or skips. Live read-only checks against localhost:8080 confirmed 200 for matches, teams, stadiums, competitions, zones and resale. A size of 101 was capped at 100. There were five competitions, 96 teams, 94 stadiums and no weekly matches, zones or active listings. Populated public listing privacy and cross-page SQL counts were assessed from code, not measured live. No live purchases, check-ins, account writes, throttling or migrations were performed. Test success does not cover every proposed contract. Step 2 requires approval and a passing backend suite per commit.
