# Code review

Rushikesh – Online Personalized Fitness Class Booking Platform (Kinora)

Reviewed on 13 December 2026 by the AI coding assistant (Claude) as part of the project audit. The same assistant wrote most of this code, so this is a self-review, which is a weakness: an independent human review would likely find more. Where a point was checked by a test or a tool, that is said; everything else is from reading the code.

**Overall:** the code is small (about 7,200 lines across the client and server source), consistently structured and easy to follow. The core rules (no overbooking, payment verification, ownership checks) are handled on the server and covered by tests. The main weaknesses are no automated unit tests, a few large page components, and the hosting gaps listed in [BUG_REPORT.md](BUG_REPORT.md).

## 1. Folder structure — Good
- Clear split: `client/` (React) and `server/` (Express), each deployable on its own.
- The server follows a familiar layering: `routes → middleware → controllers → services → models`. Business rules that several controllers need (seat holds, refunds, notifications, recommendations) live in `services/`, not in controllers.
- All 39 routes are in one file (`server/src/routes/index.js`), so each endpoint's access rule can be checked in one place.

## 2. Naming — Good
- Names say what things do: `reserveSeat`, `releaseSeat`, `isBeforeCutoff`, `fitsAvailability`, `assertNoOverlap`, `recommendForUser`.
- Consistent conventions: camelCase functions, PascalCase models and components, one component per file.
- One trap, worth knowing: the code calls members `user` (the role name) while the UI says "member".

## 3. Readability — Good
- Each controller function starts with a comment naming its route, e.g. `/** PATCH /api/bookings/:id/cancel */`.
- Errors are thrown with a small `HttpError(status, message)` class and handled in one place (`middleware/error.js`), so controllers aren't full of `try/catch`.
- Comments explain *why*, e.g. why the seat update is atomic, or why emails fall back to the log.
- No `TODO`/`FIXME` left in the source.

## 4. Duplication — Minor issues
- The regex-escaping helper is written twice: `escapeRx` in `classController.js` and inline in `trainerController.js`. It could be moved to `utils/`.
- Some client pages repeat the same "loading / error / empty" pattern. The shared pieces in `components/ui.jsx` cover most of it.

## 5. Maintainability — Medium
- **Large page components:** `Classes.jsx` (361 lines), `Dashboard.jsx` (351) and `TrainerClasses.jsx` (275) mix data loading, filter state and layout. Splitting them into smaller components (e.g. a `ClassFilters` component) would make changes safer.
- **No unit tests.** Testing is done with the end-to-end script (36 flows) and the live check (57 checks). Those catch broken flows, but a unit test suite (e.g. for `fitsAvailability`, refund rules and the recommendation scoring) would pinpoint failures faster.
- **No CI.** Tests only run when someone runs them. A GitHub Actions workflow running `test:e2e` on each push would catch regressions before they deploy.
- Plain JavaScript (no TypeScript), so response shapes are documented in [API_DOCUMENTATION.md](API_DOCUMENTATION.md) rather than enforced by types.

## 6. Security — Good, with known gaps

| Area | What the code does | Checked by |
|---|---|---|
| Passwords | bcrypt hash; field is `select: false` and removed from JSON output | Live check: `/auth/me` has no password ✅ |
| Login | Same message for wrong password and unknown email; `String()` around email blocks `{"$gt": ""}` injection | Live check ✅ |
| Brute force | `express-rate-limit`: 100 requests per 15 min per IP on `/api/auth` | Code review |
| Tokens | JWT signed with `JWT_SECRET`; the server refuses to start in production without it | Code review |
| Roles and ownership | `protect` + `authorize(role)` middleware; each controller checks that the booking/class/review belongs to the caller | Live check: member → trainer route 403, other member's booking 403 ✅ |
| Mass assignment | Profile updates go through `pick()` with an allowlist, so `role` or `email` can't be changed | Code review |
| Query injection | Express 5's simple query parser ignores `type[$ne]=x`; search text is regex-escaped | Live check ✅ |
| Payments | Razorpay HMAC-SHA256 signature verified on the server; the client can't confirm a booking itself | Code review (no Razorpay keys to test with) |
| HTTP | `helmet` headers; CORS allowlist from `CLIENT_URL`; 1 MB JSON limit; 50 MB upload limit with image/video type filter | Live check: CORS, headers, 413 ✅ |
| Errors | 500 messages hidden in production | Code review |
| Secrets | `.env` git-ignored; `.env.example` files hold placeholders only; no secrets found in the repository | Repository scan ✅ |
| Dependencies | 0 vulnerabilities in production packages | `npm audit --omit=dev` ✅ (dev-only issue: BUG-009) |

Known gaps:
- JWT in `localStorage` (readable if an XSS bug ever appears). Mitigated by React's escaping; an `httpOnly` cookie would be stronger.
- No email verification and no "forgot password" flow.
- Uploaded files are checked by MIME type only, not by content.
- Database user is broader than needed (BUG-011); network access is open because of Render's changing IPs.

## 7. Performance — Medium
- Good: indexes match the main queries (upcoming classes by time/type, a user's bookings, a trainer's bookings and reviews). The class list is paginated (max 50). The client lazy-loads trainer pages and rarely used pages, so members don't download the trainer studio.
- The main bundle is 451 KB (140 KB gzipped). Acceptable, but it could be split further.
- The dashboard is slow on production (≈3.8 s) mainly because the server and database are on different continents (BUG-010). In code, `dashboard` loads bookings and then runs the recommendation queries one after another; some could run in parallel.

## 8. Error handling and reliability — Good
- One error handler turns invalid ids into 400, validation errors into 400, duplicate keys into 409 and file errors into 400. Unknown routes return JSON 404.
- The seat reservation is a single atomic database update with the condition `bookedCount < capacity`, so two people can't take the last seat at the same time.
- Unpaid seat holds expire after 15 minutes via the scheduler, so seats aren't lost forever.
- Weak spot: the scheduler runs inside the web process. On Render's free plan the process sleeps when idle, so reminders and hold expiry only run while it's awake.

## 9. Issues fixed during this review
| ID | Change | Commit |
|---|---|---|
| BUG-005 | `{ new: true }` → `{ returnDocument: 'after' }` (Mongoose 9 deprecation) | `45113a5` |
| BUG-006 / BUG-007 | Seed data: afternoon availability and classes; demo bookings now increase seat counters | `de1126b` |
| — | Added `test:live` (safe production checks) and `check:data` (read-only data checks) | `db388e7` |
| BUG-008 | `check:data` counts the real `pending_payment` status | `ac68b86` |
| BUG-004 | Mobile bottom buttons keep clear of the Netlify badge (`--badge-clearance`) | `fb4fc3b` |

## 10. Recommendations, in priority order
1. Add Cloudinary on Render so uploads survive redeploys (BUG-003). Emails and payments stay in demo mode by the owner's choice (BUG-001, BUG-002).
2. Limit the database user to the `kinora` database (BUG-011).
3. Decide on the server region (BUG-010).
4. Add a GitHub Actions workflow that runs `npm run test:e2e` on every push.
5. Add unit tests for availability, refunds and recommendation scoring.
6. Split `Classes.jsx` and `Dashboard.jsx` into smaller components; move `escapeRx` to `utils/`.
7. Consider `httpOnly` cookies for the token, plus email verification and password reset.
