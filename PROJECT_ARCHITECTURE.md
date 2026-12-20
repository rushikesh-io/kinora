# Project architecture

Rushikesh – Online Personalized Fitness Class Booking Platform (Kinora)

## 1. Big picture

```
 Browser (member / trainer)
        │  HTTPS
        ▼
 ┌──────────────────────────┐        ┌──────────────────────────────┐        ┌─────────────────────┐
 │ Netlify                   │  JSON  │ Render (Node.js web service)  │ Mongoose│ MongoDB Atlas        │
 │ React app (static files)  │ ─────► │ Express REST API  /api/*      │ ──────► │ database "kinora"    │
 │ kinora-fitness.netlify.app│ ◄───── │ kinora-api-rgxv.onrender.com  │ ◄────── │ cluster in Mumbai    │
 └──────────────────────────┘        └──────────────────────────────┘        └─────────────────────┘
                                         │            │           │
                                         ▼            ▼           ▼
                                    Razorpay     Brevo / SMTP   Cloudinary
                                   (payments)   Twilio (email,  (uploads,
                                                   SMS)          optional)
```

- The **frontend** is a single-page React app. Netlify serves its built files; every URL is rewritten to `index.html` so React Router can handle it.
- The **backend** is a stateless Express API. It never renders pages; it only returns JSON.
- **MongoDB Atlas** stores all data. Only the backend talks to it.
- External services are optional. When their keys are missing, the backend falls back: payments run in demo mode, emails are written to the log, and uploads go to local disk.

## 2. Frontend (`client/`)

| Folder | Purpose |
|---|---|
| `src/main.jsx`, `src/App.jsx` | Starts React and defines all routes. Trainer pages and rarely used pages are lazy-loaded (code splitting) |
| `src/api/client.js` | One Axios instance: base URL from `VITE_API_URL`, adds the JWT to every request, logs the user out on a 401 |
| `src/context/AuthContext.jsx` | Holds the logged-in user, plus `login`, `register`, `logout` and `updateProfile` |
| `src/components/` | Reusable pieces: `Layout`, `ProtectedRoute`, `ClassCard`, `TrainerCard`, `AuthShell`, `ReviewModal`, and small UI parts in `ui.jsx` |
| `src/pages/` | One file per screen: Home, Classes, ClassDetail, Trainers, TrainerDetail, Login, Register, Welcome, Dashboard, MyBookings, Checkout, Profile, DesignSystem, NotFound |
| `src/pages/trainer/` | Trainer studio: Overview, Classes, Availability, Bookings, Reviews, Profile |
| `src/utils/` | Formatting (dates, money, class-type colors and photos) and calendar (Google link, .ics) export, form rules |
| `src/index.css` | Tailwind v4 design tokens and shared classes (see [DESIGN.md](DESIGN.md)) |

**State management:** React state inside each page, plus one `AuthContext` for the logged-in user. Data is fetched from the API when a page opens; there is no global store, because pages don't share much data.

**Routing and access:** `ProtectedRoute` checks the user's role before showing member or trainer pages. This is only for the user experience: **the real permission checks happen on the server.**

## 3. Backend (`server/`)

```
request → helmet / CORS / JSON parser / rate limit (auth routes)
        → routes/index.js          (URL → controller, plus auth middleware)
        → middleware/auth.js       (protect: valid JWT; authorize: member or trainer)
        → controllers/*.js         (read input, check rules, call models/services, send JSON)
        → services/*.js            (shared business logic)
        → models/*.js              (Mongoose schemas → MongoDB)
errors → middleware/error.js       (one place that turns errors into JSON with the right status code)
```

| Folder | Purpose |
|---|---|
| `src/server.js`, `src/app.js` | Starts the server; builds the Express app and its middleware |
| `src/config/` | Constants (class types, goals, time slots, cut-off hours) and the database connection |
| `src/routes/index.js` | All 40 endpoints in one file, so access rules can be seen at a glance |
| `src/middleware/` | `auth.js` (`protect`: valid JWT; `authorize`: allowed roles), `error.js` (404 and error handler) |
| `src/controllers/` | auth, classes, trainers, bookings, payments, reviews, users |
| `src/services/` | `bookingService` (seat hold, cancel, refund), `recommendations`, `razorpay`, `notify` (email/SMS), `emailTemplates`, `media` (uploads), `progress` (weekly goal and streak) |
| `src/jobs/scheduler.js` | Every 5 minutes: expire unpaid holds, complete finished classes, send 24-hour reminders |
| `src/utils/` | Time-zone helpers, `HttpError`, seed data |
| `scripts/` | `e2e.mjs`, `live-check.mjs`, `check-data.mjs` (see [TESTING_REPORT.md](TESTING_REPORT.md)) |

