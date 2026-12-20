# API documentation

Rushikesh – Online Personalized Fitness Class Booking Platform (Kinora)

- **Base URL (production):** `https://kinora-api-rgxv.onrender.com/api`
- **Base URL (local):** `http://localhost:5000/api`
- **Format:** JSON request and response bodies (`Content-Type: application/json`), except the media upload, which is `multipart/form-data`.
- **Authentication:** send the token from login/register as `Authorization: Bearer <token>`.
- **Roles:** `user` (member) and `trainer`.

## Access levels used below
| Label | Meaning |
|---|---|
| Public | No token needed |
| Logged in | Any valid token |
| Member | Token of a `user` account |
| Trainer | Token of a `trainer` account |

## Errors
Every error has the same shape:
```json
{ "message": "Invalid email or password" }
```

| Status | When |
|---|---|
| 400 | Missing or invalid input, malformed JSON, invalid id format, business rule broken (e.g. "The class has already started") |
| 401 | No token, invalid or expired token, wrong email/password |
| 403 | Logged in but not allowed (wrong role, or not your booking/class/review) |
| 404 | Resource or route not found |
| 409 | Conflict: duplicate email, already booked, class full, overlapping class, already reviewed |
| 410 | Seat hold expired before payment |
| 413 | Request body over 1 MB, or upload over 50 MB |
| 429 | Too many login/register attempts (100 per 15 minutes per IP) |
| 500 | Unexpected server error (details hidden in production) |

---

## 1. Health and options

### GET /health
Public. Checks that the API is running.
```json
{ "ok": true, "time": "2026-12-13T07:20:00.000Z" }
```

### GET /meta
Public. Option lists for forms and filters.
```json
{
  "classTypes": ["yoga", "strength", "cardio", "hiit", "pilates", "zumba", "boxing", "cycling"],
  "goals": ["weight_loss", "muscle_gain", "flexibility", "endurance", "stress_relief", "general_fitness"],
  "levels": ["beginner", "intermediate", "advanced", "all"],
  "timeSlots": ["morning", "afternoon", "evening"]
}
```

---

## 2. Authentication

### POST /auth/register
Public. Creates an account and logs it in. `role` may be `"trainer"`; any other value becomes `"user"`. A trainer also gets an empty trainer profile.

Body:
```json
{ "name": "Asha Rao", "email": "asha@example.com", "password": "secret123", "role": "user" }
```
Response `201`:
```json
{ "token": "eyJhbGciOi...", "user": { "_id": "6761...", "name": "Asha Rao", "email": "asha@example.com", "role": "user", "preferences": { "preferredTime": "any", "weeklyGoal": 3, "notifyEmail": true, "notifySms": false } } }
```
Trainers also get `"trainerProfileId"`.

Errors: `400` name, email and password are required / Please enter a valid email / Password must be at least 6 characters; `409` An account with this email already exists; `429` too many attempts.

### POST /auth/login
Public. Body: `{ "email": "member@kinora.demo", "password": "password123" }`. Response `200`: same shape as register.

