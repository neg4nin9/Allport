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
| Backend | Cloudflare Pages Functions, TypeScript |
| Database | Cloudflare D1 (SQLite) |
| File storage | Private Cloudflare R2 bucket |
| Auth | HttpOnly session cookies with hashed tokens in D1 |
| Local runtime | Wrangler Pages dev |

## Project Structure

```
Allport/
├── client/              # React frontend (Vite)
│   └── src/
│       ├── components/
│       ├── contexts/
│       ├── hooks/
│       ├── pages/
│       ├── services/
│       └── types/
├── functions/           # Cloudflare Pages Functions
│   ├── api/             # Rutas HTTP bajo /api
│   ├── db/migrations/   # Migraciones D1
│   └── lib/             # Utilidades compartidas (acceso a D1, etc.)
├── scripts/             # Seed, alta de administrador y verificación
└── docs/                # Contrato de API y documentación de base de datos
```

## Getting Started

### Prerequisites

- Node.js 20+
- npm 10+

### Installation

```bash
npm install
npm --prefix client install
```

### Database setup

```bash
npm run db:migrate:local   # aplica las migraciones D1 locales
npm run db:seed:local      # datos sintéticos + credenciales de desarrollo
npm run db:verify:local    # comprueba claves foráneas y conteos
```

El seed muestra una contraseña aleatoria por usuario solo durante esa
ejecución. Para una instalación real, crea el primer administrador con:

```bash
npm run db:create-admin
```

No hay contraseña por defecto ni credenciales en el repositorio. Consulta
[`docs/database.md`](docs/database.md) para el esquema, las reglas de borrado y
el flujo de migraciones.

### Development

```bash
npm run dev
```

El comando compila la SPA y levanta Pages localmente con los bindings D1 y R2.
La aplicación y la API quedan disponibles en el mismo origen.

### Environment variables

Las variables no sensibles se declaran por entorno en `wrangler.jsonc`. Los
secretos se configuran con `wrangler secret` y nunca se guardan en el
repositorio. Para desarrollo local se puede usar `.dev.vars`, que está ignorado
por git.

```env
# .dev.vars (ejemplo, no versionado)
CLINIC_TIMEZONE=America/Mexico_City
OWNER_ADMIN_EMAIL=admin@example.com
MAILERSEND_API_KEY=tu_clave_de_api
MAILERSEND_FROM_EMAIL=noreply@test-vz9dlemz1k74kj50.mlsender.net
MAILERSEND_FROM_NAME=Allport
```

En Cloudflare Pages, configura `OWNER_ADMIN_EMAIL` como variable de entorno
para cada entorno donde quieras proteger la cuenta principal.

## API

El contrato normativo de la API (roles, permisos, entradas, salidas, errores,
filtros, fechas, archivos y retención) está en
[`docs/api-contract.md`](docs/api-contract.md). El esquema D1, las reglas de
borrado y el flujo local están en [`docs/database.md`](docs/database.md). La
validación, los errores comunes y los envoltorios de respuesta están en
[`docs/api-common.md`](docs/api-common.md). La autenticación, las sesiones y la
gestión de usuarios están descritas en [`docs/auth.md`](docs/auth.md). La
autorización y los pacientes, en [`docs/patients.md`](docs/patients.md). Las
sesiones clínicas (estructura SOAP, fechas y permisos), en
[`docs/sessions.md`](docs/sessions.md). Los archivos clínicos con R2, en
[`docs/files.md`](docs/files.md). Las notificaciones y recordatorios, en
[`docs/notifications.md`](docs/notifications.md). Las cifras y citas del
dashboard, en [`docs/dashboard.md`](docs/dashboard.md). La matriz de cobertura
del contrato y el checklist manual de staging, en
[`docs/verification-phase-13.md`](docs/verification-phase-13.md).

All endpoints are prefixed with `/api` and protected by session-cookie
authentication (except the public health and login endpoints).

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

## Database commands

```bash
npm run db:migrate:local     # migraciones D1 locales
npm run db:seed:local        # datos sintéticos (solo local)
npm run db:verify:local      # integridad y conteos
npm run db:create-admin      # alta segura del primer administrador
```

## Tests

```bash
npm run build                # compila client/dist (requerido antes de los tests)
npm test                     # fallos R2/D1 + integración HTTP completa
npm run test:files           # solo fallos parciales R2/D1
npm run test:api             # solo endpoints (D1/R2 locales aislados)
```

La suite HTTP aplica las migraciones desde cero, carga datos sintéticos con una
contraseña efímera y recorre todos los endpoints con los seis roles del seed.
Requiere `client/dist` (`npm run build`). No toca `.wrangler/state` ni
ningún entorno remoto. El detalle está en
[`docs/verification-phase-13.md`](docs/verification-phase-13.md).

Para staging o producción, usa los comandos `db:migrate:staging` y
`db:migrate:production` con las credenciales de Cloudflare correspondientes.

## User Roles

| Role | Access |
|---|---|
| `admin` | Full access to all patients and users |
| `therapist` | Access to own patients and patients shared with them |
| `assistant` | Access to patients belonging to their assigned tutor therapist |

## License

MIT