### Key design decisions
1. **No overbooking:** a seat is taken with one atomic database update that only succeeds while `bookedCount < capacity`. Two people can't take the last seat at the same time.
2. **Pay within 15 minutes:** booking creates a `pending_payment` booking that holds a seat. If it isn't paid in time, the scheduler releases the seat.
3. **Payment is verified on the server:** the frontend never marks a booking as paid. The server checks Razorpay's HMAC-SHA256 signature first.
4. **Changes need 2 hours' notice:** members can cancel (with full refund) or reschedule up to 2 hours before class.
5. **Reviews only after attending:** a review must belong to the member's own completed booking, and each booking can be reviewed once.
6. **Time zone:** class times are stored in UTC. The morning/afternoon/evening filters and trainer availability use `APP_TIMEZONE` (Asia/Kolkata).

## 4. API communication
- Base URL: `<backend>/api`. All bodies are JSON (except media upload, which is multipart).
- Authentication: `POST /auth/login` returns a JWT. The frontend stores it in `localStorage` and sends it as `Authorization: Bearer <token>`.
- Roles: `user` (member) and `trainer`. Middleware returns **401** without a valid token and **403** for the wrong role.
- Errors always look like `{ "message": "..." }` with a matching HTTP status. Server errors in production hide internal details.
- CORS only allows the origins listed in `CLIENT_URL`.

Full endpoint list: [API_DOCUMENTATION.md](API_DOCUMENTATION.md).

## 5. Database architecture (MongoDB, database `kinora`)

```
User ──1:1── TrainerProfile          (only for role = trainer)
 │
 ├──1:N── FitnessClass  (trainer creates classes)
 │            │
 └──1:N── Booking ──N:1──┘           (member books a class)
              │
              ├──1:1── Payment
              └──1:1── Review ──N:1── User (trainer being reviewed)
```

| Collection | Main fields | Indexes |
|---|---|---|
| `users` | name, email (unique), password (bcrypt, never returned), role, fitnessGoals, preferences (classTypes, preferredTime, maxDuration, level, weeklyGoal, notify flags) | `email` unique |
| `trainerprofiles` | user, headline, bio, introMessage, qualifications, expertise, specializations, photos, videos, availability `[{day, start, end}]`, ratingAvg, ratingCount | `user` unique, `specializations`, `ratingAvg` |
| `fitnessclasses` | trainer, title, type, level, startTime, duration, capacity, bookedCount, price, mode, location, status | `startTime+status`, `type`, `trainer+startTime` |
| `bookings` | user, trainer, fitnessClass, status (`pending_payment`, `confirmed`, `cancelled`, `completed`), amount, holdExpiresAt, refundStatus, rescheduleHistory | `user+status`, `trainer+status`, `fitnessClass+status` |
| `payments` | user, booking, provider (`razorpay`/`demo`), orderId, paymentId, amount, status | `orderId` |
| `reviews` | user, trainer, booking (unique), fitnessClass, rating 1–5, comment, response | `booking` unique, `trainer+createdAt` |

Schemas validate types, required fields, enums and ranges (e.g. rating 1–5, weekly goal 1–14). The indexes match the queries the app runs most: upcoming classes by time and type, a member's bookings, a trainer's bookings and reviews.

## 6. Deployment architecture

| Piece | Platform | Built from | Trigger |
|---|---|---|---|
| Frontend | Netlify (`kinora-fitness`) | `client/` with `npm ci && npm run build`, publishes `client/dist` ([netlify.toml](netlify.toml)) | Every push to `main` |
| Backend | Render free web service (`kinora-api`, Oregon) | `server/` with `npm ci`, started with `npm start`, health check `/api/health` ([render.yaml](render.yaml)) | Every push to `main` |
| Database | MongoDB Atlas free M0 cluster (Mumbai) | — | — |
| Source | GitHub `rushikesh-io/kinora` | — | — |

Secrets (database connection string, JWT secret, API keys) live only in the Render dashboard and the local `server/.env`, which is never committed. The frontend only knows the public backend URL.

**Development vs production:** with no `MONGO_URI`, the backend uses a throwaway in-memory database with demo data. `NODE_ENV=production` on Render enforces that `MONGO_URI` is set, hides internal error messages, and only allows CORS from `CLIENT_URL`.
