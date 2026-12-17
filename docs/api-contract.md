# Contrato de API — Allport

Referencia del comportamiento implementado de la API. Las políticas operativas que no están aplicadas por el código se identifican como pendientes o por confirmar. Backend: Cloudflare Pages Functions, D1 y R2 privado.

---

## 1. Convenciones generales

### 1.1 Transporte y formato

| Aspecto | Regla |
|---|---|
| Base URL | `/api` en el mismo origen que la SPA |
| Formato | JSON UTF-8 (`application/json`) salvo descargas binarias y subidas `multipart/form-data` |
| Nombres de campos | `snake_case` |
| IDs | Enteros positivos (`INTEGER` de D1) |
| Content-Type requerido | `application/json` en cuerpos JSON; `multipart/form-data` solo en subidas |
| Tamaño máximo de cuerpo JSON | 1 MiB (1 048 576 bytes) |
| CORS | No se habilita por defecto. Solo mismo origen. Si se separa el cliente, se define una allowlist explícita por entorno |
| Compresión | La gestiona Cloudflare; no cambia el contrato |
| Codificación de error | UTF-8, mensajes en español |

### 1.2 Fechas y zonas horarias

- **Instantes** (`created_at`, `updated_at`, `start_datetime`, `end_datetime`,
  `remind_at`, `read_at`): ISO 8601 en UTC con sufijo `Z`, por ejemplo
  `2026-12-03T15:30:00.000Z`. Se almacenan normalizados en UTC.
- **Fechas sin hora** (`session_date` cuando se envía `YYYY-MM-DD`, `dob`): se
  interpretan en la zona horaria de la clínica y se devuelven como
  `YYYY-MM-DD`.
- **Zona horaria de la clínica:** variable `CLINIC_TIMEZONE`, por defecto
  `America/Mexico_City`. Se usa para:
  - límites de “hoy” en el dashboard;
  - interpretación de `startDate`/`endDate` cuando llegan como `YYYY-MM-DD`;
  - interpretación de `session_date` sin hora.
- Cambiar `CLINIC_TIMEZONE` no reescribe datos: solo cambia la interpretación
  de fechas sin hora y los límites de día.
- Las fechas de entrada deben ser válidas según `Date.parse`; si incluyen
  offset se respeta y se normaliza a UTC. No se aceptan fechas ambiguas sin
  año.
- `dob` se valida como fecha `YYYY-MM-DD` no futura.

### 1.3 Respuestas de éxito

- **Recurso individual:** se devuelve el objeto del recurso en la raíz, salvo
  donde se indique un envoltorio (`{ user }`, `{ message, ... }`).
- **Listados:** envoltorio uniforme:

```json
{
  "data": [],
  "total": 0,
  "limit": 50,
  "offset": 0
}
```

- **Borrados:** `200 OK` con `{ "message": "...", "id": 123 }`. No se usa
  `204` para poder confirmar el recurso eliminado.
- **Creaciones:** `201 Created` con el recurso creado.
- **Actualizaciones:** `200 OK` con el recurso actualizado.

### 1.4 Respuestas de error

Envoltorio único:

```json
{
  "error": "Forbidden",
  "message": "No tienes permiso para acceder a este paciente.",
  "details": [
    { "path": "email", "message": "El formato del correo no es válido." }
  ],
  "request_id": "req_01J8Z3K4M5N6P7Q8R9S0T1"
}
```

- `error`: etiqueta estable en inglés (`Bad Request`, `Unauthorized`,
  `Forbidden`, `Not Found`, `Conflict`, `Payload Too Large`,
  `Unsupported Media Type`, `Too Many Requests`, `Internal Server Error`,
  `Service Unavailable`).
- `message`: mensaje legible en español, sin datos clínicos.
- `details`: opcional; solo para errores de validación.
- `request_id`: siempre presente; mismo valor que el encabezado
  `X-Request-Id`.
- En producción nunca se incluyen trazas, SQL, nombres de tablas, secretos ni
  cuerpos clínicos.

### 1.5 Códigos HTTP

| Código | Uso |
|---|---|
| 200 | Consulta, actualización o borrado correcto |
| 201 | Recurso creado (usuarios, pacientes, sesiones, citas, notas, archivos, notificaciones) |
| 400 | JSON malformado, validación fallida, regla de negocio inválida |
| 401 | Sin sesión válida o credenciales incorrectas |
| 403 | Sesión válida sin permiso (rol, tutor ausente, paciente fuera de alcance, operación reservada) |
| 404 | Recurso inexistente o no visible para el solicitante (notificaciones de terceros) |
| 409 | Conflicto: email duplicado, recurso ya compartido, cita solapada, usuario con pacientes, último administrador |
| 413 | Cuerpo o archivo por encima del límite |
| 415 | `Content-Type` o MIME/extension no permitidos |
| 429 | Límite de peticiones o de intentos de acceso excedido |
| 500 | Error interno no esperado |
| 503 | Dependencia no disponible (D1/R2) o mantenimiento |

### 1.6 Paginación, orden y búsqueda

- `limit` por defecto y máximo se indican por endpoint. Valores fuera de rango
  devuelven `400`.
- `offset` es un entero `>= 0`, por defecto `0`.
- `total` es el número de filas que cumplen el filtro **después** del control
  de acceso, no el total global.
- El orden por defecto debe ser determinista e incluir `id` como desempate.
- `search` se limita a 100 caracteres; se recorta y se busca con `LIKE`
  insensible a mayúsculas, escapando `%` y `_`.
- Los filtros desconocidos se ignoran salvo que se documente lo contrario;
  los filtros con formato inválido devuelven `400`.

### 1.7 Identificador de petición y cabeceras de seguridad

Todas las respuestas incluyen:

```
X-Request-Id: req_...
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Cache-Control: no-store            (respuestas con datos clínicos)
```

En producción, además:

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'self'; ...
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

Las descargas de archivos añaden las cabeceras del apartado 9.6.

### 1.8 Sesión y cookies

- Cookie de sesión: `allport_session`.
- Atributos: `HttpOnly`, `Path=/`, `SameSite=Strict` en producción y
  `SameSite=Lax` en desarrollo, `Secure` en producción, `Max-Age=86400`.
