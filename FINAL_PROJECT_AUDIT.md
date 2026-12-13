# Final project audit

Rushikesh – Online Personalized Fitness Class Booking Platform (Kinora)

- **Audit date:** 13 December 2026
- **Audited by:** the AI coding assistant (Claude), at the project owner's request. The same assistant helped build the project, so this is not an independent audit.
- **Method:** inspect first (read-only), report, fix only what the owner approved, then test. No production data was deleted, nothing was force-pushed, and no production settings were changed without approval.

## 1. Live links

| | URL | Status |
|---|---|---|
| Frontend | https://kinora-fitness.netlify.app | ✅ Live, deploys from GitHub `main` |
| Frontend source | https://github.com/rushikesh-io/kinora/tree/main/client | ✅ Public |
| Backend | https://kinora-api-rgxv.onrender.com | ✅ Live, health check passing, deploys from GitHub `main` |
| Backend source | https://github.com/rushikesh-io/kinora/tree/main/server | ✅ Public |

## 2. Requirements checklist

✅ done and tested · 🟦 built in code, running in **demo mode** on the live site by the owner's choice · ⚠️ works, with a known limitation · ❌ missing

| Area | Requirement (in my own words) | Status | Evidence |
|---|---|---|---|
| **Class scheduling** | Members see available class times and book with a trainer | ✅ | E2E "Book a class"; Classes page (cards + schedule view) |
| | Filter by type, duration and time slot | ✅ | E2E filters; live check: morning 54 / afternoon 18 / evening 48 classes, all in the right slot |
| | Trainers set availability and manage their schedule | ✅ | Availability editor; classes outside availability or overlapping are rejected (live check 400 / 409 rules) |
| **Trainer profiles** | Qualifications, expertise, specializations | ✅ | Live check: all fields on the trainer profile |
| | Photos, videos and an intro message | ⚠️ | Works (upload or YouTube link). Uploaded files are lost on Render redeploy until Cloudinary is set up (BUG-003) |
| | Reviews and ratings on profiles | ✅ | Profile shows reviews, rating average and a 5-star breakdown |
| **Booking management** | Reserve, view, reschedule and cancel bookings | ✅ | E2E book → pay → reschedule → cancel with refund |
| | Email/SMS for confirmations, reminders and changes | 🟦 | All emails are built and triggered at the right moments (seen in Render logs). Live site: written to the server log instead of sent, by choice (BUG-001) |
| | Trainers manage bookings and see their schedule | ✅ | Trainer bookings, attendee lists, class list, cancel with refunds |
| **Recommendations** | Suggestions from preferences, past bookings and goals | ✅ | Live check: 12 classes, each with reasons |
| | Discover new classes and trainers | ✅ | Recommends trainers new to the member; "suggested trainers" list |
| **Trainer feedback** | Rate and review a trainer after a completed class | ✅ | E2E: reviews only after attending, once per booking |
| | Trainers respond to feedback | ✅ | E2E "Trainer responds to a review"; trainer review inbox |
| **Payments** | Secure payment gateway | 🟦 | Razorpay integrated with server-side signature check and refunds. Live site: **demo mode** by choice, so no money is involved (BUG-002) |
| | Smooth checkout and email payment confirmation | 🟦 | Checkout works in demo mode; the receipt email is logged (BUG-001) |
| **User features** | Secure registration and login | ✅ | bcrypt, JWT, rate limit; live security checks |
| | Manage profile, goals and preferences | ✅ | Profile page and welcome quiz; E2E saves preferences |
| | Dashboard: upcoming classes, history, recommendations | ✅ | Live check "Dashboard" (slow: BUG-010) |
| | Search and filter classes, view trainers, manage bookings | ✅ | Live check search/filters; My Bookings page |
| **Tech stack** | MERN (MongoDB, Express, React, Node) | ✅ | Atlas, Express 5, React 19, Node |
| | Tailwind CSS | ✅ | Tailwind v4 |
| | Payment gateway integration | 🟦 | See Payments |
| **Submission** | Deployed on Netlify and Render | ✅ | §1 |
| | All work pushed to GitHub | ✅ | `main` is up to date; Render and Netlify build from it |
| | No company name in the code; assignment document not shared | ✅ | Repository scan; the PDF is git-ignored and was never committed or uploaded |

