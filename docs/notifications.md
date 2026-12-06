# Notificaciones y recordatorios — Allport

Documento de la Fase 10. El contrato HTTP normativo sigue siendo
[`api-contract.md`](api-contract.md), sección 10.

## 1. Módulos

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/notifications.ts` | Consultas, visibilidad por participante, destinatarios y forma pública. |
| `functions/api/notifications/index.ts` | `GET /api/notifications` y `POST /api/notifications`. |
| `functions/api/notifications/recipients.ts` | `GET /api/notifications/recipients`. |
| `functions/api/notifications/[id].ts` | `GET`, `PUT`, `PATCH` y `DELETE /api/notifications/:id`. |
| `functions/api/notifications/[id]/read.ts` | `PATCH /api/notifications/:id/read`. |

## 2. Forma pública

```json
{
  "id": 500,
  "type": "reminder",
  "sender_id": 7,
  "recipient_id": 8,
  "title": "Revisar expediente",
  "message": "Antes de la sesión de las 16:00.",
  "remind_at": "2026-12-04T14:00:00.000Z",
  "lead_days": 1,
  "is_read": 0,
  "read_at": null,
  "created_at": "2026-12-03T11:00:00.000Z",
  "sender_name": "Laura Méndez",
  "recipient_name": "Carlos Vega"
}
```

Nunca se exponen correos, tutores ni otros metadatos internos.

## 3. Reglas aplicadas

- **Visibilidad:** toda lectura, edición y borrado exige que el usuario sea
  emisor o destinatario. Para un tercero se responde `404`, igual que si la
  notificación no existiera, de modo que no se revela su existencia.
- **Listado:** `scope` acepta `received` (por defecto), `sent` y `all`. Filtros
  `type` (1–50, exacto), `unreadOnly` (`true/false/1/0`), `daysAhead` (1–3650)
  y paginación `limit` 1–200 (def. 100) / `offset`. Orden
  `is_read ASC, remind_at ASC, id DESC`.
- **Ventana de fechas:** `daysAhead` se cuenta desde el inicio del día actual en
  `CLINIC_TIMEZONE` hasta el inicio del día `hoy + N` (extremo superior
  exclusivo), comparando contra `remind_at`.
- **Destinatarios:** cualquier usuario autenticado (incluido un asistente sin
  tutor) obtiene los miembros activos del equipo con solo `id`, `full_name` y
  `role`, ordenados terapeutas, asistentes, administradores y luego nombre.
- **Creación:** `recipient_id` debe ser un miembro activo; `title` es
  obligatorio (1–200); `message` opcional (máx. 2 000, vacío se guarda como
  `null`); `remind_at` es un instante ISO 8601 normalizado a UTC; `lead_days`
  0–365 (def. 3) y `type` 1–50 (def. `reminder`). El emisor es siempre el
  usuario autenticado.
- **Edición (`PUT` y `PATCH`):** el emisor puede cambiar `title`, `message`,
  `remind_at` y `lead_days`. El destinatario solo puede cambiar `is_read`; si
  envía cualquier campo de contenido se responde `403` (no se ignora). Un
  emisor que no sea destinatario tampoco puede cambiar `is_read`. El cuerpo
  vacío devuelve `400`.
- **Marcar leído:** `PATCH /api/notifications/:id/read` solo lo permite el
  destinatario (`403` para el emisor) y es idempotente: conserva el primer
  `read_at` si ya estaba leída.
- **Borrado:** pueden borrar emisor y destinatario. Respuesta
  `{ "message": "Notificación eliminada correctamente", "id": 500 }`.

## 4. Verificación

Se ejecutaron comprobaciones HTTP con `wrangler pages dev` sobre D1 local y los
datos sintéticos de la Fase 2:

- listado por bandeja para administrador, terapeuta, asistente con tutor y
  asistente sin tutor; sin sesión (`401`);
- separación estricta de notificaciones de terceros en lista y consulta
  individual (`404`), sin filtrar nombres ni contenido;
- filtros por `type`, `unreadOnly` (`true/false/1/0`), `daysAhead`, `scope` y
  paginación; límites fuera de rango (`400`);
- destinatarios: orden por rol y nombre, solo campos de presentación;
- creación con valores por defecto, fecha normalizada a UTC, destinatario
  inexistente o inactivo (`400`), título/mensaje/fecha inválidos (`400`);
- edición por emisor, bloqueo de contenido para el destinatario (`403`),
  marcado de leído idempotente, `403` del emisor en `/read` y cuerpo vacío
  (`400`);
- borrado por emisor y destinatario, `404` posterior y doble borrado (`404`).

Al finalizar, `npm run db:verify:local` confirmó `foreign_key_check: OK`. Las
pruebas permanentes de integración se añaden en la Fase 13.