- El token **nunca** se devuelve en el cuerpo JSON ni se expone a JavaScript.
- El identificador de sesión se almacena hasheado en D1 con fecha de expiración
  y se revoca en el logout.
- Cada petición protegida valida la cookie, la expiración y que el usuario
  siga existiendo y activo.
- Un cambio de contraseña revoca las demás sesiones del usuario; la sesión que
  realiza el cambio puede conservarse.

---

## 2. Roles y reglas de autorización

### 2.1 Roles

| Rol | Descripción |
|---|---|
| `admin` | Administra equipo y tiene acceso general a los datos de la clínica |
| `therapist` | Responsable de sus pacientes y de los compartidos con él |
| `assistant` | Accede a los pacientes de su terapeuta tutor y a los compartidos con el tutor |

### 2.2 Reglas transversales

1. **Denegar por defecto:** toda ruta bajo `/api` requiere sesión válida salvo
   `GET /api/health` y `POST /api/auth/login`.
2. **Un asistente sin tutor no accede a datos clínicos.** Recibe `403` en
   pacientes, sesiones, citas, notas, archivos y dashboard. Puede usar
   autenticación, su propio perfil y notificaciones.
3. **Alcance de paciente:**
   - `admin`: todos.
   - `therapist`: `patients.therapist_id = user.id` **o** fila en
     `patient_shares` para `user.id`.
   - `assistant` con tutor: `patients.therapist_id = tutor_id` **o** fila en
     `patient_shares` para `tutor_id`.
4. **Rutas anidadas** (`/patients/:patientId/...`) comprueban el permiso del
   paciente; no basta con que el ID exista. Si no hay acceso: `403`. Si el
   paciente no existe: `404`.
5. **Propiedad del paciente:** solo el terapeuta responsable actual o un
   `admin` pueden compartir, revocar o transferir.
6. **Operaciones administrativas:** crear, listar, editar y eliminar usuarios
   requiere `admin`. El cambio de contraseña es la excepción: propio usuario o
   `admin`.
7. **Notificaciones:** solo visibles para emisor y destinatario.
8. **Datos sensibles:** nunca se devuelven `password_hash`, tokens, secretos ni
   metadatos internos de autenticación.
9. **Asistentes como destino:** un `assistant` no puede ser terapeuta
   responsable ni receptor de un acceso compartido.
10. **Auditoría:** compartir, revocar y transferir escriben en
    `patient_transfers` dentro de la misma transacción que el cambio.

### 2.3 Matriz de permisos por recurso

| Operación | admin | therapist | assistant con tutor | assistant sin tutor |
|---|---|---|---|---|
| Ver pacientes | Todos | Propios + compartidos | Pacientes del tutor + compartidos con el tutor | 403 |
| Crear paciente | Sí, puede asignar `therapist_id` | Sí, se asigna a sí mismo | Sí, se asigna al tutor | 403 |
| Editar paciente | Sí | Con acceso | Con acceso | 403 |
| Archivar paciente | Sí | Solo si es responsable actual | No | 403 |
| Restaurar paciente | Sí | Solo si es responsable actual | No | 403 |
| Eliminar definitivamente | Sí | No (403) | No (403) | 403 |
| Ver/crear sesiones | Sí | Con acceso | Con acceso | 403 |
| Editar/eliminar sesión | Sí | Autor, responsable o admin | Autor, responsable o admin | 403 |
| Ver/crear citas | Sí | Con acceso | Con acceso | 403 |
| Editar/eliminar cita | Sí | Responsable de la cita, dueño del paciente o admin | Responsable de la cita, dueño del paciente o admin | 403 |
| Notas rápidas | Sí | Con acceso | Con acceso | 403 |
| Archivos | Sí | Con acceso | Con acceso | 403 |
| Compartir/revocar/transferir | Sí | Solo si es responsable actual | No | No |
| Usuarios (CRUD) | Sí | No | No | No |
| Cambiar contraseña | Propia o de cualquiera | Solo propia | Solo propia | Solo propia |
| Notificaciones | Participante | Participante | Participante | Participante |
| Dashboard | Global | Propio + compartido | Tutor + compartido con tutor | 403 |

### 2.4 Forma pública de usuario

```json
{
  "id": 7,
  "email": "usuario@example.com",
  "full_name": "Nombre de ejemplo",
  "role": "therapist",
  "tutor_id": null,
  "tutor_name": null,
  "created_at": "2026-12-03T10:00:00.000Z"
}
```

Nunca incluye `password_hash` ni datos de sesión.

---

## 3. Salud

### `GET /api/health`

- **Autenticación:** no requerida.
- **Acceso:** público.
- **Respuesta 200:**

```json
{
  "status": "ok",
  "environment": "development",
  "bindings": { "DB": true, "FILES": true }
}
```

- **Respuesta 503:** `status: "degraded"` y `bindings` con `false` en la
  dependencia caída.
- **Errores:** 500 solo ante fallo inesperado del handler.

---

## 4. Autenticación y usuarios

### 4.1 `POST /api/auth/login`

- **Autenticación:** no requerida.
- **Cuerpo:**

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `email` | string | Sí | Recortado, minúsculas, formato email, máx. 254 |
| `password` | string | Sí | 1–128 caracteres |

- **Respuesta 200:**

```json
{
  "message": "Sesión iniciada correctamente",
  "user": {
    "id": 7,
    "email": "usuario@example.com",
    "full_name": "Nombre de ejemplo",
    "role": "therapist",
    "tutor_id": null,
    "tutor_name": null,
    "created_at": "2026-12-03T10:00:00.000Z"
  }
}
```

- **Cookie:** `Set-Cookie: allport_session=...; HttpOnly; Path=/; SameSite=...; Max-Age=86400` (+ `Secure` en producción).
- **Errores:** `400` campos faltantes; `401` credenciales inválidas con
  mensaje genérico `Correo o contraseña incorrectos.`; `429` tras 5 intentos
  fallidos por IP+email en 15 minutos.
- **No devuelve token.**

### 4.2 `POST /api/auth/logout`

