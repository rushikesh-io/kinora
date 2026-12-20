# Testing report

Rushikesh – Online Personalized Fitness Class Booking Platform (Kinora)

- **Date:** 13 December 2026
- **Code tested:** `main` branch from commit `db388e7` onwards (the production backend was running `db388e7` during the live tests)
- **Tested by:** the AI coding assistant (Claude), as part of the project audit. Every number below comes from a real run; nothing is estimated.

## 00. Payment and double-click tests (21 December 2026)

| Test | Where | Result |
|---|---|---|
| Payment, refund, email and simultaneous requests (`npm run test:payments`) | Local, in-memory database, simulated Razorpay and Brevo | **27 / 27 passed** (repeated 4 times) |
| End-to-end flows | Local | **43 / 43 passed** |
| API checks | Local | **58 / 58 passed** |
| Pages on the live site: public, member and trainer | 375 px and 1013 px | All open, no sideways scrolling, no broken images |
| Razorpay order and payment window, with the real test keys | Live | Works; a fake payment is rejected |
| Photo upload to Cloudinary | Live | Works |
| Real email | Live | **Failed**: Brevo blocks the server's IP address (BUG-001) |
| A completed Razorpay test payment | Live | Not done yet |

The first run of these tests failed 7 of 39 checks, which is how BUG-013, BUG-014 and BUG-015 were found.

## 0. Retest after reviewer feedback (20 December 2026)

Version 1.2.0: inline validation, photo upload, same-class reschedule, calendar options, weekly classes.

| Test | Where | Result |
|---|---|---|
| End-to-end flows (`npm run test:e2e`) | Local server, in-memory database | **43 / 43 passed** |
| API checks (`npm run test:live`) | Local server | 57 / 58: the one failure is the check that the live frontend address is allowed, which the local settings don't include |
| API checks (`npm run test:live`) | **Production** backend on Render | **58 / 58 passed** |
| Data consistency (`npm run check:data`) | **Production** database on Atlas | **11 / 11 passed** (488 upcoming classes) |
| Frontend production build | Local | Passed |
| Browser checks | Local, 1024 px and 375 px | Passed, after fixing BUG-012 |

New end-to-end checks:

| Area | Test case | Expected | Result |
|---|---|---|---|
| Profile | Photo upload is saved and the image opens | 201, image loads | Pass |
| | A file that is not an image is rejected | 400 | Pass |
| | A photo over 5 MB is rejected | 400 | Pass |
| Booking | Reschedule offers only other time slots of the same class | Same trainer, title and type | Pass |
| | Rescheduling to a different class is rejected | 400 | Pass |
| Trainer | Weekly repeat publishes the class in each week | 3 sessions, 7 days apart | Pass |
| | A clash in any week rejects the whole series | 409, nothing created | Pass |
| | Too many repeat weeks rejected | 400 | Pass |

Checked in the browser: empty and wrong values on sign-up, login, class and trainer profile forms show a message under each field; email already used, wrong password and time outside availability show under the right field; photo upload with wrong type, too large and valid files; reschedule moved a booking from 24 to 31 December; the Google Calendar link carries the right title, time and place.

Not tested: a real Razorpay payment, a real email and a Cloudinary upload, because their keys are not on the server yet.

The sections below are the original report from 13 December.

## 1. Summary

| Test | Where | Result |
|---|---|---|
| End-to-end flows (`npm run test:e2e`) | Local server, in-memory database | **36 / 36 passed** |
| API checks (`npm run test:live`) | Local server | **57 / 57 passed** |
| API checks (`npm run test:live`) | **Production** backend on Render | **57 / 57 passed** |
| Data consistency (`npm run check:data`) | **Production** database on Atlas | **11 / 11 passed** (2 failed before the fixes, see §5) |
| Frontend production build (`vite build`) | Local | Passed, no warnings |
| Lint (ESLint 9, React hooks rules) | Server + client source | Clean (one message about an unused disable comment, no errors) |
| Dependency audit, production packages (`npm audit --omit=dev`) | Server, client | **0 vulnerabilities** |
| Dependency audit, including dev tools | Server | 2 critical in a **dev-only** package (see BUG-009) |
| Browser checks of the live site | Netlify site, phone and tablet sizes | Passed after fixing BUG-004 (Netlify badge covered the mobile Book button) |

