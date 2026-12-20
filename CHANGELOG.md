# Changelog

Rushikesh – Online Personalized Fitness Class Booking Platform (Kinora)

All notable changes to this project. Dates are in India time.

**About AI assistance:** this project was built with an AI coding assistant (Claude, by Anthropic). Every entry below was written or changed with its help, at my direction. Commits made with that help end with a `Co-Authored-By: Claude` line, so `git log` shows exactly which ones.

## [1.2.1] – 21 December 2026: payment and double-click safety

Found while testing version 1.2.0 with simulated Razorpay and Brevo services.

### Fixed
- **BUG-013** Cancelling the same booking several times at once asked for several refunds and sent several emails. Now only the first request counts.
- **BUG-014** Rescheduling twice at once could leave a seat taken that nobody booked.
- **BUG-015** Confirming the same payment twice at once sent the emails twice.
- **BUG-016** A member who paid and closed the tab too early could lose the booking. The server now asks Razorpay about unfinished payments every 5 minutes and confirms the booking, or refunds the money if the class is full.
- **BUG-017** After a refund, sending the old payment confirmation again could bring the booking back for free.
- **BUG-018** A refund that Razorpay refused could be shown as refunded in some cases.
- Clicking Book several times at once makes one booking. Paying for one booking in two tabs refunds the second payment. Passwords must be text.

### Added
- `npm run test:payments` (`server/scripts/payments.mjs`): 27 checks of payments, refunds, emails and simultaneous requests. It uses its own in-memory database and simulated services, so no money or email is involved.

### Configuration
- Razorpay (Test Mode), Brevo and Cloudinary keys were added on Render by the owner on 20 December 2026.

## [1.2.0] – 20 December 2026: reviewer feedback

Changes made after the first review of the project.

### Added
- **Inline form validation** on login, sign-up, profile, change password, trainer profile, class creation and reviews. Messages appear under the field, are read out by screen readers, and focus moves to the first problem. API errors about one field (email already used, wrong password, time outside availability) also show under that field. (`client/src/utils/validate.js`, `client/src/hooks/useValidation.js`)
- **Profile photo upload** for members and trainers: JPG, PNG or WebP up to 5 MB, stored on Cloudinary when its keys are set. Pasting a link still works. (`POST /users/me/avatar`, `client/src/components/AvatarPicker.jsx`)
- **Add to calendar** now offers a Google Calendar link, the .ics file, and the details with steps to add the class by hand. (`client/src/components/AddToCalendar.jsx`)
- **Repeat weekly** (up to 12 more weeks) and **Add another time** for trainers, so a class has several time slots. A clash in any week rejects the whole series.
- 7 more E2E checks (43 now, was 36).

### Changed
- **Reschedule keeps the same class.** Members pick another time slot of the class they booked. Before, the list showed any class by the same trainer. The API enforces the same rule.
- Demo seed data uses a weekly timetable for 4 weeks, so every class has more than one time slot.
- Emails are no longer sent to demo addresses that cannot exist (`@kinora.demo`), because they would only bounce. Email header uses the current brand color.

### Production data changes (approved; nothing was changed or deleted)
- Added 432 weekly sessions of the existing demo classes, up to 20 February 2027, through the normal trainer API. Before, the live schedule ended on 26 December and 27 of 40 classes had only one time slot. Two "Tabata Burn" sessions were not repeated because they overlap another class by the same trainer.

### Fixed
- **BUG-012** Pop-ups opened inside the page content, so the header covered their top edge. They now open on top of the whole page.

## [1.1.0] – 13 December 2026: project audit

A full audit (code, GitHub, Netlify, Render, MongoDB, testing, security), done read-only first. Fixes were applied only after I approved them. Details: [FINAL_PROJECT_AUDIT.md](FINAL_PROJECT_AUDIT.md), [BUG_REPORT.md](BUG_REPORT.md), [TESTING_REPORT.md](TESTING_REPORT.md).