- **Autenticación:** opcional.
- **Respuesta 200:** `{ "message": "Sesión cerrada correctamente" }`.
- Revoca la sesión actual y borra la cookie. Es idempotente.

### 4.3 `GET /api/auth/me`

- **Autenticación:** requerida.
- **Respuesta 200:** `{ "user": { ...forma pública... } }`.
- **Errores:** `401` sin sesión válida; `404` si el usuario fue eliminado.

### 4.4 `GET /api/users`

- **Acceso:** `admin`.
- **Query:** `search` (nombre/email, máx. 100), `role`
  (`admin|therapist|assistant`), `limit` (1–200, def. 50), `offset` (≥0, def. 0).
- **Orden:** `full_name ASC, id ASC`.
- **Respuesta 200:** envoltorio de listado con `User[]`.
- **Errores:** `401`, `403`, `400`.

### 4.5 `GET /api/users/:id`

- **Acceso:** `admin`.
- **Respuesta 200:** `User`.
- **Errores:** `400` ID inválido; `404` inexistente.

### 4.6 `POST /api/users`

- **Acceso:** `admin`.
- **Cuerpo:**

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `email` | string | Sí | Email válido, único (case-insensitive), máx. 254 |
| `password` | string | Sí | 8–128, al menos 1 mayúscula y 1 dígito |
| `full_name` | string | Sí | 2–100 |
| `role` | enum | Sí | `admin`, `therapist`, `assistant` |
| `tutor_id` | integer/null | No | Solo si `role=assistant`; debe ser un `therapist` existente y distinto del propio usuario |

- **Respuesta 201:** `User`.
- **Errores:** `400` validación/tutor inválido; `409` email duplicado.

### 4.7 `PUT /api/users/:id`

- **Acceso:** `admin`.
- **Cuerpo:** cualquiera de `email`, `full_name`, `role`, `tutor_id`; al menos
  uno. Si cambia de `assistant` a otro rol, `tutor_id` se limpia
  automáticamente.
- **Respuesta 200:** `User`.
- **Errores:** `400` sin campos/tutor inválido; `404`; `409` email duplicado.

### 4.8 `PUT /api/users/:id/password`

- **Acceso:** el propio usuario (`id` = sesión) o `admin`.
- **Cuerpo:**

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `current_password` | string | Solo si el solicitante es el propio usuario | Debe coincidir |
| `new_password` | string | Sí | 8–128, 1 mayúscula, 1 dígito; distinta de la actual |
| `confirm_password` | string | Sí | Igual a `new_password` |

- **Respuesta 200:** `{ "message": "Contraseña actualizada correctamente" }`.
- **Errores:** `400` contraseña actual incorrecta, no coinciden o no cumple
  política; `403` otro usuario no admin; `404` usuario inexistente.

### 4.9 `DELETE /api/users/:id`

- **Acceso:** cualquier usuario autenticado puede eliminar su propia cuenta;
  para eliminar la cuenta de otro usuario se requiere `admin`.
- **Cuerpo (autoeliminación):** `{ "current_password": "..." }` (obligatorio).
- **Reglas:** la autoeliminación exige confirmar la contraseña actual; al
  eliminarse la propia cuenta se revocan todas las sesiones y se limpia la
  cookie; no se puede eliminar al último `admin` activo; no se puede eliminar
  un usuario que sea responsable de pacientes (primero debe transferirlos); si
  es tutor de asistentes, esos asistentes quedan sin tutor (`tutor_id = NULL`).
- Si `OWNER_ADMIN_EMAIL` está configurado, esa cuenta no se puede eliminar ni
  cambiar a un rol distinto de `admin` desde la API. Para eliminarla, debe
  hacerse directamente en la base de datos desde la consola.
- **Respuesta 200:** `{ "message": "Usuario eliminado correctamente", "id": 12 }`
  (o `"Tu cuenta se eliminó correctamente"` en la autoeliminación).
- **Errores:** `400` contraseña actual ausente o incorrecta; `404`; `409` último
  admin activo o usuario con pacientes.

---

## 5. Pacientes y accesos

### Forma pública de paciente

```json
{
  "id": 42,
  "therapist_id": 7,
  "first_name": "Nombre de ejemplo",
  "last_name": "Apellido de ejemplo",
  "dob": "1990-05-14",
  "phone": "+0000000000",
  "email": "paciente@example.com",
  "emergency_contact_name": "Contacto de ejemplo",
  "emergency_contact_phone": "+0000000000",
  "medical_history": null,
  "created_at": "2026-12-01T18:00:00.000Z",
  "updated_at": "2026-12-03T09:00:00.000Z"
}
```

### 5.1 `GET /api/patients`

- **Acceso:** cualquier rol con alcance clínico (asistente sin tutor → 403).
- **Query:**

| Parámetro | Tipo | Reglas |
|---|---|---|
| `search` | string | Máx. 100; busca en nombre, apellido, email y teléfono |
| `therapist_id` | integer | Solo `admin`; filtra por responsable |
| `status` | string | `active` (def.), `archived` o `all` |
| `limit` | integer | 1–200, def. 50 |
| `offset` | integer | ≥0, def. 0 |

- **Orden:** `last_name ASC, first_name ASC, id ASC`.
- **Respuesta 200:** envoltorio con `Patient[]` ya filtrado por acceso.
- **Errores:** `400`, `401`, `403`.

### 5.2 `GET /api/patients/:id`

- **Acceso:** con permiso sobre el paciente.
- **Respuesta 200:** `Patient`.
- **Errores:** `400` ID; `403` sin acceso; `404` inexistente.

### 5.3 `POST /api/patients`

- **Acceso:** roles con alcance clínico.
- **Cuerpo:**

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `first_name` | string | Sí | 1–100 |
| `last_name` | string | Sí | 1–100 |
| `therapist_id` | integer/null | Solo `admin` | Debe ser `therapist`; por defecto el propio admin |
| `dob` | string/null | No | `YYYY-MM-DD`, no futura |
| `phone` | string/null | No | Máx. 40 |
| `email` | string/null | No | Email válido, máx. 254 |
| `emergency_contact_name` | string/null | No | Máx. 150 |
| `emergency_contact_phone` | string/null | No | Máx. 40 |
| `medical_history` | string/null | No | Máx. 10 000 |

