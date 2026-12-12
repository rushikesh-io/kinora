# Kinora: Personalized Fitness Class Booking Platform

A MERN-stack web app for booking personalized fitness classes: class scheduling, trainer profiles, booking management, recommendations, trainer feedback and Razorpay payments.

| | |
|---|---|
| **Frontend** | React 19 + Vite + Tailwind CSS v4 (`/client`) → deploy on **Netlify** |
| **Backend** | Node.js + Express 5 + MongoDB/Mongoose (`/server`) → deploy on **Render** |
| **Database** | MongoDB Atlas |
| **Payments** | Razorpay (test mode), with a built-in demo mode when no keys are set |
| **Email / SMS** | Brevo API or SMTP (Nodemailer) / Twilio (optional) |
| **Media** | Cloudinary (optional, falls back to local disk) |

## Features

**Members**
- Sign up and log in securely (bcrypt-hashed passwords, JWT)
- A 3-step welcome quiz after signup (goals, favourite class types, time, level, weekly goal), so recommendations work from day one
- Profile with fitness goals and preferences (class types, time of day, max duration, level, weekly goal, email/SMS opt-in)
- Browse classes as photo cards or a day-by-day **schedule**, and filter by type, duration, time slot (morning/afternoon/evening), date, level, format and price
- Book a class: the seat is held for 15 minutes while paying through Razorpay
- Booking confirmation screen with **Add to calendar** (.ics for Google, Apple and Outlook)
- View, reschedule (same trainer, up to 2 hours before) or cancel bookings (full refund up to 2 hours before)
- Dashboard: next class, **weekly goal ring, streak and 8-week chart**, stats, classes waiting for a review, personalized recommendations and booking history
- Rate and review trainers after a completed class

**Trainers**
- Profile: headline, bio, intro message, qualifications, expertise, specializations, photos and videos (upload or YouTube link)
- Weekly availability editor. Classes can only be scheduled inside these hours, and overlapping classes are blocked.
- Create, edit and cancel classes. Cancelling refunds and notifies every booked member.
- View bookings and attendee lists per class
- Reply to reviews; overview with earnings, students and rating

**Design**
- "Studio" design system: Fraunces + DM Sans, forest ink, one coral accent, real photography and purposeful motion. Rules in [DESIGN.md](DESIGN.md), live reference at `/design-system`.
- Accessible: 4.5:1 contrast, keyboard focus, 40px+ touch targets, reduced-motion support
- Route-level code splitting, so members never download trainer-studio code

**System**
- Emails for booking confirmation, payment receipt, cancellation, reschedule, class-time change and a 24-hour reminder (optional SMS)
- Scheduled jobs (every 5 min): release unpaid seat holds, mark finished classes completed, send reminders
- Recommendation engine: scores upcoming classes by preferred types, goal → class-type mapping, past bookings, time and duration preferences, trainer rating, trainers you rated highly, and trainers new to you. It explains each pick ("You like yoga · Good for flexibility").

## Run locally

Requires Node.js 20+.

```bash
# 1. Backend
cd server
npm install
cp .env.example .env      # optional locally
npm run dev               # http://localhost:5000
```
With no `MONGO_URI` set, the server starts an **in-memory MongoDB** and fills it with demo data automatically. The first run downloads a MongoDB binary, which takes a minute.

```bash
# 2. Frontend (new terminal)
cd client
npm install
npm run dev               # http://localhost:5173
```

### Demo accounts (seed data)
All seeded accounts use the password `password123`.

| Role | Email |
|---|---|
| Member | `member@kinora.demo` |
| Trainer | `ananya@kinora.demo` (also `rohan@`, `priya@`, `vikram@`, `meera@`, `arjun@` `kinora.demo`) |

To load the same demo data into Atlas: set `MONGO_URI` in `server/.env`, then run `npm run seed` (this **wipes** that database first).

The login page has one-click **Member** and **Trainer** buttons that sign in with these accounts.

### End-to-end check
With the API running, `npm run test:e2e` (in `server/`) exercises 32 flows: filters, trainer profiles, recommendations, book → pay → reschedule → cancel with refund, reviews, trainer replies and role checks. To test a deployed backend, set `API_URL=https://<your-api>/api` first. It books real seats, so run it against demo data only.

