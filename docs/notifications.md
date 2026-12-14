# Notificaciones y recordatorios — Allport

Contrato HTTP: [`api-contract.md`](api-contract.md), sección 10.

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
  "title": "Recordatorio de ejemplo",
  "message": "Mensaje de ejemplo.",
  "remind_at": "2026-12-04T14:00:00.000Z",
  "is_read": 0,
  "read_at": null,
  "created_at": "2026-12-03T11:00:00.000Z",
  "sender_name": "Usuario emisor",
  "recipient_name": "Usuario destinatario"
}
```

La respuesta incluye los IDs y nombres de emisor y destinatario. No expone sus correos, tutores ni otros metadatos internos.

## 3. Reglas aplicadas

- **Visibilidad:** toda lectura, edición y borrado exige que el usuario sea
  emisor o destinatario. Para un tercero se responde `404`, igual que si la
  notificación no existiera, de modo que no se revela su existencia.
- **Listado:** `scope` acepta `received` (por defecto), `sent` y `all`. Filtros
  `type` (1–50, exacto), `unreadOnly` (`true/false/1/0`) y paginación `limit`
  1–200 (def. 100) / `offset`. Orden `is_read ASC, remind_at ASC, id DESC`.
- **Presentación:** la cercanía se calcula al mostrar, sin ventanas de días.
  La campana solo muestra avisos cuya fecha aún no ha pasado y los agrupa en
  hoy, mañana, esta semana y más adelante, indicando cuánto falta para
  `remind_at`. Las vencidas se omiten.
- **Destinatarios:** cualquier usuario autenticado (incluido un asistente sin
  tutor) obtiene los miembros activos del equipo con solo `id`, `full_name` y
  `role`, ordenados terapeutas, asistentes, administradores y luego nombre.
- **Creación:** `recipient_id` debe ser un miembro activo; `title` es
  obligatorio (1–200); `message` opcional (máx. 2 000, vacío se guarda como
  `null`); `remind_at` es un instante ISO 8601 normalizado a UTC. El emisor es
  siempre el usuario autenticado.
- **Edición (`PUT` y `PATCH`):** el emisor puede cambiar `title`, `message` y
  `remind_at`. El destinatario solo puede cambiar `is_read`; si envía cualquier
  campo de contenido se responde `403` (no se ignora). Un emisor que no sea
  destinatario tampoco puede cambiar `is_read`. El cuerpo vacío devuelve `400`.
- **Marcar leído:** `PATCH /api/notifications/:id/read` solo lo permite el
  destinatario (`403` para el emisor) y es idempotente: conserva el primer
  `read_at` si ya estaba leída.
- **Borrado:** pueden borrar emisor y destinatario. Respuesta
  `{ "message": "Notificación eliminada correctamente", "id": 500 }`.

## 4. Verificación

La cobertura automatizada se mantiene en `scripts/test-api.mjs` (integración HTTP)
y `scripts/test-file-failures.mjs` (fallos parciales R2/D1). Ejecuta ambas con
`npm test`; alcance y requisitos previos: [`verification-phase-13.md`](verification-phase-13.md).