- **Asignación de responsable:** `admin` usa `therapist_id` o él mismo;
  `therapist` se asigna a sí mismo; `assistant` se asigna a su tutor.
- **Respuesta 201:** `Patient`.
- **Errores:** `400`; `403` asistente sin tutor.

### 5.4 `PUT /api/patients/:id`

- **Acceso:** con permiso sobre el paciente.
- **Cuerpo:** mismos campos que creación, todos opcionales, al menos uno.
  `therapist_id` **no** se modifica por esta ruta; usar transferencia.
- **Respuesta 200:** `Patient`.
- **Errores:** `400`; `403`; `404`.

### 5.5 `DELETE /api/patients/:id`

- **Acceso:** `admin` o el terapeuta responsable para archivar; solo `admin`
  para eliminar definitivamente.
- **Reglas:** sin parámetros archiva el paciente (`status = 'archived'`), lo
  oculta del listado principal y conserva todo su historial clínico. Con
  `?permanent=true` elimina físicamente un paciente **ya archivado**: borra en
  cascada sesiones, citas, notas rápidas, metadatos de archivos, accesos
  compartidos y auditoría asociada. Los objetos R2 se eliminan antes de
  confirmar; si R2 falla, la operación devuelve `503` y no se borra la fila D1
  (ver 8.8).
- **Respuesta 200 (archivar):**
  `{ "message": "Paciente archivado correctamente", "id": 42, "patient": { ... } }`.
- **Respuesta 200 (purga):**
  `{ "message": "Paciente eliminado definitivamente", "id": 42 }`.
- **Errores:** `400` (purga de un paciente no archivado); `403`; `404`.

### 5.5.1 `POST /api/patients/:id/restore`

- **Acceso:** `admin` o el terapeuta responsable del paciente archivado.
- **Reglas:** devuelve el paciente a `status = 'active'`.
- **Respuesta 200:** `{ "message": "Paciente restaurado correctamente", "patient": { ... } }`.
- **Errores:** `400` si el paciente no está archivado; `403`; `404`.

### 5.6 `GET /api/patients/:id/sharing`

- **Acceso:** `admin`, responsable actual, terapeuta con acceso compartido o
  asistente del tutor con acceso.
- **Respuesta 200:**

```json
{
  "patient_id": 42,
  "therapist_id": 7,
  "therapist_name": "Terapeuta de ejemplo",
  "shares": [
    {
      "id": 11,
      "patient_id": 42,
      "therapist_id": 8,
      "therapist_name": "Terapeuta de ejemplo",
      "granted_by": 7,
      "created_at": "2026-12-02T16:20:00.000Z"
    }
  ],
  "therapists": [
    { "id": 9, "full_name": "Marta Solís" }
  ]
}
```

- `therapists` contiene terapeutas activos que aún pueden recibir acceso
  (excluye al responsable y a los ya compartidos).
- **Errores:** `400`; `403`; `404`.

### 5.7 `POST /api/patients/:id/share`

- **Acceso:** responsable actual o `admin`.
- **Cuerpo:** `{ "therapist_id": 8 }`.
- **Reglas:** destino existente con rol `therapist`; no puede ser el
  responsable actual ni el propio actor; no duplicar acceso (`409`).
- **Respuesta 201:**

```json
{
  "message": "Acceso compartido correctamente",
  "share": {
    "id": 11,
    "patient_id": 42,
    "therapist_id": 8,
    "therapist_name": "Terapeuta de ejemplo",
    "granted_by": 7,
    "created_at": "2026-12-02T16:20:00.000Z"
  },
  "transfer": {
    "id": 30,
    "patient_id": 42,
    "from_therapist_id": 7,
    "to_therapist_id": 8,
    "action": "share",
    "actor_id": 7,
    "created_at": "2026-12-02T16:20:00.000Z"
  }
}
```

- **Errores:** `400` destino inválido; `403`; `404`; `409` ya compartido.

### 5.8 `DELETE /api/patients/:id/share/:therapistId`

- **Acceso:** responsable actual o `admin`.
- **Respuesta 200:**

```json
{
  "message": "Acceso revocado correctamente",
  "patient_id": 42,
  "therapist_id": 8
}
```

- **Errores:** `400` IDs; `403`; `404` paciente o acceso inexistente.

### 5.9 `POST /api/patients/:id/transfer`

- **Acceso:** responsable actual o `admin`.
- **Cuerpo:** `{ "therapist_id": 9, "handover_notes": "Contexto opcional..." }`.
- **Reglas:** destino `therapist` existente y distinto del responsable actual;
  actualiza `patients.therapist_id`, elimina un acceso compartido previo del
  destino y registra las notas y auditoría `action: "transfer"`, todo en una
  transacción. `handover_notes` es opcional y admite hasta 5000 caracteres.
- **Respuesta 200:** `{ "message": "Paciente transferido correctamente", "patient": {...}, "transfer": {...} }`.
- **Errores:** `400` destino inválido/ya es responsable; `403`; `404`; `409`
  conflicto transaccional.

---

## 6. Sesiones clínicas (SOAP)

### Forma pública de sesión

```json
{
  "id": 101,
  "patient_id": 42,
  "therapist_id": 7,
  "session_date": "2026-12-03T15:00:00.000Z",
  "subjective": "Refiere mejoría del sueño.",
  "objective": "Afecto eutímico; discurso coherente.",
  "assessment": "Progreso parcial.",
  "plan": "Continuar seguimiento semanal.",
  "general_notes": null,
  "created_at": "2026-12-03T16:10:00.000Z",
  "patient_first_name": "Ana",
  "patient_last_name": "Ruiz",
  "therapist_name": "Terapeuta de ejemplo"
}
```

### 6.1 `GET /api/sessions`

- **Acceso:** con alcance clínico; solo sesiones de pacientes visibles.
- **Query:** `patient_id`, `therapist_id`, `from_date`, `to_date` ( fecha u
  instante ISO; rango inclusivo sobre `session_date`), `limit` (1–100, def. 50),
  `offset` (≥0, def. 0).