## 2. How the tests were run

| Tool | Why it was used | Added to the project? |
|---|---|---|
| `server/scripts/e2e.mjs` | Already in the project. Calls the real API with Node's built-in `fetch` and checks every main flow end to end | Already there; one new check added |
| `server/scripts/live-check.mjs` | Checks that are safe on production: only reads data, or sends requests that must be rejected | **New** (no new packages, uses built-in `fetch`) |
| `server/scripts/check-data.mjs` | Read-only database checks (duplicates, broken links, seat counters, ratings, time slots) | **New** (uses the existing `mongoose` and `dotenv`) |
| `mongodb-memory-server-core` | Already a dev dependency: gives a throwaway database so tests never touch real data | Already there |
| ESLint 9 | Code-quality scan, run from a temporary folder outside the project | **Not added**, to avoid new dependencies |
| Built-in browser (Claude desktop app) | Visual checks of the live site at 375 px (phone) and 768 px (tablet) | Not a project dependency |

No new npm packages were added for testing.

## 3. End-to-end tests (local, 36 / 36)

Run against a local server started with an empty `MONGO_URI`, so it used a throwaway in-memory database with demo data.

| Area | Test case | Expected | Result |
|---|---|---|---|
| Authentication | Register a new member | 201 with token | Pass |
| | Wrong password rejected | 401 | Pass |
| | Member login returns JWT | Token returned | Pass |
| | Protected route blocks anonymous user | 401 | Pass |
| Profile | Save goals and preferences | Saved and returned | Pass |
| Dashboard | Dashboard loads | 200 with stats | Pass |
| | Weekly goal, streak and 8-week history present | Fields present | Pass |
| | Weekly goal can be changed | Saved | Pass |
| | Out-of-range weekly goal (40) rejected | 400 | Pass |
| Classes | List upcoming classes | Classes returned | Pass |
| | Filter by type | Only that type | Pass |
| | Filter by duration | Only within range | Pass |
| | Filter by time slot (evening) | Only evening classes | Pass |
| | **Filter by time slot (afternoon) has classes** (new, BUG-006) | At least one class | Pass (31) |
| Trainers | List trainers with ratings | Ratings present | Pass |
| | Profile has qualifications, photo gallery, intro message, bio | Fields present | Pass |
| | Profile supports videos | Videos present | Pass |
| | Profile shows reviews | Reviews present | Pass |
| Recommendations | Personalized list with reasons | Each pick has reasons | Pass |
| Booking | Book a class | Seat held (`pending_payment`) | Pass |
| | Create payment order | Order returned | Pass |
| | Verify payment → booking confirmed | `confirmed` | Pass |
| | View my bookings | Booking listed | Pass |
| | Reschedule options | Same-trainer classes | Pass |
| | Reschedule booking | Moved to new class | Pass |
| | Cancel booking → refund | `cancelled`, `refunded` | Pass |
| | Booking twice resumes the same seat hold | Same booking returned | Pass |
| | Already-confirmed class cannot be booked again | 409 | Pass |
| Reviews | Reviewing an already-reviewed class is blocked | 400 or 409 | Pass |
| | Cannot review a class not attended yet | 400 | Pass |
| Trainer | Trainer login | Token returned | Pass |
| | Trainer cannot book as member | 403 | Pass |
| | Trainer sees bookings for their classes | Bookings listed | Pass |
| | Trainer stats | Numbers returned | Pass |
| | Trainer responds to a review | Response saved | Pass |
| Payments | Payment config | Mode returned | Pass |

## 4. Production API checks (57 / 57)

Command: `API_URL=https://kinora-api-rgxv.onrender.com/api npm run test:live`. This creates nothing except failed attempts that the API correctly rejects.

