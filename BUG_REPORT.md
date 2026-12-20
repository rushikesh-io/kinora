# Bug report

Rushikesh – Online Personalized Fitness Class Booking Platform (Kinora)

Found during the project audit on 13 December 2026. Severity: **High** = a required feature doesn't work for real users; **Medium** = works, but with a visible problem or risk; **Low** = minor, or only affects data quality or developers; **Info** = expected behaviour of a deliberate choice, not a defect.

## Overview

| ID | Title | Severity | Status |
|---|---|---|---|
| BUG-001 | Emails are not delivered in production | High | Open: key added, but Brevo blocks the server's IP address. Owner must turn off IP blocking in Brevo |
| BUG-002 | Payments ran in demo mode in production | High | Keys added 20 December; live orders work. Waiting for one completed test payment |
| BUG-003 | Trainer uploads are lost when Render restarts | Medium | **Fixed**: Cloudinary connected 20 December, live upload verified |
| BUG-004 | Netlify badge covers the mobile "Book" button | Medium | **Fixed and verified** |
| BUG-005 | Mongoose deprecation warning on every booking | Low | **Fixed and verified** |
| BUG-006 | "Afternoon" filter never shows any class | Low | **Fixed and verified** |
| BUG-007 | 3 class seat counters one seat too low | Low | **Fixed and verified** |
| BUG-008 | Data-check script used the wrong status name | Low | **Fixed and verified** |
| BUG-009 | Vulnerable MongoDB driver inside a dev-only test tool | Low | Accepted risk (dev only) |
| BUG-010 | Slow member dashboard (≈3.8 s) | Medium | Open: owner to decide on the server region |
| BUG-011 | Database user has more permissions than needed | Low | Open: owner to decide |
| BUG-012 | Header covered the top of pop-ups | Medium | **Fixed and verified** |
| BUG-013 | Several cancels at once caused several refunds | High | **Fixed and verified** |
| BUG-014 | Two reschedules at once left a seat taken | Medium | **Fixed and verified** |
| BUG-015 | Payment confirmed twice at once sent emails twice | Low | **Fixed and verified** |
| BUG-016 | Paying and closing the tab could lose the booking | High | **Fixed and verified** |
| BUG-017 | A refunded payment could confirm a booking again | High | **Fixed and verified** |
| BUG-018 | A refused refund could be shown as refunded | Medium | **Fixed and verified** |

---

### BUG-001: Emails are logged, not sent, in production
| | |
|---|---|
| **File / component** | `server/src/services/notify.js` (email sender); Render environment variables |
| **Severity** | High |
| **Description** | Booking confirmations, payment receipts, cancellations and reminders never reach members. |
| **Steps to reproduce** | 1. Book a class on the live site. 2. Check the inbox. 3. Check the Render logs. |
| **Expected** | An email arrives. |
| **Actual** | No email. Render logs show lines like `[email not configured] to=... subject="Booking confirmed: ..."`. |
| **Root cause** | No `BREVO_API_KEY` / `EMAIL_FROM_ADDRESS` is set on Render. The code is designed to log the email instead of failing when no provider is configured. Render's free plan blocks SMTP ports, so Brevo's HTTP API is needed. |
| **Decision** | On 13 December 2026 the owner chose to leave this off. Reviewer feedback (20 December 2026) asked for working emails, so it is open again. The email code is complete (templates for confirmation, payment receipt, cancellation, reschedule, class change and 24-hour reminder) and is triggered at the right moments, as the Render logs show. |
| **To turn it on** | No code change needed: create a free Brevo account, verify a sender address, and add `BREVO_API_KEY` and `EMAIL_FROM_ADDRESS` in Render → kinora-api → Environment. |
| **Retest** | Waiting for the keys. |