- **Orden:** `session_date DESC, id DESC`.
- **Respuesta 200:** envoltorio con `SessionItem[]`.
- **Errores:** `400`; `401`; `403`.

### 6.2 `GET /api/sessions/:id`

- **Acceso:** permiso sobre el paciente de la sesión.
- **Respuesta 200:** `SessionItem`.
- **Errores:** `400`; `403`; `404`.

### 6.3 `POST /api/sessions`

- **Acceso:** permiso sobre el paciente.
- **Cuerpo:**

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `patient_id` | integer | Sí | Paciente visible |
| `therapist_id` | integer | Solo `admin` | Debe ser `therapist`; en otros roles se ignora y se usa la sesión |
| `session_date` | string | No | Fecha u hora ISO; por defecto ahora; no futura salvo `admin` |
| `subjective` | string/null | No | Máx. 20 000 |
| `objective` | string/null | No | Máx. 20 000 |
| `assessment` | string/null | No | Máx. 20 000 |
| `plan` | string/null | No | Máx. 20 000 |
| `general_notes` | string/null | No | Máx. 20 000 |

- **Respuesta 201:** `SessionItem`.
- **Errores:** `400`; `403`; `404`.

### 6.4 `PUT /api/sessions/:id`

- **Acceso:** autor de la sesión, responsable actual del paciente o `admin`.
- **Cuerpo:** `session_date`, `subjective`, `objective`, `assessment`, `plan`,
  `general_notes`; al menos uno. No permite cambiar `patient_id` ni
  `therapist_id`.
- **Respuesta 200:** `SessionItem`.
- **Errores:** `400`; `403`; `404`.

### 6.5 `DELETE /api/sessions/:id`

- **Acceso:** autor, responsable actual o `admin`.
- **Respuesta 200:** `{ "message": "Sesión eliminada correctamente", "id": 101 }`.
- **Errores:** `400`; `403`; `404`.

### 6.6 `GET /api/patients/:patientId/sessions`

- **Acceso:** permiso sobre el paciente.
- **Query:** `therapist_id`, `from_date`, `to_date`, `limit` (1–100, def. 50),
  `offset`.
- **Respuesta 200:** mismo envoltorio que 6.1.
- **Errores:** `400`; `403`; `404`.

---

## 7. Citas y agenda

### Forma pública de cita

```json
{
  "id": 200,
  "patient_id": 42,
  "therapist_id": 7,
  "title": "Sesión de seguimiento",
  "start_datetime": "2026-12-04T16:00:00.000Z",
  "end_datetime": "2026-12-04T17:00:00.000Z",
  "status": "confirmed",
  "type_color": "#3B82F6",
  "notes": "Traer registro de sueño.",
  "created_at": "2026-12-03T10:00:00.000Z",
  "patient_first_name": "Ana",
  "patient_last_name": "Ruiz",
  "patient_phone": "+0000000000",
  "patient_email": "paciente@example.com",
  "therapist_name": "Terapeuta de ejemplo"
}
```

Estados: `pending`, `confirmed`, `completed`, `cancelled`, `no_show`.

### 7.1 `GET /api/appointments`

- **Acceso:** alcance clínico; solo citas de pacientes visibles.
- **Query:**

| Parámetro | Tipo | Reglas |
|---|---|---|
| `patient_id` | integer | Filtra por paciente |
| `therapist_id` | integer | Filtra por terapeuta |
| `status` | enum | Estado exacto |
| `startDate` | string | Fecha (`YYYY-MM-DD`) u hora ISO; límite inferior inclusivo |
| `endDate` | string | Fecha u hora ISO; si es fecha, incluye todo el día en `CLINIC_TIMEZONE` |
| `limit` | integer | 1–200, def. 100 |
| `offset` | integer | ≥0, def. 0 |

- **Orden:** `start_datetime ASC, id ASC`.
- **Respuesta 200:** envoltorio con `Appointment[]`.
- **Errores:** `400`; `401`; `403`.

### 7.2 `GET /api/appointments/:id`

- **Acceso:** permiso sobre el paciente.
- **Respuesta 200:** `Appointment`.
- **Errores:** `400`; `403`; `404`.

### 7.3 `POST /api/appointments`

- **Acceso:** permiso sobre el paciente.
- **Cuerpo:**

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `patient_id` | integer | Sí | Visible |
| `therapist_id` | integer | No | Por defecto el usuario; `admin` puede elegir; `assistant` usa su tutor; debe ser `therapist` |
| `title` | string | Sí | 1–200 |
| `start_datetime` | string | Sí | ISO 8601 válido |
| `end_datetime` | string | Sí | ISO 8601 válido y posterior a `start_datetime` |
| `status` | enum | No | Def. `confirmed` |
| `type_color` | string/null | No | `#RGB` o `#RRGGBB`; def. `#3B82F6` |
| `notes` | string/null | No | Máx. 5 000 |

- **Regla de solapamiento:** para el mismo `therapist_id`, se rechaza una cita
  cuyo intervalo `[start, end)` se cruce con otra cita activa (estado distinto
  de `cancelled` y `no_show`). `409` con `details` que incluye `conflict_id`.
  Citas de terapeutas distintos pueden coincidir.
- **Respuesta 201:** `Appointment`.
- **Errores:** `400`; `403`; `404` paciente; `409` solapamiento.

### 7.4 `PUT /api/appointments/:id` · `PATCH /api/appointments/:id`

- **Acceso:** permiso sobre el paciente; solo `admin` puede reasignar `therapist_id`.
- **Cuerpo:** cualquier subconjunto de los campos de creación, al menos uno. `PATCH` acepta cambios parciales; `PUT` reemplaza todos los campos enviados. La validación de rango, color y solapamiento se aplica con los valores resultantes.
- **Respuesta 200:** `Appointment`.
- **Errores:** `400`; `403`; `404`; `409` solapamiento.

### 7.5 `PATCH /api/appointments/:id/status`

- **Acceso:** permiso sobre el paciente.
- **Cuerpo:** `{ "status": "completed" }`.
- **Transiciones permitidas:**