Errors: `400` Email and password are required; `401` Invalid email or password (same message whether the email exists or not, so accounts can't be discovered).

### GET /auth/me
Logged in. Returns `{ token, user }` for the current account (`trainerProfileId` for trainers). The password is never returned.

### POST /users/me/avatar
Logged in (member or trainer). Multipart form with one `file`: JPG, PNG or WebP, up to 5 MB. Saves it as the account's profile photo right away. On Cloudinary it is cropped to 400 × 400 around the face.
Response `201`: `{ "url": "https://...", "user": { ... } }`.
Errors: `400` Choose a photo to upload / Use a JPG, PNG or WebP photo / File too large; `401`; `502` We could not save that photo.

### PUT /auth/me
Logged in. Updates the profile and preferences. Only these fields are accepted; anything else (e.g. `role`, `email`) is ignored.
```json
{
  "name": "Asha Rao", "phone": "+919800000000", "avatar": "https://...", "fitnessGoals": ["flexibility", "stress_relief"],
  "preferences": { "classTypes": ["yoga", "pilates"], "preferredTime": "morning", "maxDuration": 60, "level": "beginner", "weeklyGoal": 3, "notifyEmail": true, "notifySms": false }
}
```
Response `200`: `{ "user": { ... } }`. Errors: `400` validation (e.g. unknown goal, weeklyGoal outside 1–14).

### PUT /auth/me/password
Logged in. Body: `{ "currentPassword": "password123", "newPassword": "newsecret1" }`. Response `200`: `{ "message": "Password updated" }`.
Errors: `400` New password must be at least 6 characters / Current password is incorrect.

---

## 3. Classes

### GET /classes
Public. Upcoming scheduled classes, with filters. All query parameters are optional.

| Param | Example | Meaning |
|---|---|---|
| `type` | `yoga,pilates` | One or more class types |
| `level` | `beginner` | Level |
| `minDuration`, `maxDuration` | `30`, `60` | Duration range in minutes |
| `timeSlot` | `morning` | `morning` (5–12), `afternoon` (12–17), `evening` (17–23), India time |
| `date` | `2026-12-15` | Classes on that day |
| `trainer` | user id | One trainer's classes |
| `q` | `flow` | Text search in the class title |
| `maxPrice` | `0` | Highest price in INR (`0` = free classes) |
| `mode` | `online` | `online` or `in_person` |
| `sort` | `time` | `time` (default), `price` or `popular` |
| `page`, `limit` | `1`, `12` | Paging; `limit` max 50 |

Response `200`:
```json
{
  "classes": [{
    "_id": "6761...", "title": "Lunchtime Yoga Reset", "type": "yoga", "level": "all",
    "startTime": "2026-12-14T07:00:00.000Z", "endTime": "2026-12-14T07:45:00.000Z", "duration": 45,
    "capacity": 12, "bookedCount": 0, "seatsLeft": 12, "price": 199, "mode": "online", "status": "scheduled",
    "trainer": { "_id": "...", "name": "Ananya Sharma", "avatar": "https://..." },
    "trainerProfile": { "_id": "...", "headline": "...", "ratingAvg": 4.8, "ratingCount": 21 }
  }],
  "total": 18, "page": 1, "pages": 2
}
```

### GET /classes/:id
Public. One class. If a member token is sent, `myBooking` contains their active booking for it (otherwise `null`).
Response `200`: `{ "class": { ... }, "myBooking": null }`. Errors: `400` invalid id; `404` Class not found.

### POST /classes
Trainer. Creates a class. Required: `title`, `type`, `startTime`, `duration`, `capacity`, `price`.
```json
{ "title": "Lunchtime Yoga Reset", "description": "...", "type": "yoga", "level": "all", "startTime": "2026-12-14T12:30:00+05:30",
  "duration": 45, "capacity": 12, "price": 199, "mode": "online", "location": "Live video link shared after booking" }
```
Optional: `repeatWeeks` (0–12, default 0) also publishes the class at the same time in each of the following weeks. If any week clashes, nothing is created.
Response `201`: `{ "class": { ... }, "classes": [ ... ] }` (`classes` has every session created; `class` is the first).
Errors: `400` Repeat must be between 0 and 12 weeks / `<field>` is required / Invalid start time / Start time must be in the future / This time is outside your availability / Create your trainer profile first / schema limits (duration 10–240, capacity 1–200, price ≥ 0); `409` This overlaps with your class "..." on `<date>`.

### PUT /classes/:id
Trainer (owner). Same fields as create, all optional. Response `200`: `{ "class": { ... } }`. Booked members are emailed if the time changes.
Errors: `400` Only upcoming scheduled classes can be edited / Capacity cannot be lower than the N seats already booked / Price cannot change after people have booked / outside availability; `403` This is not your class; `404`; `409` overlap.

### DELETE /classes/:id
Trainer (owner). Cancels the class (it is not deleted). Every active booking is cancelled and refunded, and the members are notified.
Response `200`: `{ "class": { ..., "status": "cancelled" }, "cancelledBookings": 3 }`.
Errors: `400` Class is already cancelled or completed; `403`; `404`.

### GET /classes/mine?scope=upcoming|past
Trainer. The trainer's own classes. Response `200`: `{ "classes": [ ... ] }`.

### GET /classes/:id/attendees
Trainer (owner). Response `200`: `{ "class": { ... }, "bookings": [ { "user": { "name", "email", "phone" }, "status": "confirmed", ... } ] }`. Errors: `403`, `404`.

---

## 4. Trainers

### GET /trainers
Public. Query (optional): `q` (searches name, headline, expertise and city), `specialization` (`yoga,boxing`), `minRating` (`4`), `sort` (`rating` default, `experience`, `reviews`).
Response `200`: `{ "trainers": [ { "_id": "<profile id>", "user": { "_id", "name", "avatar" }, "headline", "bio", "introMessage", "qualifications", "expertise", "specializations", "experienceYears", "city", "photos", "ratingAvg", "ratingCount" } ] }`.

### GET /trainers/:id
Public. `:id` is the **trainer profile id** (the `_id` from `GET /trainers`).
Response `200`:
```json
{ "trainer": { "_id": "...", "user": { "name": "Ananya Sharma", ... }, "headline": "...", "bio": "...", "introMessage": "...",
               "qualifications": ["RYT-500 Yoga Alliance"], "expertise": ["..."], "specializations": ["yoga", "pilates"],
               "photos": ["https://..."], "videos": ["https://youtube.com/..."], "availability": [{ "day": 1, "start": "06:00", "end": "10:00" }],
               "ratingAvg": 4.8, "ratingCount": 21 },
  "classes": [ ...upcoming classes... ], "reviews": [ ...latest reviews... ], "ratingBreakdown": { "5": 17, "4": 3, "3": 1, "2": 0, "1": 0 } }
```
Errors: `400` invalid id; `404` Trainer not found.

### GET /trainers/me/profile
Trainer. Response `200`: `{ "trainer": { ...own profile... } }`.

### PUT /trainers/me/profile
Trainer. Accepted fields: `headline`, `bio`, `introMessage`, `qualifications[]`, `expertise[]`, `specializations[]`, `experienceYears`, `city`, `photos[]`, `videos[]`. Response `200`: `{ "trainer": { ... } }`. Errors: `400` validation (unknown specialization, length limits).

### PUT /trainers/me/availability
Trainer. Replaces the weekly availability. `day`: 0 = Sunday … 6 = Saturday; times `HH:MM` in India time.
```json
{ "availability": [ { "day": 1, "start": "06:00", "end": "10:00" }, { "day": 1, "start": "12:00", "end": "15:00" } ] }
```
Response `200`: `{ "availability": [ ... ] }`.
Errors: `400` Each slot needs a day between 0 (Sun) and 6 (Sat) / Times must be HH:MM / Each slot must end after it starts / Availability slots on the same day overlap.

### POST /trainers/me/media
Trainer. `multipart/form-data` with `file` (image or video, max 50 MB) and `kind` (`photo` or `video`). Stored on Cloudinary if configured, otherwise on the server's disk.
Response `201`: `{ "url": "https://...", "kind": "photo", "trainer": { ... } }`. Errors: `400` No file uploaded / Only images and videos are allowed; `413` too large.

### DELETE /trainers/me/media
Trainer. Body: `{ "url": "https://..." }`. Removes the photo or video from the profile. Response `200`: `{ "trainer": { ... } }`.

### GET /trainers/me/stats
Trainer. Overview numbers.
```json
{ "upcomingClasses": 6, "totalBookings": 48, "revenue": 9450, "uniqueStudents": 7, "ratingAvg": 4.8, "ratingCount": 21, "pendingReplies": 2 }
```

---

## 5. Bookings

Booking status values: `pending_payment` (seat held for 15 minutes), `confirmed` (paid), `cancelled`, `completed` (class finished).

### POST /bookings
Member. Body: `{ "classId": "6761..." }`. Holds a seat. A free class is confirmed straight away; a paid class stays `pending_payment` until payment is verified.
Response `201`: `{ "booking": { "_id": "...", "status": "pending_payment", "amount": 199, "holdExpiresAt": "...", ... } }`.
If the member already has an unpaid hold for this class, the same booking is returned with `200` and `"resumed": true`.
Errors: `400` classId is required / class not bookable (started, cancelled); `403` Trainer accounts cannot book classes; `404` class not found; `409` You have already booked this class / class is full.

### GET /bookings/me?scope=upcoming|past|all
Member. Response `200`: `{ "bookings": [ { ..., "fitnessClass": { ... }, "trainer": { "name" } } ] }`.

### GET /bookings/trainer?scope=upcoming|past|all
Trainer. Bookings for the trainer's classes. Response `200`: `{ "bookings": [ ... ] }`.

### GET /bookings/:id
Logged in (the member who booked, or the class's trainer). Response `200`: `{ "booking": { ... } }`. Errors: `403` This is not your booking; `404` Booking not found.

### PATCH /bookings/:id/cancel
Member (owner). Cancels the booking and frees the seat. Full refund if cancelled at least 2 hours before class (`refundStatus: "refunded"`), otherwise `"not_eligible"`.
Response `200`: `{ "booking": { ..., "status": "cancelled", "refundStatus": "refunded" } }`.
Errors: `400` This booking is not active / The class has already started; `403` Only the member can cancel this booking; `404`.

### GET /bookings/:id/reschedule-options
Logged in (owner). Other future time slots of the **same class** (same trainer, title and type) with a free seat, at no higher price, that the member hasn't already booked. Response `200`: `{ "classes": [ ... ] }`.

### PATCH /bookings/:id/reschedule
Member (owner). Body: `{ "newClassId": "6762..." }`. Moves a confirmed booking to another time slot of the same class (same trainer, title and type), at least 2 hours before the original slot. The new slot may not cost more than was paid.
Response `200`: `{ "booking": { ..., "rescheduleHistory": [ { "from", "to", "at" } ] } }`.
Errors: `400` Only confirmed bookings can be rescheduled / ...at least 2 hours before class / Choose a different time slot / You can only move to another time slot of the same class / That time slot costs more than you paid; `403`; `404` That time slot was not found; `409` You already have a booking for that time slot / That time slot is full or no longer available.

---

## 6. Payments

### GET /payments/config
Public. Tells the frontend which payment mode is active.
```json
{ "mode": "demo", "keyId": null, "currency": "INR" }
```
`mode` is `"razorpay"` (with the public key id) when Razorpay keys are configured on the server.

### POST /payments/order
Member (owner). Body: `{ "bookingId": "..." }`. Creates a Razorpay order (or a demo order).
Response `201`:
```json
{ "provider": "demo", "orderId": "demo_order_...", "amount": 199, "amountPaise": 19900, "currency": "INR", "keyId": null,
  "paymentRecordId": "...", "classTitle": "Boxing Conditioning", "prefill": { "name": "Demo Member", "email": "member@kinora.demo", "contact": "" } }
```
Errors: `400` This booking is already paid; `403` This is not your booking; `404` Booking not found; `410` This booking expired / Your seat hold expired. Please book again.

### POST /payments/verify
Member (owner). Confirms the booking after payment.
- Razorpay: `{ "bookingId", "razorpay_order_id", "razorpay_payment_id", "razorpay_signature" }`. The server checks the HMAC-SHA256 signature with the secret key.
- Demo mode: `{ "bookingId", "orderId" }`.

Response `200`: `{ "booking": { ..., "status": "confirmed" }, "payment": { ..., "status": "paid" } }`. Calling it again for a paid booking returns the same result.
Errors: `400` Payment verification failed; `404` Payment order not found; `409` the class filled up while paying (payment refunded).

---

## 7. Reviews

### POST /reviews
Member. Body: `{ "bookingId": "...", "rating": 5, "comment": "Great class" }`. Only for the member's own **completed** booking, once per booking. Updates the trainer's average rating.
Response `201`: `{ "review": { ... } }`.
Errors: `400` Rating must be between 1 and 5 / You can review a trainer after the class is completed; `403` This is not your booking; `404` Booking not found; `409` You already reviewed this class.

### GET /reviews/trainer/:trainerUserId
Public. `:trainerUserId` is the trainer's **user id**. Response `200`: `{ "reviews": [ { "rating", "comment", "user": { "name" }, "response": { "text", "respondedAt" }, "createdAt" } ] }`.

### GET /reviews/me/received
Trainer. Reviews the trainer has received. Response `200`: `{ "reviews": [ ... ] }`.

### GET /reviews/me/written
Member. Reviews the member has written. Response `200`: `{ "reviews": [ ... ] }`.

### PATCH /reviews/:id/respond
Trainer (the reviewed trainer). Body: `{ "text": "Thank you!" }`. Response `200`: `{ "review": { ..., "response": { "text", "respondedAt" } } }`.
Errors: `400` Response text is required; `403` You can only respond to your own reviews; `404` Review not found.

---

## 8. Member dashboard and recommendations

### GET /users/me/dashboard
Member. Everything the dashboard shows, in one call.
```json
{
  "stats": { "upcoming": 2, "completed": 3, "minutesTrained": 165, "favouriteType": "yoga" },
  "progress": { "goal": 3, "thisWeek": 1, "streak": 2, "last8": [0, 0, 0, 0, 0, 0, 2, 1] },
  "upcoming": [ ...next 5 bookings... ],
  "toReview": [ ...completed bookings without a review... ],
  "history": [ ...past bookings... ],
  "recommendations": [ ... ]
}
```
`progress.last8` is the number of classes attended in each of the last 8 weeks (oldest first).

### GET /recommendations?limit=12
Member. Personalized picks with the reasons behind each one.
```json
{
  "classes": [ { "class": { ... }, "score": 7.5, "reasons": ["You like yoga", "Good for flexibility", "Fits your morning schedule"] } ],
  "trainers": [ { ...trainer profile... } ]
}
```

---

## Endpoint summary (40)

| # | Method | Path | Access |
|---|---|---|---|
| 1 | GET | /health | Public |
| 2 | GET | /meta | Public |
| 3 | POST | /auth/register | Public |
| 4 | POST | /auth/login | Public |
| 5 | GET | /auth/me | Logged in |
| 6 | PUT | /auth/me | Logged in |
| 7 | PUT | /auth/me/password | Logged in |
| 8 | GET | /users/me/dashboard | Member |
| 9 | GET | /recommendations | Member |
| 10 | GET | /trainers | Public |
| 11 | GET | /trainers/me/profile | Trainer |
| 12 | PUT | /trainers/me/profile | Trainer |
| 13 | PUT | /trainers/me/availability | Trainer |
| 14 | POST | /trainers/me/media | Trainer |
| 15 | DELETE | /trainers/me/media | Trainer |
| 16 | GET | /trainers/me/stats | Trainer |
| 17 | GET | /trainers/:id | Public |
| 18 | GET | /classes | Public |
| 19 | GET | /classes/mine | Trainer |
| 20 | POST | /classes | Trainer |
| 21 | GET | /classes/:id | Public |
| 22 | PUT | /classes/:id | Trainer (owner) |
| 23 | DELETE | /classes/:id | Trainer (owner) |
| 24 | GET | /classes/:id/attendees | Trainer (owner) |
| 25 | POST | /bookings | Member |
| 26 | GET | /bookings/me | Member |
| 27 | GET | /bookings/trainer | Trainer |
| 28 | GET | /bookings/:id | Owner or class trainer |
| 29 | PATCH | /bookings/:id/cancel | Member (owner) |
| 30 | PATCH | /bookings/:id/reschedule | Member (owner) |
| 31 | GET | /bookings/:id/reschedule-options | Owner |
| 32 | GET | /payments/config | Public |
| 33 | POST | /payments/order | Member (owner) |
| 34 | POST | /payments/verify | Member (owner) |
| 35 | POST | /reviews | Member |
| 36 | GET | /reviews/me/received | Trainer |
| 37 | GET | /reviews/me/written | Member |
| 38 | GET | /reviews/trainer/:trainerUserId | Public |
| 39 | PATCH | /reviews/:id/respond | Trainer (reviewed) |
| 40 | POST | /users/me/avatar | Logged in |
