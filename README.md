# Rushikesh – Online Personalized Fitness Class Booking Platform

**Kinora** is a MERN-stack web app for booking personalized fitness classes. Members find classes that match their goals, book and pay, manage their bookings and review trainers. Trainers manage their profile, availability, classes and bookings, and reply to feedback.

## Live links

| | URL |
|---|---|
| **Frontend (Netlify)** | https://kinora-fitness.netlify.app |
| **Frontend source code** | https://github.com/rushikesh-io/kinora/tree/main/client |
| **Backend (Render)** | https://kinora-api-rgxv.onrender.com (health check: [`/api/health`](https://kinora-api-rgxv.onrender.com/api/health)) |
| **Backend source code** | https://github.com/rushikesh-io/kinora/tree/main/server |

> The backend runs on Render's free plan, which sleeps after 15 minutes without traffic. The first request after that takes about 50 seconds.

**Try it:** on the login page, click **Member** or **Trainer** to sign in with a demo account (see [Demo accounts](#demo-accounts)).

## Objectives
1. Let members discover, filter and book fitness classes with certified trainers.
2. Give trainers a studio to publish their profile, set availability and run their classes.
3. Manage the full booking life cycle: book, pay, reschedule, cancel with refunds, with email notifications.
4. Recommend classes and trainers from each member's goals, preferences and history.
5. Collect ratings and reviews after a class, and let trainers respond.

## Technologies

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 6, Tailwind CSS v4, React Router 7, Axios, lucide-react icons |
| Backend | Node.js 20+, Express 5, Mongoose 9, JWT + bcryptjs, helmet, CORS, express-rate-limit, multer, node-cron |
| Database | MongoDB Atlas |
| Payments | Razorpay (orders + HMAC signature verification). Falls back to a **demo mode** when no keys are set |
| Email / SMS | Brevo HTTP API or SMTP (Nodemailer); Twilio for SMS (optional). Without keys, messages are written to the server log |
| Media | Cloudinary (optional, falls back to the server's local disk) |
| Hosting | Netlify (frontend), Render (backend), GitHub (source) |

## Features

**Members**
- Secure sign up and login (bcrypt-hashed passwords, JWT)
- 3-step welcome quiz after signup (goals, class types, time, level, weekly goal)
- Profile with fitness goals and preferences (class types, time of day, max duration, level, weekly goal, email/SMS opt-in)
- Browse classes as photo cards or a day-by-day schedule; search and filter by type, duration, time slot (morning/afternoon/evening), date, level, format and price
- Book a class: the seat is held for 15 minutes while paying
- Confirmation screen with **Add to calendar** (Google Calendar link, .ics file, or steps to add it by hand)
- View, reschedule (another time slot of the same class, at least 2 hours before) or cancel bookings (full refund up to 2 hours before)
- Dashboard: next class, weekly goal ring and streak, stats, classes waiting for a review, recommendations and booking history
- Rate and review trainers after a completed class

**Trainers**
- Profile: headline, bio, intro message, qualifications, expertise, specializations, photos and videos (upload or YouTube link)
- Weekly availability; classes can only be scheduled inside it, and overlapping classes are blocked
- Create, edit and cancel classes (cancelling refunds and notifies every booked member)
- Bookings and attendee lists; overview with earnings, students and rating
- Reply to reviews

**System**
- Emails for booking confirmation, payment receipt, cancellation, reschedule, class changes and a 24-hour reminder (optional SMS)
- Scheduled job every 5 minutes: release unpaid seat holds, mark finished classes completed, send reminders
- Recommendation engine that scores upcoming classes and explains each pick ("You like yoga · Good for flexibility")

## Run locally

Requires Node.js 20+.

```bash
# 1. Backend
cd server
npm install
npm run dev               # http://localhost:5000
```
With **no** `MONGO_URI`, the server starts an in-memory MongoDB and fills it with demo data. Nothing is saved between restarts. The first run downloads a MongoDB binary, which takes a minute.

```bash
# 2. Frontend (new terminal)
cd client
npm install
npm run dev               # http://localhost:5173
```

> **Careful:** if `server/.env` contains your Atlas `MONGO_URI`, `npm run dev` uses that real database, and the test scripts would write test data into it. To run locally on a throwaway database while keeping the Atlas value in `.env`, start the server with an empty value, e.g. `MONGO_URI= npm run dev` (bash) or `$env:MONGO_URI=""; npm run dev` (PowerShell).

### Database configuration
The backend reads its settings from environment variables (`server/.env` locally, the Render dashboard in production). Copy [`server/.env.example`](server/.env.example) to `server/.env` and fill in what you need. **Never commit `.env`**; it is listed in `.gitignore`.

| Variable | Needed for |
|---|---|
| `MONGO_URI` | Atlas connection string (`mongodb+srv://<user>:<password>@<cluster>/kinora`). Empty = in-memory DB (local only) |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Signing login tokens |
| `CLIENT_URL` | Frontend URL(s) allowed by CORS |
| `APP_TIMEZONE` | Time-slot filters and email times (default `Asia/Kolkata`) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Real (test-mode) payments |
| `BREVO_API_KEY`, `EMAIL_FROM_ADDRESS`, `EMAIL_FROM_NAME` | Sending emails |
| `TWILIO_*`, `CLOUDINARY_*` | Optional SMS and persistent uploads |

The frontend needs one variable: `VITE_API_URL` (the backend URL, without `/api`).

To load demo data into Atlas, put its `MONGO_URI` in `server/.env` and run `npm run seed` in `server/`. **This deletes everything in that database first.**

### Demo accounts
All seeded accounts use the password `password123`.

| Role | Email |
|---|---|
| Member | `member@kinora.demo` |
| Trainer | `ananya@kinora.demo` (also `rohan@`, `priya@`, `vikram@`, `meera@`, `arjun@` `kinora.demo`) |

### Tests and checks (in `server/`)
| Command | What it does | Safe on production? |
|---|---|---|
| `npm run test:e2e` | 43 end-to-end flows: register, filters, book → pay → reschedule → cancel, reviews, roles | **No**, it creates users and bookings. Use a local or test database |
| `npm run test:payments` | 27 checks of payments, refunds, emails and simultaneous requests, with simulated Razorpay and Brevo | Runs only on its own in-memory database |
| `npm run test:live` | 58 API checks that only read data or send requests that must be rejected | Yes. Set `API_URL=https://<api>/api` to test a deployed backend |
| `npm run check:data` | Read-only database consistency checks (duplicates, seat counters, ratings, time slots) | Yes, it never writes |

Results of the latest run are in [TESTING_REPORT.md](TESTING_REPORT.md).

## Deployment
Short version: GitHub → Render (Blueprint from [`render.yaml`](render.yaml)) for the API, Netlify (from [`netlify.toml`](netlify.toml)) for the site, MongoDB Atlas for data. Every push to `main` redeploys both. Full steps: [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md).

## Project structure
```
server/
  src/config/        constants, database connection
  src/models/        User, TrainerProfile, FitnessClass, Booking, Review, Payment
  src/controllers/   request handlers (auth, classes, trainers, bookings, payments, reviews, users)
  src/services/      booking rules, recommendations, Razorpay, email/SMS, media uploads
  src/jobs/          scheduler (seat-hold expiry, completion, reminders)
  src/routes/        all /api routes
  scripts/           e2e, live-check and data-check scripts
client/src/
  api/ context/ components/ utils/
  pages/             public, member and trainer/ pages
```

## Documentation
| File | Contents |
|---|---|
| [PROJECT_ARCHITECTURE.md](PROJECT_ARCHITECTURE.md) | How the frontend, backend, database and hosting fit together |
| [API_DOCUMENTATION.md](API_DOCUMENTATION.md) | Every endpoint with request, response and errors |
| [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) | GitHub, MongoDB Atlas, Render and Netlify setup |
| [TESTING_REPORT.md](TESTING_REPORT.md) | Test cases and real results |
| [BUG_REPORT.md](BUG_REPORT.md) | Bugs found, causes, fixes and retests |
| [CODE_REVIEW.md](CODE_REVIEW.md) | Code quality, security and performance review |
| [CHANGELOG.md](CHANGELOG.md) | Every change since the first version |
| [FINAL_PROJECT_AUDIT.md](FINAL_PROJECT_AUDIT.md) | Requirement-by-requirement status and open items |
| [DESIGN.md](DESIGN.md) | UI design system |

## Known limitations
- **Payments use Razorpay Test Mode**, so no real money moves. Without Razorpay, Brevo or Cloudinary keys the app still runs: payments confirm in demo mode, emails go to the server log, and uploads go to local disk.
- **Demo accounts don't receive emails** because their addresses (`@kinora.demo`) don't exist. Register with a real address to see them.
- The free Render plan sleeps when idle, so the scheduled reminder job only runs while the service is awake.

## AI assistance
This project was built with substantial help from an AI coding assistant (Claude, by Anthropic). I gave the assignment and direction, made the decisions (design direction, name, which fixes to apply), and created and connected the GitHub, MongoDB Atlas, Render and Netlify accounts. The AI assistant wrote most of the code and documentation and ran the tests recorded in [TESTING_REPORT.md](TESTING_REPORT.md). AI-assisted commits carry a `Co-Authored-By: Claude` line, and [CHANGELOG.md](CHANGELOG.md) records what was changed and why.