| Desde | Hacia |
|---|---|
| `pending` | `confirmed`, `cancelled`, `no_show` |
| `confirmed` | `completed`, `cancelled`, `no_show` |
| `completed` | (terminal) |
| `cancelled` | `pending` |
| `no_show` | `pending` |

- **Respuesta 200:** `Appointment`.
- **Errores:** `400` estado/transición inválida; `403`; `404`.

### 7.6 `DELETE /api/appointments/:id`

- **Acceso:** responsable de la cita, responsable del paciente o `admin`.
- **Respuesta 200:** `{ "message": "Cita eliminada correctamente", "id": 200 }`.
- **Errores:** `400`; `403`; `404`.

### 7.7 `GET /api/patients/:patientId/appointments`

- **Acceso:** permiso sobre el paciente.
- **Query:** `status`, `startDate`, `endDate`, `limit` (1–200, def. 100),
  `offset`.
- **Orden:** `start_datetime ASC, id ASC`.
- **Respuesta 200:** envoltorio con `Appointment[]`.
- **Errores:** `400`; `403`; `404`.

---

## 8. Notas rápidas

### Forma pública

```json
{
  "id": 300,
  "patient_id": 42,
  "content": "Prefiere sesiones por la tarde.",
  "category_tag": "preferencias",
  "created_at": "2026-12-03T12:00:00.000Z",
  "updated_at": "2026-12-03T12:00:00.000Z"
}
```

### 8.1 `GET /api/quick-notes`

- **Acceso:** alcance clínico; solo notas de pacientes visibles.
- **Query:** `patient_id`, `category_tag` (máx. 50), `search` (contenido o tag,
  máx. 100), `limit` (1–100, def. 50), `offset` (≥0, def. 0).
- **Orden:** `created_at DESC, id DESC`.
- **Respuesta 200:** envoltorio con `QuickNote[]`.
- **Errores:** `400`; `401`; `403`.

### 8.2 `GET /api/quick-notes/:id`

- **Acceso:** permiso sobre el paciente de la nota.
- **Respuesta 200:** `QuickNote`.
- **Errores:** `400`; `403`; `404`.

### 8.3 `POST /api/quick-notes`

- **Acceso:** permiso sobre el paciente.
- **Cuerpo:**

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `patient_id` | integer | Sí | Visible |
| `content` | string | Sí | 1–10 000 |
| `category_tag` | string | No | Máx. 50; def. `general` |

- **Respuesta 201:** `QuickNote`.
- **Errores:** `400`; `403`; `404`.

### 8.4 `PUT /api/quick-notes/:id` · `PATCH /api/quick-notes/:id`

- **Acceso:** permiso sobre el paciente.
- **Cuerpo:** `content` y/o `category_tag`, al menos uno.
- **Respuesta 200:** `QuickNote`.
- **Errores:** `400`; `403`; `404`.

### 8.5 `DELETE /api/quick-notes/:id`

- **Acceso:** permiso sobre el paciente.
- **Respuesta 200:** `{ "message": "Nota rápida eliminada correctamente", "id": 300 }`.
- **Errores:** `400`; `403`; `404`.

### 8.6 `GET /api/patients/:patientId/quick-notes`

- **Acceso:** permiso sobre el paciente.
- **Query:** `category_tag`, `search`, `limit` (1–100, def. 50), `offset`.
- **Respuesta 200:** envoltorio con `QuickNote[]`.

### 8.7 `POST /api/patients/:patientId/quick-notes`

- **Acceso:** permiso sobre el paciente.
- **Cuerpo:** `content` (obligatorio) y `category_tag` (opcional). El
  `patient_id` se toma de la ruta; si el cuerpo lo incluye debe coincidir o se
  devuelve `400`.
- **Respuesta 201:** `QuickNote`.

---

## 9. Archivos clínicos (R2)

### 9.1 Formatos y límites

- **Tamaño máximo:** 25 MiB por archivo. Un archivo mayor: `413`.
- **Un archivo por petición**, campo `file`.
- **MIME y extensión deben coincidir** con la allowlist:

| MIME | Extensiones |
|---|---|
| `application/pdf` | `.pdf` |
| `image/jpeg` | `.jpg`, `.jpeg` |
| `image/png` | `.png` |
| `image/webp` | `.webp` |
| `application/msword` | `.doc` |
| `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | `.docx` |
| `text/plain` | `.txt` |

- Extensiones ejecutables o de script (`.exe`, `.bat`, `.cmd`, `.sh`, `.php`,
  `.js`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.py`, `.pl`, `.jar`, `.vbs`, `.ps1`,
  `.msi`, `.dll`, `.com`, `.scr`) se rechazan siempre con `415`.
- **Nombre original:** se conserva para mostrar y descargar; se sanea para
  cabeceras y se limita a 255 caracteres.
- **Clave R2:** `patients/{patient_id}/{uuid_v4}` sin extensión predecible. No
  se deriva del nombre original. El bucket es privado y no tiene dominio
  público.
- **Metadatos D1:** `id`, `patient_id`, `object_key`, `original_name`,
  `mime_type`, `size`, `uploaded_by_id`, `created_at`.
- `object_key` se devuelve únicamente a administradores y se omite para el resto.

### 9.2 Forma pública de archivo

```json
{
  "id": 400,
  "patient_id": 42,
  "filename": "patients/42/7f1c2b9e-4a1d-4d6f-9f0a-3c2b1a0d9e8f",
  "original_name": "informe.pdf",
  "mime_type": "application/pdf",
  "size": 348211,
  "created_at": "2026-12-03T13:00:00.000Z"
}
```

### 9.3 `GET /api/files`

- **Acceso:** alcance clínico; solo archivos de pacientes visibles.
- **Query:** `patient_id`, `search` (nombre original, máx. 100), `limit`
  (1–100, def. 50), `offset` (≥0, def. 0).
- **Orden:** `created_at DESC, id DESC`.
- **Respuesta 200:** envoltorio con `PatientFile[]`.
- **Errores:** `400`; `401`; `403`.

### 9.4 `GET /api/files/patient/:patientId`

