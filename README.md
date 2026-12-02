# [Allport](https://github.com/neg4nin9/Allport)

A clinical management web application for therapists and their teams. Allport helps mental health professionals manage patients, sessions, appointments, files, and team coordination — all in one place.

## Features

- **Patient management** — create, view, update, transfer, and share patients between therapists
- **Sessions & appointments** — SOAP session notes and appointment calendar per patient
- **Quick notes & file uploads** — attach notes and documents directly to patient profiles
- **Team management** — role-based access for `admin`, `therapist`, and `assistant` users, with tutor assignment for assistants
- **Reminders & notifications** — send and receive reminders with configurable lead days and a bell indicator in the topbar
- **Role-based access control** — strict authorization so each user only sees the patients they are allowed to access

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router v7 |
| Backend | Node.js, Express, TypeScript, Zod |
| Database | SQLite via `better-sqlite3` |
| Auth | JWT (HTTP-only cookies) + bcryptjs |
| File uploads | Multer |

## Project Structure

```
Allport/
├── client/          # React frontend (Vite)
│   └── src/
│       ├── components/
│       ├── contexts/
│       ├── hooks/
│       ├── pages/
│       ├── services/
│       └── types/
└── server/          # Express backend
    └── src/
        ├── controllers/
        ├── db/
        ├── middlewares/
        ├── routes/
        ├── schemas/
        ├── services/
        └── tests/
```

## Getting Started

### Prerequisites

- Node.js 20+
- npm 10+

### Installation

```bash
# Install all dependencies (root, client, server)
npm install
```

### Database setup

```bash
cd server
npm run db:setup   # runs migrations + seed
```

### Development

Run the backend and frontend in separate terminals:

```bash
# Terminal 1 — backend (port 3001)
npm run dev:server

# Terminal 2 — frontend (port 5173)
npm run dev:client
```

The app will be available at `http://localhost:5173`.

### Environment variables

Copy `server/.env.example` to `server/.env` and fill in the values:

```env
PORT=3001
FRONTEND_URL=http://localhost:5173
JWT_SECRET=your_secret_here
```

## API

All endpoints are prefixed with `/api` and protected by JWT authentication (except `/api/auth`).

| Resource | Base path |
|---|---|
| Auth | `/api/auth` |
| Patients | `/api/patients` |
| Sessions | `/api/sessions` |
| Appointments | `/api/appointments` |
| Quick notes | `/api/quick-notes` |
| Files | `/api/files` |
| Users | `/api/users` |
| Notifications | `/api/notifications` |
| Dashboard | `/api/dashboard` |

## Running Tests

```bash
cd server
npm test          # runs the full test suite
```

Individual suites:

```bash
npm run test:auth
npm run test:patients
npm run test:authz
npm run test:sharing
npm run test:notifications
```

## User Roles

| Role | Access |
|---|---|
| `admin` | Full access to all patients and users |
| `therapist` | Access to own patients and patients shared with them |
| `assistant` | Access to patients belonging to their assigned tutor therapist |

## License

MIT