| Area | What was checked | Result |
|---|---|---|
| Health | `/health` and `/meta` respond | Pass (first call 601 ms) |
| Filters | Type (yoga, strength, cardio), duration ≤ 30, and morning / afternoon / evening each **have classes and only show classes in that slot** | Pass (54 / 18 / 48 classes) |
| Search | Text search; regex characters like `(.*` do not crash; `type[$ne]=x` operator injection is ignored | Pass |
| Errors | Invalid id → 400, unknown id → 404, unknown route → 404 JSON, malformed JSON → 400 (not 500), odd paging values do not crash | Pass |
| Trainers | List; profile has qualifications, expertise, specializations, intro, photos; public reviews | Pass |
| Validation | Empty register, invalid email, short password → 400; duplicate email → 409; empty login → 400; booking without class → 400; review without data → 400; class and availability with bad data → 400 | Pass |
| Authentication | Wrong password → 401; **unknown email gets the same message** (accounts can't be discovered); login with `{"$gt": ""}` → 401; no token / garbage token → 401; `/auth/me` never returns the password | Pass |
| Roles and ownership | Member → trainer route 403; trainer booking a class 403; **another member cannot read or cancel someone else's booking** | Pass |
| Member pages | Dashboard, recommendations (12 classes with reasons, 4 trainers), bookings, reschedule options, written reviews | Pass |
| Trainer pages | Profile, stats, classes, bookings, received reviews | Pass |
| Security headers | CORS allows only the Netlify site; helmet headers present; 2 MB body → 413 | Pass |

**Performance notes (production):** most requests took 0.1–1 s. The member dashboard took **3.8 s**, because the server (Oregon, USA) and the database (Mumbai, India) are on different continents and the dashboard makes several database queries. See BUG-010.

## 5. Production data checks

Command: `npm run check:data` (read-only), against the `kinora` database on Atlas.

| Check | Before fixes | After fixes |
|---|---|---|
| Duplicate user emails | 0 ✅ | 0 ✅ |
| Users missing name, email or role | 0 ✅ | 0 ✅ |
| Bookings pointing to a missing user / class | 0 / 0 ✅ | 0 / 0 ✅ |
| Classes whose seat counter does not match their bookings | **3** ❌ | 0 ✅ |
| Overbooked classes | 0 ✅ | 0 ✅ |
| Ratings outside 1–5 | 0 ✅ | 0 ✅ |
| Trainer average rating out of sync with reviews | 0 ✅ | 0 ✅ |
| Upcoming morning classes | 54 ✅ | 54 ✅ |
| Upcoming afternoon classes | **0** ❌ | 18 ✅ |
| Upcoming evening classes | 48 ✅ | 48 ✅ |

Collections at the time of the final run: 12 users, 153 classes, 90 bookings, 87 reviews, 2 payments, 6 trainer profiles.

## 6. Browser checks of the live site

Done in the desktop app's built-in browser at https://kinora-fitness.netlify.app, before the fixes in this report.

| Check | Result |
|---|---|
| Images | 32 images loaded, none broken |
| Unknown URL | Shows the app's own "page not found" screen |
| Console errors while browsing | 0 |
| Horizontal scrolling at 375 px (phone) | None on 10 pages (home, classes, class detail, trainers, trainer detail, login, register, dashboard, bookings, profile) |
| Horizontal scrolling at 768 px (tablet) | None on 6 pages |
| Mobile class detail page | **Failed at first:** the "Powered by Netlify" badge covered the sticky "Book" button (BUG-004). **Retest after fix `fb4fc3b`:** button ends at 740 px, badge starts at 751 px, no overlap ✅; filter sheet button also clear ✅ |

## 7. Mistakes in my own test scripts (corrected)

To be transparent: the first version of the live API audit reported **56 / 58**. The 2 failures were mistakes in the test script, not in the app:
1. It called `/trainers/:id` with the trainer's *user* id; the endpoint expects the trainer *profile* id. The API's 404 was correct.
2. It read the recommendations from a field name that does not exist (`recommendations` instead of `classes` / `trainers`).

A third check ("unknown role is rejected") was removed: it re-used an existing email, so the duplicate-email rule answered first and the check proved nothing. Unknown roles are safely turned into `user` by design (see `authController.js`). The corrected script is `server/scripts/live-check.mjs` (57 checks).

## 8. Manual test data created on production

During the audit, one real booking was made on production to test the full booking flow: the demo member booked "Boxing Conditioning" (₹199) using **demo payment** (no money involved). It was left in place.

## 9. Not tested
- **Real emails and a completed Razorpay payment on the live site:** see section 00 for the current state.
- **SMS (Twilio):** not configured.
- **Load testing:** not done; the free hosting plans aren't suited to it.
- **Screen readers:** not tested with a real screen reader.