## Deploy

### 1. MongoDB Atlas
1. Create a free M0 cluster at https://cloud.mongodb.com.
2. Database Access → add a user. Network Access → allow `0.0.0.0/0` (Render IPs change).
3. Copy the connection string, e.g. `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/kinora`.

### 2. Backend on Render (Blueprint)
The repo includes [`render.yaml`](render.yaml), so Render configures the service for you.
1. Push this repo to GitHub.
2. Render → **New → Blueprint** → pick the repo. It creates `kinora-api` (root `server`, `npm ci`, `npm start`, health check `/api/health`) and generates `JWT_SECRET`.
3. Fill in the values it asks for:
   - `MONGO_URI`: your Atlas string (required)
   - `CLIENT_URL`: your Netlify URL. Use a placeholder first and update it after step 3; comma-separate several.
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`: test keys from https://dashboard.razorpay.com → Account & Settings → API Keys. Leave empty for demo payments.
   - Email: `BREVO_API_KEY` + `EMAIL_FROM_ADDRESS` (a verified sender in Brevo). Render's free tier blocks SMTP ports, so use Brevo's HTTP API there.
   - Optional: `CLOUDINARY_*` (needed for trainer uploads to survive restarts, since Render's disk is temporary), `TWILIO_*`
4. To load demo data, put the same `MONGO_URI` in your local `server/.env` and run `npm run seed` once on your computer. (Render's Shell tab is paid-only.)
5. Your **Backend Deployed URL** is `https://<service>.onrender.com`. Check `/api/health`.

### 3. Frontend on Netlify
The repo includes [`netlify.toml`](netlify.toml) (base `client`, build, SPA redirects, cache headers).
1. Netlify → **Add new site → Import an existing project** → pick the repo. Settings are read from `netlify.toml`.
2. Site settings → Environment variables: `VITE_API_URL=https://<service>.onrender.com` (no `/api`), then **Deploys → Trigger deploy**.
3. Go back to Render and set `CLIENT_URL` to the Netlify URL.

> Render's free tier sleeps after 15 minutes idle; the first request can take ~50 seconds. Scheduled reminders only run while the service is awake.

## Razorpay test payments
With test keys set, checkout opens Razorpay. Use test card `4111 1111 1111 1111`, any future expiry, any CVV, or UPI ID `success@razorpay`. Without keys, the app runs in **demo mode** and one click confirms the booking.

## API overview
Base path `/api`. Auth uses the header `Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET/PUT /auth/me`, `PUT /auth/me/password` |
| Classes | `GET /classes` (filters), `GET /classes/:id`, `POST /classes`, `PUT /classes/:id`, `DELETE /classes/:id` (cancel), `GET /classes/mine`, `GET /classes/:id/attendees` |
| Trainers | `GET /trainers`, `GET /trainers/:id`, `GET/PUT /trainers/me/profile`, `PUT /trainers/me/availability`, `POST/DELETE /trainers/me/media`, `GET /trainers/me/stats` |
| Bookings | `POST /bookings`, `GET /bookings/me`, `GET /bookings/trainer`, `GET /bookings/:id`, `PATCH /bookings/:id/cancel`, `PATCH /bookings/:id/reschedule`, `GET /bookings/:id/reschedule-options` |
| Payments | `GET /payments/config`, `POST /payments/order`, `POST /payments/verify` |
| Reviews | `POST /reviews`, `GET /reviews/trainer/:id`, `GET /reviews/me/received`, `GET /reviews/me/written`, `PATCH /reviews/:id/respond` |
| Member | `GET /users/me/dashboard`, `GET /recommendations`, `GET /meta` |

## Project structure
```
server/src
  config/        constants, db connection
  models/        User, TrainerProfile, FitnessClass, Booking, Review, Payment
  controllers/   route handlers
  services/      bookingService, recommendations, razorpay, notify (email/SMS), emailTemplates, media
  jobs/          scheduler (seat-hold expiry, completion, reminders)
  utils/         time zone helpers, seed data
client/src
  api/ context/ components/ utils/
  pages/         public, member and trainer/ pages
```

Times are shown in the visitor's browser time zone. The time-slot filter and availability checks use `APP_TIMEZONE` (default `Asia/Kolkata`).