### BUG-002: Payments run in demo mode in production
| | |
|---|---|
| **File / component** | `server/src/services/razorpay.js`, `paymentController.js`; Render environment variables |
| **Severity** | High |
| **Description** | Checkout confirms bookings with one click instead of opening Razorpay. |
| **Steps to reproduce** | Open https://kinora-api-rgxv.onrender.com/api/payments/config |
| **Expected** | `"mode": "razorpay"` with a test key id. |
| **Actual** | `{"mode":"demo","keyId":null,"currency":"INR"}` |
| **Root cause** | `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are not set on Render. The app intentionally falls back to demo mode so it stays usable. |
| **Decision** | On 13 December 2026 the owner chose to leave this off. Reviewer feedback (20 December 2026) asked for Razorpay test mode end to end, so it is open again. The Razorpay integration is complete in code: order creation, checkout, server-side HMAC-SHA256 signature check, refunds on cancellation. |
| **To turn it on** | No code change needed: create Razorpay **test-mode** keys and add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` on Render. |
| **Retest** | Waiting for the keys. |

### BUG-003: Trainer uploads are lost when Render restarts
| | |
|---|---|
| **File / component** | `server/src/services/media.js` |
| **Severity** | Medium |
| **Description** | Photos and videos a trainer uploads disappear after a redeploy or restart. |
| **Steps to reproduce** | 1. As a trainer, upload a photo. 2. Push a commit (Render redeploys). 3. Open the profile. |
| **Expected** | The photo is still there. |
| **Actual** | The image link is broken (the file was on the old server's disk). |
| **Root cause** | Without Cloudinary keys, uploads are saved to `server/uploads`. Render's free plan has a temporary disk that is wiped on every deploy. |
| **Fix** | No code change needed. Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` on Render. YouTube links and seeded photos are not affected. |
| **Retest** | Not yet possible. |

### BUG-004: Netlify badge covers the mobile "Book" button
| | |
|---|---|
| **File / component** | Netlify site setting (not in the code); `client/src/pages/ClassDetail.jsx` sticky booking bar |
| **Severity** | Medium |
| **Description** | On phones, the floating "Powered by Netlify" badge sat on top of the sticky "Log in to book" / "Book for ₹…" button. It also covered the "Show N classes" button in the phone filter sheet and the buttons at the bottom of pop-up sheets (e.g. Reschedule). |
| **Steps to reproduce** | Open any class on https://kinora-fitness.netlify.app at 375 px width and scroll. |
| **Expected** | The Book button is fully visible and tappable. |
| **Actual** | The badge covers part of it. |
| **Root cause** | Netlify's free plan always adds the badge (a fixed frame in the bottom-right corner, about 61 px tall, on top of all page content). The "Powered by Netlify badge" setting was switched off, but it has no effect on the free plan: Netlify's own badge script says the badge is part of the free plan and can't be hidden. My first automated overlap check missed it (the badge is a separate frame); it was found on a screenshot. |
| **Fix** | Move our buttons out of the badge's way instead of hiding the badge (hiding it would go against the free plan). A `--badge-clearance` spacing value (4.5rem) in `client/src/index.css` is used as bottom padding for the mobile booking bar (`ClassDetail.jsx`), the filter sheet footer (`Classes.jsx`) and the bottom-sheet dialog (`components/ui.jsx`). The badge now sits over empty space under the buttons. Desktop layouts are unchanged. |
| **Implementation** | Commit `fb4fc3b` |
| **Retest** | Live site at 375 × 812, with the real badge: the "Log in to book" button ends at 740 px and the visible badge starts at 751 px, no overlap ✅. Filter sheet "Show 120 classes" button ends at 740 px ✅. Locally, the Reschedule pop-up's buttons end at 740 px ✅. |

### BUG-005: Mongoose deprecation warning on every booking
| | |
|---|---|
| **File / component** | `server/src/services/bookingService.js` → `reserveSeat()` |
| **Severity** | Low |
| **Description** | Each booking printed a deprecation warning in the Render logs. |
| **Steps to reproduce** | Book a class, then look at the server log. |
| **Expected** | No warnings. |
| **Actual** | Mongoose warned that the `new: true` option is deprecated. |
| **Root cause** | After upgrading to Mongoose 9 (to remove security advisories), the old `{ new: true }` option still works but is deprecated. |
| **Fix** | Replaced it with `{ returnDocument: 'after' }`, which does the same thing: return the class as it is after the seat is taken. |
| **Implementation** | Commit `45113a5` |
| **Retest** | Ran all 36 E2E flows (including booking) on a fresh server: **0** "deprecated" lines in the server log. ✅ |

### BUG-006: "Afternoon" filter never shows any class
| | |
|---|---|
| **File / component** | `server/src/utils/seedData.js` (demo data); production database |
| **Severity** | Low |
| **Description** | Choosing "Afternoon" on the classes page always showed "no classes", which looks like a broken filter. |
| **Steps to reproduce** | Open `/classes?timeSlot=afternoon` (API) or pick Afternoon on the site. |
| **Expected** | Classes between 12:00 and 17:00. |
| **Actual** | `total: 0` |
| **Root cause** | The filter itself worked. The demo trainers were only available 06:00–10:00 and 17:00–21:00, so no class ever started in the afternoon. |
| **Fix** | (1) Seed data: added a 12:00–15:00 availability window and 12:00 / 13:00 start times. (2) Production, without deleting anything: each demo trainer's existing availability was kept and a 12:00–15:00 window (Mon–Sat) added, then 18 afternoon classes were created through the normal trainer API, so all the usual rules (availability, no overlaps) were applied. (3) New E2E and live checks fail if a time slot is empty. |
| **Implementation** | Commit `de1126b` (seed and test); production data change on 13 Dec 2026 |
| **Retest** | Local E2E: afternoon has 31 classes ✅. Production `test:live`: afternoon has 18 classes, all inside 12:00–17:00 ✅. `check:data`: passes ✅. |

### BUG-007: 3 class seat counters one seat too low
| | |
|---|---|
| **File / component** | `server/src/utils/seedData.js`; production database |
| **Severity** | Low |
| **Description** | Three past classes showed one seat fewer taken than they really had. |
| **Steps to reproduce** | Run `npm run check:data` (before the fix). |
| **Expected** | Each class's `bookedCount` equals its bookings that hold a seat. |
| **Actual** | "Sunrise Vinyasa Flow" 3 vs 4, "Mat Pilates Basics" 3 vs 4, and another "Mat Pilates Basics" 2 vs 3. |
| **Root cause** | The seed script created the demo member's 3 completed bookings without increasing the class's seat counter. |
| **Fix** | (1) Seed: increase `bookedCount` for each demo booking, and only pick classes with a free seat. (2) Production: a one-off script set the counter to the real number of bookings for **only those 3 classes**, and only if the counter still had the old value (so it couldn't overwrite a change made in between). Nothing else was changed. |
| **Implementation** | Commit `de1126b` (seed); production data change on 13 Dec 2026 |
| **Retest** | `check:data` on production: "Classes whose seat counter does not match bookings: 0" ✅ |

### BUG-008: Data-check script used the wrong status name
| | |
|---|---|
| **File / component** | `server/scripts/check-data.mjs` |
| **Severity** | Low (found in my own new script before anyone relied on it) |
| **Description** | The script counted bookings with status `pending`, but the app calls a held seat `pending_payment`. |
| **Expected / Actual** | A member in the middle of paying should count as a taken seat; the script would have reported a false mismatch. |
| **Root cause** | I wrote the status name from memory instead of checking the `Booking` model. |
| **Fix** | Use `pending_payment`. At the time BUG-007 was fixed, production had no `pending_payment` bookings, so that fix was not affected. |
| **Implementation** | Commit `ac68b86` |
| **Retest** | `check:data` on production passes ✅ |

### BUG-009: Vulnerable MongoDB driver inside a dev-only test tool
| | |
|---|---|
| **File / component** | `server/package.json` → devDependency `mongodb-memory-server-core` 10.4.3 |
| **Severity** | Low for this project (reported as Critical by npm) |
| **Description** | `npm audit` reports 2 critical advisories (GHSA-qmhq-mh7j-xr7c, GHSA-c5cf-gf4q-92vj) in the copy of the `mongodb` driver used by the in-memory test database. |
| **Steps to reproduce** | `cd server && npm audit` |
| **Expected** | 0 vulnerabilities. |
| **Actual** | 2 critical; `npm audit --omit=dev` shows **0**. |
| **Root cause** | The test tool bundles an older driver. The fixed version (12.x) failed to start on this Windows machine ("Instance failed to start within 10000ms"), so version 10 was kept. |
| **Why the risk is low** | It is a dev dependency: it isn't used in production (Render runs with `NODE_ENV=production`, and the app only loads it when `MONGO_URI` is empty). The advisories concern connecting to remote/SRV and OIDC-authenticated servers, while this tool only connects to a local throwaway database. |
| **Fix** | Accepted for now. Revisit when `mongodb-memory-server-core` 12 works on this machine. |

### BUG-010: Slow member dashboard (≈3.8 s)
| | |
|---|---|
| **File / component** | Hosting setup (`render.yaml` region); `server/src/controllers/userController.js` → `dashboard` |
| **Severity** | Medium |
| **Description** | The member dashboard takes about 3.8 s to load on production; most other requests take under 1 s. |
| **Root cause** | The Render service runs in **Oregon (USA)** while the Atlas database is in **Mumbai (India)**. Every database query crosses the Pacific (≈250 ms), and the dashboard runs several queries one after another. |
| **Fix options** | (a) Create a new Render service in **Singapore** (closest to Mumbai; Render can't move an existing service), or (b) move the database closer to Oregon. Both change production and need the owner's approval. Code-side, some dashboard queries could run in parallel. |
| **Retest** | Not done; waiting for a decision. |

### BUG-011: Database user has more permissions than needed
| | |
|---|---|
| **File / component** | MongoDB Atlas → Database Access → user `kinora_app` |
| **Severity** | Low |
| **Description** | The app's database user has `readWriteAnyDatabase`, which can write to **every** database in the cluster. |
| **Root cause** | It's the default option when creating a user in Atlas. |
| **Fix** | In Atlas, change the user's role to `readWrite` on the `kinora` database only. No code change and no downtime, but it is a production security setting, so the owner should make the change. |
| **Retest** | After the change: `npm run check:data` and `npm run test:live` should still pass. |

### BUG-012: Header covered the top of pop-ups
| | |
|---|---|
| **File / component** | `client/src/components/ui.jsx` → `Modal` |
| **Severity** | Medium |
| **Description** | In tall pop-ups, such as the trainer's "New class" form, the site header covered the top edge. On phones a pop-up opened from a booking card could also be cut off. |
| **Root cause** | Pop-ups were rendered inside the page content. That area is animated, which traps anything "fixed" inside it. |
| **Fix** | `Modal` is rendered on `<body>` with React's `createPortal`, so it covers the whole screen from any page. |
| **Retest** | "New class" at 1024 × 768 and "Add to calendar" at 375 × 812: both fully visible, no sideways scrolling ✅ |

### BUG-013 to BUG-018: payments and simultaneous requests
| | |
|---|---|
| **File / component** | `server/src/services/bookingService.js`, `controllers/bookingController.js`, `controllers/paymentController.js`, `jobs/scheduler.js` |
| **Root cause** | The code read a booking, checked its status, then saved the change. Two requests at the same moment could both pass the check. The app also only learned about a payment from the member's browser. |
| **Fix** | Each status change is now a single database step that only succeeds once ("change to cancelled **if** still active"). The request that loses gets a clear 409 message. A job asks Razorpay about unfinished payments every 5 minutes. A payment can be used only once. A refund is marked done only when Razorpay accepts it. |
| **Retest** | `npm run test:payments`: 27 / 27, run several times in a row because these bugs depend on timing ✅ |
| **Limit** | The free Render plan sleeps when nobody uses the site, so a lost payment is picked up when it wakes, within 24 hours of the payment. |

## Security notes (by design, not bugs)
- **Atlas network access is open to `0.0.0.0/0`.** Render's free plan has no fixed outgoing IP address, so the database can't be limited to one IP. It is still protected by the username and a strong password. Paid Render plans offer static IPs.
- **The login token is stored in `localStorage`.** That's simple and common, but a cross-site scripting (XSS) bug could read it. React escapes output by default, and no `dangerouslySetInnerHTML` with user content is used. An `httpOnly` cookie would be stronger.
- **Cold starts:** the free Render plan sleeps after 15 minutes, so the first request can take about 50 s.
