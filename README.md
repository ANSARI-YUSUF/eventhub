# EventHub — Event Ticket Booking System

A full-stack Event Ticket Booking System built with a pure Node.js REST API, MongoDB persistence, and a React + Tailwind CSS single-page application.

- **Backend:** Node.js (`node:http`, no Express) + MongoDB (Mongoose 9), JWT authentication (`jsonwebtoken`), `scrypt` password hashing
- **Frontend:** React 19 + Vite 8 + Tailwind CSS 4 + Lucide icons
- **Tests:** Automated backend integration suite using Node's built-in test runner (`node --test`) against MongoDB (`4` tests passing)

Customers can register, log in, browse and search upcoming events, book tickets, and cancel eligible bookings. Organizers can host events, update or delete their own events, add seats, and inspect customers who booked their events. A pre-seeded Admin account has full access across all events, users, and bookings.

---

## Table of contents

1. [Highlights](#highlights)
2. [Tech stack](#tech-stack)
3. [Repository structure](#repository-structure)
4. [Getting started](#getting-started)
5. [Testing and linting](#testing-and-linting)
6. [API reference](#api-reference)
7. [Business rules](#business-rules)
8. [Design decisions](#design-decisions)
9. [Screenshots](#screenshots)
10. [My AI Usage](#my-ai-usage)
11. [Developer](#developer)
12. [License](#license)

---

## Highlights

- **Three-role access control (`customer`, `organizer`, `admin`):**
  - **Customer:** Browse and search events, book tickets, view and cancel personal bookings.
  - **Organizer:** Register and manage only the events they created (create, update, delete, add seats), plus view customers who booked each event via clickable event-name buttons in **My Bookings**.
  - **Admin:** Pre-seeded in MongoDB (`admin` / `admin`, disabled from public self-registration) with full permissions across all events, users, and bookings.
- **JWT authentication & session sync:** Protected API endpoints require a `Bearer` JWT token, and `GET /api/auth/me` verifies and syncs the active user session on page reload.
- **Atomic seat reservation & cancellation:** Conditional `findOneAndUpdate` queries guarantee seats are never oversold and double-cancellation is rejected.
- **Price snapshot on bookings:** `totalPrice` is captured at booking time so later event price updates do not alter existing bookings.
- **Editorial box-office UI:** Warm paper (`#f8f7f4`), ink charcoal (`#18181b`), and crimson (`#e11d48`) color grading with search/category/status/price filters, booking modal, and role-specific dashboards.

## Tech stack

| Layer | Choice |
| --- | --- |
| Runtime | Node.js v22 (`node:http`, `node:crypto`, `node:test`) |
| Database | MongoDB + Mongoose `^9.13.4` |
| Auth | JSON Web Tokens (`jsonwebtoken ^9.0.3`) + `crypto.scryptSync` |
| Frontend | React `^19.3.1`, Vite `^8.4.0`, Tailwind CSS `^4.3.5` (`@tailwindcss/vite`) |
| Icons & Linting | `lucide-react ^1.91.0`, `oxlint ^1.94.0` |

## Repository structure

```text
.
├── backend/
│   ├── index.js                  # MongoDB connection, seeding, HTTP server bootstrap
│   ├── package.json
│   ├── src/
│   │   ├── app.js                # Pure node:http router & JWT auth middleware
│   │   ├── auth.js               # scrypt password hashing + JWT sign/verify
│   │   ├── db.js                 # Mongoose connect/disconnect + seedDatabase()
│   │   ├── models/
│   │   │   ├── User.js           # User schema (customer, organizer, admin)
│   │   │   ├── Event.js          # Event schema (unique eventCode, organizerId/Name)
│   │   │   └── Booking.js        # Booking schema (price snapshot, status)
│   │   ├── routes/
│   │   │   ├── auth.js           # /api/auth/* handlers
│   │   │   ├── events.js         # /api/events* handlers
│   │   │   └── bookings.js       # /api/events/:id/book & /api/bookings/* handlers
│   │   └── utils/
│   │       └── http.js           # JSON body parser, response helper, ObjectId guard
│   └── test/
│       └── api.test.js           # Integration tests against MongoDB
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js            # Vite + Tailwind plugin + /api proxy to :3000
│   └── src/
│       ├── App.jsx               # SPA routing, session sync, toasts, footer
│       ├── main.jsx
│       ├── index.css             # Tailwind CSS v4 + editorial surface styles
│       ├── components/
│       │   ├── Navbar.jsx        # Role-aware top navigation
│       │   ├── AuthViews.jsx     # Login & Register (Customer / Organizer)
│       │   ├── EventsDashboard.jsx # Hero, search, category/price/status filters
│       │   ├── EventCard.jsx     # Event card + Book button state guards
│       │   ├── BookingModal.jsx  # Ticket quantity selector & confirmation
│       │   ├── MyBookingsPage.jsx # Customer bookings & Organizer attendee view
│       │   └── AdminDashboard.jsx # Organizer "My Events" & Admin event CRUD
│       ├── data/
│       │   └── seedEvents.js     # Event categories
│       ├── services/
│       │   └── api.js            # REST client with Bearer token & 401 cleanup
│       └── utils/
│           └── eventUtils.js     # Date, currency, status & cancellation helpers
├── documents/
│   └── screenshots/              # Application UI screenshots
├── AI usage/                     # AI workflow notes folder
└── README.md
```

## Getting started

### Prerequisites

- Node.js 20+ (tested on Node `v22.17.1`) and npm
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a remote `MONGODB_URI`)

### 1. Backend

```powershell
cd backend
npm install
npm run dev    # runs node --watch index.js (or: npm start)
```

Optional environment variables (defaults are built in for local development):

| Variable | Default |
| --- | --- |
| `HOST` | `127.0.0.1` |
| `PORT` | `3000` |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/eventhub` |
| `JWT_SECRET` | `eventhub-dev-jwt-secret-change-in-prod` |

On startup, `seedDatabase()` initializes indexes, seeds the built-in admin (`admin` / `admin`), sample events, and default accounts (`customer@eventhub.com` / `password123`, `organizer@eventhub.com` / `organizer123`).

The API listens on `http://127.0.0.1:3000` (`GET /` returns `{ "service": "EventHub Booking API", "database": "connected", "status": "ok" }`).

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:3000` (configured in [`frontend/vite.config.js`](frontend/vite.config.js)). You can also set `VITE_API_BASE_URL` if deploying the frontend separately.

## Testing and linting

Backend tests create an isolated temporary MongoDB database (`eventhub_test_<timestamp>`), exercise the live HTTP server, and drop the test database afterward:

```powershell
cd backend
npm test
```

Latest run output:

```text
# tests 4
# suites 1
# pass 4
# fail 0
```

| Test | What it covers |
| --- | --- |
| `registers customer & organizer, blocks admin signup, and logs in seeded admin` | Customer & organizer signup, duplicate email `409`, `403` on admin self-signup, `admin`/`admin` login, `401` invalid credentials, `GET /api/auth/me` |
| `rejects unauthenticated access to protected endpoints` | `401` guard on `/api/events` without a Bearer token |
| `enforces customer, organizer (own events), and admin (all access) permissions` | Role guards (`403` for customers and cross-organizer edits), unique `eventCode` (`409`), `?mine=true` & `?organizerName=`, search filters, admin full CRUD & `/api/admin/users` |
| `enforces booking rules, past-event lock, and single cancellation` | Past event rejection (`400`), invalid ticket counts (`0`, `-1`, `1.5`, string, over-capacity) leaving seats unchanged, price snapshot preservation, `GET /api/events/:id/bookings`, owner-only cancellation, double-cancel block, started-event cancel block |

Frontend build and lint checks:

```powershell
cd frontend
npm run build
npx oxlint src/
```

## API reference

Base URL: `/api`. Protected routes require `Authorization: Bearer <token>`.

### Auth

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register `{ name, email, password, role }` (`customer` or `organizer`) → `{ user, token }` |
| `POST` | `/api/auth/login` | Public | Log in `{ identifier / username / email, password }` → `{ user, token }` |
| `GET` | `/api/auth/me` | Authenticated | Return the currently authenticated user |

### Events

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/events` | Authenticated | Upcoming events sorted by date (`?includePast=true`, `?mine=true`, `?organizerName=`) |
| `GET` | `/api/events/search` | Authenticated | Search by `?q=&name=&venue=&category=&startDate=&endDate=&minPrice=&maxPrice=` |
| `POST` | `/api/events` | Organizer / Admin | Create a new event (`eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPrice`, `seatsAvailable`) |
| `PUT` | `/api/events/:id` | Owner Organizer / Admin | Update an event's details |
| `DELETE` | `/api/events/:id` | Owner Organizer / Admin | Delete an event and mark its confirmed bookings `cancelled` |
| `POST` | `/api/events/:id/add-seats` | Owner Organizer / Admin | Add `{ seats }` to `seatsAvailable` and `totalSeats` |
| `GET` | `/api/events/:id/bookings` | Owner Organizer / Admin | List all customer bookings for an event |

### Bookings & Admin

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | Authenticated | Book `{ tickets }` for an upcoming event |
| `GET` | `/api/bookings/me` | Authenticated | View the logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel a confirmed booking before the event starts |
| `GET` | `/api/admin/users` | Admin | List all registered users |
| `GET` | `/api/admin/bookings` | Admin | List all bookings across all events |

### Example requests

```bash
# Register a customer
curl -X POST http://127.0.0.1:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Alex","email":"alex@example.com","password":"password123","role":"customer"}'

# Book 2 tickets
curl -X POST http://127.0.0.1:3000/api/events/<eventId>/book \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"tickets":2}'
```

## Business rules

| Rule | Implementation |
| --- | --- |
| Unique event code | Normalized uppercase + MongoDB unique index; duplicates on create or update return `409` |
| Ticket count | Must be a whole number `>= 1` and `<= seatsAvailable`; invalid requests return `400` with seats unchanged |
| No past events | Booking an event whose `dateTime` has passed returns `400` and the UI disables the **Book** button |
| Booking record | Stores `userId`, `eventId`, `tickets`, `totalPrice` (`ticketPrice * tickets` at booking time), `bookedAt`, and `status` (`confirmed` / `cancelled`) |
| Cancellation | Only the booking owner can cancel before the event starts; marks `cancelled`, blocks double cancellation (`400`), and restores `seatsAvailable` |

## Design decisions

- **Zero-framework HTTP router:** Built on Node's native `node:http` module (`src/app.js` + `src/routes/*`) without Express, keeping dependencies minimal (`mongoose` + `jsonwebtoken`).
- **Atomic seat & cancellation updates:** `Event.findOneAndUpdate` checks `dateTime > now` and `seatsAvailable >= tickets` in one atomic MongoDB operation, with a compensating seat rollback if booking persistence fails.
- **Role-scoped organizer workflow:** Organizers are routed directly to **My Events** (`/organizer`), where events are fetched by `organizerId` and `organizerName`, and **My Bookings** provides clickable event-name buttons to inspect attendees per event.
- **No self-registered admins:** `POST /api/auth/register` rejects `role: "admin"` with `403`; the admin account is provisioned only via database seeding (`admin` / `admin`).

## Screenshots

| Homepage | Customer Events |
| --- | --- |
| ![Homepage](documents/screenshots/homepage.jpeg) | ![Customer Events](documents/screenshots/customer1.jpeg) |

| Customer Bookings | Organizer Dashboard |
| --- | --- |
| ![Customer Bookings](documents/screenshots/customer2.jpeg) | ![Organizer 1](documents/screenshots/organizer1.jpeg) |

| Organizer Views | Organizer Bookings |
| --- | --- |
| ![Organizer 2](documents/screenshots/organizer2.jpeg) | ![Organizer 3](documents/screenshots/organizer3.jpeg) |

| Organizer Attendees | Admin Dashboard |
| --- | --- |
| ![Organizer 4](documents/screenshots/organizer4.jpeg) | ![Admin 1](documents/screenshots/admin1.jpeg) |

| Admin Management |
| --- |
| ![Admin 2](documents/screenshots/admin2.jpeg) |

## My AI Usage

- Used an AI coding assistant during development for scaffolding the initial React + Tailwind components, modularizing the pure `node:http` route handlers, wiring Mongoose schemas, and expanding integration test cases against MongoDB.
- Manually reviewed and verified business rules (atomic seat decrements, unique `eventCode`, organizer ownership filtering by `organizerName`, admin seed restrictions, and UI styling refinements) using `node --test`, `vite build`, and `oxlint`.

## Developer

- **Yusuf Ansari** — [GitHub](https://github.com/ANSARI-YUSUF)

## License

This project is licensed under the [Apache License 2.0](LICENSE).