### Fixed
- **BUG-005** Removed the Mongoose deprecation warning that appeared on every booking: `{ new: true }` → `{ returnDocument: 'after' }` in `server/src/services/bookingService.js`. Same behaviour. (`45113a5`)
- **BUG-006** The "Afternoon" time filter always showed nothing because no demo trainer worked in the afternoon. Seed data now has a 12:00–15:00 availability window and afternoon start times. (`de1126b`)
- **BUG-007** The seed script didn't add the demo member's 3 completed bookings to those classes' seat counters. It does now, and only picks classes with a free seat. (`de1126b`)
- **BUG-008** The new `check:data` script used the status name `pending` instead of `pending_payment`. (`ac68b86`)
- Deploy config comments: replaced an example backend address that belongs to someone else's service with a placeholder (`netlify.toml`, `render.yaml`).

- **BUG-004** On phones, the "Powered by Netlify" badge (always shown on Netlify's free plan) covered the Book button, the filter sheet button and pop-up buttons. They now keep a 4.5rem gap at the bottom, so the badge sits under them. (`fb4fc3b`)

### Added
- `npm run test:live` (`server/scripts/live-check.mjs`): 57 API checks that only read data or send requests that must be rejected, so it is safe to run on production. (`db388e7`)
- `npm run check:data` (`server/scripts/check-data.mjs`): read-only database checks (duplicate emails, broken references, seat counters, overbooking, ratings, classes per time slot). (`db388e7`)
- E2E regression check: the afternoon filter must return classes (36 checks now, was 35). (`de1126b`)
- Documentation: README rewrite with live links, PROJECT_ARCHITECTURE, API_DOCUMENTATION, DEPLOYMENT_GUIDE, TESTING_REPORT, BUG_REPORT, CODE_REVIEW, CHANGELOG, FINAL_PROJECT_AUDIT.
- README: AI-assistance disclosure.

### Production data changes (approved; nothing was deleted)
- Seat counters corrected on 3 past classes ("Sunrise Vinyasa Flow" 3 → 4, "Mat Pilates Basics" 3 → 4, "Mat Pilates Basics" 2 → 3). Each update only applied if the counter still had the old value.
- The 6 demo trainers' availability: existing windows kept, a 12:00–15:00 window added for Monday–Saturday.
- 18 afternoon classes created through the normal trainer API (14–26 December 2026), so availability and overlap rules were applied.
- During testing, one demo-payment booking ("Boxing Conditioning", ₹199) was made as the demo member. No real money was involved.

### Decisions
- **Emails and payments stay in demo mode** on the live site (owner decision, 13 December 2026). Brevo and Razorpay are not connected; both work in code and can be switched on by adding keys on Render (BUG-001, BUG-002).

### Not changed (waiting for the owner)
- Cloudinary for lasting uploads (BUG-003).
- Server region (BUG-010), database user role (BUG-011).

## [1.0.0] – 12 December 2026: first public version

First commit `588ea68`, deployed to Render and Netlify.

### Features
- **Members:** sign up / login (bcrypt + JWT), 3-step welcome quiz, goals and preferences, classes as cards or a day-by-day schedule with filters (type, duration, time slot, date, level, format, price), trainer profiles, booking with a 15-minute seat hold, Razorpay or demo payment, add to calendar (.ics), reschedule and cancel with refund (2-hour cut-off), dashboard with weekly goal ring, streak and 8-week chart, recommendations with reasons, reviews after a completed class.
- **Trainers:** profile with qualifications, expertise, specializations, photos and videos; weekly availability; create, edit and cancel classes (cancelling refunds everyone); bookings and attendee lists; stats; replies to reviews.
- **System:** emails (Brevo/SMTP) and optional SMS (Twilio), scheduler every 5 minutes (hold expiry, completion, reminders), in-memory database for local development, seed script, E2E test script (35 checks).

### Design
- "Studio" design system (Fraunces + DM Sans, forest ink, one coral accent, real photography), documented in [DESIGN.md](DESIGN.md) with a live page at `/design-system`. Accessibility basics: 4.5:1 contrast, visible focus, 40 px+ touch targets, reduced-motion support.

### Security
- Upgraded `mongoose` to 9, `nodemailer` to 10 and `node-cron` to 4 to clear known advisories (production packages: 0 vulnerabilities).
- helmet, CORS allowlist, rate limit on auth routes, 1 MB JSON limit, field allowlists on updates, regex-escaped search, ownership checks on bookings, classes and reviews.

### Deployment
- `render.yaml` Blueprint (backend) and `netlify.toml` (frontend). Netlify linked to GitHub for automatic deploys.

### Naming
- The project was first called "FitBook". It was renamed **Kinora** before publishing because that name was too close to existing apps.