- **Acceso:** permiso sobre el paciente.
- **Query:** `search`, `limit`, `offset`.
- **Respuesta 200:** envoltorio con `PatientFile[]`.

### 9.5 `GET /api/files/:id`

- **Acceso:** permiso sobre el paciente del archivo.
- **Respuesta 200:** metadatos `PatientFile`.
- **Errores:** `400`; `403`; `404`.

### 9.6 `GET /api/files/:id/download`

- **Acceso:** permiso sobre el paciente del archivo.
- **Respuesta 200:** cuerpo binario con el MIME almacenado y cabeceras:

```
Content-Type: <mime_type>
Content-Length: <size>
Content-Disposition: attachment; filename="informe.pdf"; filename*=UTF-8''informe.pdf
Cache-Control: private, no-store, max-age=0
X-Content-Type-Options: nosniff
Content-Security-Policy: sandbox
```

- El nombre de la cabecera se sanea (sin saltos de línea ni comillas
  conflictivas).
- **Errores:** `400`; `403`; `404`; `503` si R2 no responde.

### 9.7 `POST /api/files/upload`

- **Acceso:** alcance clínico.
- **Cuerpo:** `multipart/form-data` con `patient_id` (entero) y `file`.
- **Validaciones:** paciente visible; un solo archivo; tamaño, MIME y extensión
  según 9.1; no se confía en el `Content-Type` del cliente sin contrastarlo con
  la extensión.
- **Respuesta 201:** `PatientFile`.
- **Errores:** `400` falta archivo/patient_id; `403`; `404` paciente; `413`
  tamaño; `415` tipo.

### 9.8 `DELETE /api/files/:id`

- **Acceso:** permiso sobre el paciente; solo el usuario que subió el archivo, el
  responsable del paciente o `admin`.
- **Respuesta 200:** `{ "message": "Archivo eliminado correctamente", "id": 400 }`.
- **Errores:** `400`; `403`; `404`; `503`.

### 9.9 `GET /api/patients/:patientId/files`

- **Acceso:** permiso sobre el paciente.
- **Query:** `search`, `limit`, `offset`.
- **Respuesta 200:** envoltorio con `PatientFile[]`.

### 9.10 `POST /api/patients/:patientId/files`

- **Acceso:** permiso sobre el paciente.
- **Cuerpo:** `multipart/form-data` con `file`; el paciente se toma de la ruta.
- **Respuesta 201:** `PatientFile`.

### 9.11 Consistencia R2/D1 y reintentos

1. Validar y subir el objeto a R2 con clave nueva.
2. Insertar metadatos en D1.
3. Si D1 falla, borrar el objeto R2 recién subido; si ese borrado también
   falla, registrar el `object_key` en una cola de limpieza y devolver `503`.
4. En descargas, si D1 tiene metadatos pero R2 no tiene objeto: `404` con
   `request_id`; no se revela la clave.
5. En borrado, eliminar primero R2 y después D1. Si R2 falla, no se borra D1.
6. Un trabajo programado puede reconciliar objetos huérfanos y metadatos sin objeto.

---

## 10. Notificaciones y recordatorios

### Forma pública

```json
{
  "id": 500,
  "type": "reminder",
  "sender_id": 7,
  "recipient_id": 8,
  "title": "Revisar expediente",
  "message": "Antes de la sesión de las 16:00.",
  "remind_at": "2026-12-04T14:00:00.000Z",
  "is_read": 0,
  "read_at": null,
  "created_at": "2026-12-03T11:00:00.000Z",
  "sender_name": "Usuario emisor",
  "recipient_name": "Usuario destinatario"
}
```

### 10.1 `GET /api/notifications`

- **Acceso:** autenticado; solo filas donde el usuario es emisor o destinatario.
- **Query:**

| Parámetro | Tipo | Reglas |
|---|---|---|
| `type` | string | 1–50; filtro exacto |
| `scope` | enum | `received` (def. para bandeja), `sent`, `all` |
| `unreadOnly` | boolean | `true/false/1/0` |
| `limit` | integer | 1–200, def. 100 |
| `offset` | integer | ≥0, def. 0 |

- **Orden:** `is_read ASC, remind_at ASC, id DESC`.
- **Respuesta 200:** envoltorio con `Notification[]`.
- **Errores:** `400`; `401`.

### 10.2 `GET /api/notifications/recipients`

- **Acceso:** autenticado (incluido asistente sin tutor).
- **Respuesta 200:** envoltorio con `[{ "id": 7, "full_name": "...", "role": "therapist" }]`.
- **Orden:** terapeutas, asistentes, administradores; luego nombre.
- Solo campos de presentación; no expone email ni tutor.

### 10.3 `GET /api/notifications/:id`

- **Acceso:** participante (emisor o destinatario).
- **Respuesta 200:** `Notification`.
- **Errores:** `400`; `401`; `404` si no existe **o** el usuario no participa
  (no se revela la existencia).

### 10.4 `POST /api/notifications`

- **Acceso:** autenticado.
- **Cuerpo:**

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `type` | string | No | 1–50; def. `reminder` |
| `recipient_id` | integer | Sí | Usuario existente |
| `title` | string | Sí | 1–200 |
| `message` | string/null | No | Máx. 2 000 |
| `remind_at` | string | Sí | ISO 8601 válido; se normaliza a UTC |

- El emisor es siempre el usuario autenticado; no se puede suplantar.
- **Respuesta 201:** `Notification`.
- **Errores:** `400` destinatario/fecha inválidos; `401`.

### 10.5 `PUT /api/notifications/:id`

- **Acceso:** participante.
- **Reglas:**
  - El **emisor** puede editar `title`, `message`, `remind_at`.
  - El **destinatario** solo puede cambiar `is_read` (equivale a marcar leído);
    si intenta editar contenido: `403`.
  - Campos de contenido enviados por el destinatario se rechazan, no se
    ignoran silenciosamente.
- **Respuesta 200:** `Notification`.
- **Errores:** `400` sin campos/validación; `403`; `404` no participante.

### 10.6 `PATCH /api/notifications/:id/read`