**Summary:** every required feature is built and tested. By the owner's decision (13 December 2026), the live site runs **payments in demo mode** and **writes emails to the server log** instead of connecting Razorpay and Brevo accounts. Both are complete in code and can be switched on by adding keys on Render, with no code changes. Trainer uploads work but don't survive a redeploy without Cloudinary (BUG-003).

## 3. Platform audits

| Platform | Result |
|---|---|
| **GitHub** | Public repo, branch `main`. No secrets, `.env` files, PDFs or build output committed. `.env.example` files contain placeholders only. Commits made with AI help carry a `Co-Authored-By: Claude` line. No CI workflow yet (recommended). |
| **Netlify** | Linked to GitHub, builds from `client/` with `netlify.toml`, SPA redirect and security headers in place. `VITE_API_URL` points at the Render backend. Build log has no errors. The free plan always shows a "Powered by Netlify" badge; the app now leaves room for it on phones (BUG-004, fixed). |
| **Render** | Built from `render.yaml`, free plan, Oregon. Auto-deploys on commit; the latest deploy (`db388e7`) is live. `CLIENT_URL` allows the Netlify site. Logs: the deprecation warning is fixed; emails are only logged (BUG-001). Region is far from the database (BUG-010). |
| **MongoDB Atlas** | Free M0 cluster in Mumbai, database `kinora`. Indexes in place on every collection. Data check: 11/11 pass after the fixes. The app user can write to all databases (BUG-011); network access open to all IPs because Render has no fixed IP. |

## 4. Testing summary
Full details: [TESTING_REPORT.md](TESTING_REPORT.md).

| Test | Result |
|---|---|
| E2E flows (local) | 36 / 36 |
| Safe API checks (production) | 57 / 57 |
| Data checks (production) | 11 / 11 |
| Frontend build | Pass |
| Production dependency audit | 0 vulnerabilities |

## 5. Issues
Full details: [BUG_REPORT.md](BUG_REPORT.md).

| Status | Issues |
|---|---|
| Fixed and verified | BUG-004 Netlify badge covering mobile buttons, BUG-005 deprecation warning, BUG-006 no afternoon classes, BUG-007 seat counters, BUG-008 data-check status name |
| Demo mode by the owner's choice | BUG-001 emails, BUG-002 payments |
| Optional, needs an account (no code change) | BUG-003 uploads (Cloudinary) |
| Needs the owner's decision | BUG-010 server region, BUG-011 database user role |
| Accepted risk | BUG-009 dev-only test tool advisory |

## 6. Optional next steps
Emails and payments stay in demo mode by choice. If that changes, add the Brevo and Razorpay test keys on Render (see BUG-001 and BUG-002). Otherwise:
1. **Cloudinary:** create a free account; add the three `CLOUDINARY_*` variables on Render.
2. **Atlas:** change `kinora_app` to `readWrite` on `kinora` only.
3. Decide whether to move the backend to Singapore.
4. After each change, run `npm run test:live` with `API_URL` set to the backend (see [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)).

## 7. Transparency record
- The project was built and audited with an AI coding assistant (Claude, by Anthropic). The README and CHANGELOG say so, and AI-assisted commits are marked in git.
- Every code change in this audit is listed in [CHANGELOG.md](CHANGELOG.md) with its commit, and every production data change is listed there too (3 seat counters corrected, trainer availability extended, 18 classes added, 1 demo booking).
- The test results in this audit come from real runs on 13 December 2026. Where my own test script was wrong, it's recorded in [TESTING_REPORT.md](TESTING_REPORT.md) §7.