- **Acceso:** solo el destinatario.
- **Cuerpo:** ninguno.
- Marca `is_read = 1` y `read_at = ahora` en UTC; es idempotente.
- **Respuesta 200:** `Notification`.
- **Errores:** `400`; `403` si el solicitante es el emisor; `404` si no
  participa.

### 10.7 `DELETE /api/notifications/:id`

- **Acceso:** emisor o destinatario.
- **Respuesta 200:** `{ "message": "Notificación eliminada correctamente", "id": 500 }`.
- **Errores:** `400`; `404` no participante.

---

## 11. Dashboard

### 11.1 `GET /api/dashboard/stats`

- **Acceso:** alcance clínico; asistente sin tutor recibe `403`.
- **Respuesta 200:**

```json
{
  "totalPatients": 18,
  "todayAppointments": 4,
  "pendingAppointments": 2,
  "totalSessions": 76,
  "recentPatients": 3
}
```

- **Definiciones:**
  - `totalPatients`: pacientes visibles (propios + compartidos; para asistente,
    los del tutor + compartidos con el tutor).
  - `todayAppointments`: citas visibles con `start_datetime` dentro del día
    actual en `CLINIC_TIMEZONE`, cualquier estado.
  - `pendingAppointments`: citas visibles con `status = 'pending'` y
    `start_datetime >= inicio de hoy` en zona clínica.
  - `totalSessions`: sesiones de pacientes visibles.
  - `recentPatients`: pacientes visibles creados en los últimos 7×24 h.
- **Errores:** `401`; `403`.

### 11.2 `GET /api/dashboard/today-appointments`

- **Acceso:** igual que 11.1.
- **Respuesta 200:**

```json
{
  "appointments": [
    {
      "id": 200,
      "title": "Sesión de seguimiento",
      "start_datetime": "2026-12-04T16:00:00.000Z",
      "end_datetime": "2026-12-04T17:00:00.000Z",
      "status": "confirmed",
      "type_color": "#3B82F6",
      "patient_name": "Paciente de ejemplo",
      "patient_id": 42
    }
  ]
}
```

- **Orden:** `start_datetime ASC, id ASC`.
- Se incluyen todas las citas del día, independientemente del estado.
- **Errores:** `401`; `403`.

---

## 12. Seguridad transversal y límites

### 12.1 Límites de petición

| Ámbito | Implementación actual |
|---|---|
| Login | 5 intentos fallidos / 15 min por IP+email; `429` |
| API general por sesión | 300 peticiones / minuto |
| Subidas | 20 archivos / hora por usuario |
| Búsquedas | Sin limitador específico identificado |
| Cuerpo JSON | 1 MiB |
| Archivo | 25 MiB |

El limitador actual vive en memoria por instancia; con varias instancias los contadores no se comparten. Los límites de login, API y subidas son protección básica, no cuotas globales. No se identificó límite específico para búsquedas.

### 12.2 CORS

- Por defecto no se emite `Access-Control-Allow-Origin`; cliente y API comparten
  origen.
- Si se separan, se configura una allowlist por entorno, sin comodines, con
  `credentials: true`, métodos y cabeceras explícitos.

### 12.3 Logs (política documentada; configuración por confirmar)

- Se registra: `request_id`, método, ruta (sin query clínica), estado, duración,
  ID de usuario, rol e identificador de error.
- No se registran: cuerpos clínicos, contraseñas, tokens, cookies, nombres de
  pacientes ni claves R2 completas.
- Los errores 500 guardan traza solo en logs internos, nunca en la respuesta.

### 12.4 Secretos (política documentada; verificar configuración por entorno)

- Solo en configuración segura de Cloudflare por entorno.
- El repositorio no contiene secretos ni valores por defecto utilizables en
  producción.
- El primer administrador se crea con `npm run db:create-admin`; no hay credenciales en el repositorio.

---

## 13. Retención y eliminación: política por confirmar

| Dato | Retención indicada | Estado |
|---|---|---|
| Datos clínicos | 5 años desde la última actividad | Política documentada; no se verificó una tarea automática que la aplique |
| Auditoría | 5 años | Política documentada; aplicación automática por confirmar |
| Notificaciones | 1 año desde `remind_at` | Política documentada; aplicación automática por confirmar |
| Sesiones | 24 h o hasta logout/revocación | La expiración y revocación se describen en autenticación |
| Logs operativos | 30 días | Retención por confirmar en la configuración del proveedor |
| Backups | 30 días | Retención por confirmar en la configuración del proveedor |

- **Solicitud de supresión:** un `admin` puede eliminar un paciente; la
  operación borra datos clínicos, archivos R2 y accesos, conservando solo la
  auditoría mínima exigible.
- **Archivos:** siguen la misma retención que el paciente; se eliminan de R2
  antes de borrar metadatos.
- **Backups:** una eliminación puede persistir en backups hasta 30 días; se
  documenta esta ventana al paciente.
- **Datos sintéticos** en desarrollo/staging; nunca datos reales.

---

## 14. Ejemplos genéricos de errores

### 401

```json
{
  "error": "Unauthorized",
  "message": "Debes iniciar sesión para acceder a este recurso.",
  "request_id": "req_01J8Z3K4M5N6P7Q8R9S0T1"
}
```

### 403 por asistente sin tutor

```json
{
  "error": "Forbidden",
  "message": "El asistente no tiene un terapeuta tutor asignado.",
  "request_id": "req_01J8Z3K4M5N6P7Q8R9S0T1"
}
```

### 400 de validación

```json
{
  "error": "Bad Request",
  "message": "La petición contiene campos inválidos.",
  "details": [
    { "path": "email", "message": "El formato del correo electrónico no es válido." },
    { "path": "end_datetime", "message": "La fecha de fin debe ser posterior a la de inicio." }
  ],
  "request_id": "req_01J8Z3K4M5N6P7Q8R9S0T1"
}
```

### 409 de solapamiento

```json
{
  "error": "Conflict",
  "message": "El terapeuta ya tiene una cita en ese horario.",
  "details": [{ "conflict_id": 198 }],
  "request_id": "req_01J8Z3K4M5N6P7Q8R9S0T1"
}
```


