# Citas y agenda — Allport

Documento de la Fase 7. El contrato HTTP normativo sigue siendo
[`api-contract.md`](api-contract.md), secciones 1.2, 2 y 7.

## 1. Módulos

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/appointments.ts` | Consulta, listado con alcance clínico, regla de solapamiento, estados y autorización de borrado. |
| `functions/api/appointments/index.ts` | `GET /api/appointments` y `POST /api/appointments`. |
| `functions/api/appointments/[id].ts` | `GET`, `PUT`, `PATCH` y `DELETE /api/appointments/:id`. |
| `functions/api/appointments/[id]/status.ts` | `PATCH /api/appointments/:id/status`. |
| `functions/api/patients/[patientId]/appointments.ts` | `GET /api/patients/:patientId/appointments`. |

## 2. Forma pública

Cada cita devuelve los campos del contrato: `id`, `patient_id`,
`therapist_id`, `title`, `start_datetime`, `end_datetime`, `status`,
`type_color`, `notes`, `created_at`, más los datos públicos del paciente
(`patient_first_name`, `patient_last_name`, `patient_phone`, `patient_email`)
y `therapist_name`. Nunca se exponen hashes, tokens ni datos internos.

Estados válidos: `pending`, `confirmed`, `completed`, `cancelled`, `no_show`.
`type_color` acepta `#RGB` o `#RRGGBB` y por defecto es `#3B82F6`; `notes`
admite hasta 5 000 caracteres y `title` entre 1 y 200.

## 3. Reglas aplicadas

- **Alcance:** leer, crear y editar exige acceso al paciente según
  `clinicalScope` (`functions/lib/patients.ts`). Un asistente sin tutor recibe
  `403` antes de cualquier lectura clínica.
- **Listado general:** filtra siempre por los pacientes visibles en SQL, por
  lo que `total` ya viene acotado. Filtros `patient_id`, `therapist_id`,
  `status`, `startDate`, `endDate`, `limit` 1–200 (def. 100) y `offset`.
  Orden `start_datetime ASC, id ASC`.
- **Filtro por paciente:** si se envía `patient_id`, se comprueba el acceso; un
  paciente existente fuera de alcance devuelve `403` y uno inexistente `404`
  (no un listado vacío).
- **Creación:** cualquier rol con acceso. El terapeuta es el usuario
  autenticado para `therapist`, el tutor para `assistant` y, para `admin`, el
  `therapist_id` indicado (validado como terapeuta activo), `null` explícito o
  el responsable actual del paciente si se omite. Enviar `therapist_id` desde
  otros roles se ignora, igual que en sesiones.
- **Edición (`PUT`/`PATCH`):** actualización parcial con al menos un campo;
  ambos verbos comparten semántica. Solo `admin` puede reasignar
  `therapist_id`; los demás roles pueden enviar el valor actual, pero cualquier
  cambio devuelve `403`. Cambiar `patient_id` exige acceso al paciente nuevo.
- **Validación resultante:** en cada escritura se valida el intervalo final
  (`end_datetime` estrictamente posterior a `start_datetime`) y el color.
- **Solapamiento:** para el mismo `therapist_id`, una cita activa
  (`pending`, `confirmed` o `completed`) no puede cruzar el intervalo
  `[start, end)` de otra cita activa. Se usa `start < otro_fin AND end >
  otro_inicio`, de modo que citas contiguas no chocan. Las citas `cancelled` y
  `no_show` no bloquean ni se comprueban. `409` con
  `details: [{ "conflict_id": <id> }]`.
- **Borrado:** solo el responsable de la cita, el responsable actual del
  paciente o `admin`. Un asistente no borra citas de su tutor.
- **Ruta anidada:** `GET /api/patients/:patientId/appointments` exige el
  permiso del paciente (`403` fuera de alcance, `404` inexistente) y aplica
  además el alcance clínico en la consulta.

## 4. Transiciones de estado

`PATCH /api/appointments/:id/status` recibe `{ "status": "..." }` y aplica la
tabla del contrato:

| Desde | Hacia |
|---|---|
| `pending` | `confirmed`, `cancelled`, `no_show` |
| `confirmed` | `completed`, `cancelled`, `no_show` |
| `completed` | (terminal) |
| `cancelled` | `pending` |
| `no_show` | `pending` |

Cualquier otra combinación, incluido repetir el mismo estado, devuelve `400`
con `details[].path = "status"`. La transición no vuelve a validar
solapamiento: el contrato solo define aquí las transiciones y sus errores
`400/403/404`.

## 5. Fechas y zona horaria

`start_datetime` y `end_datetime` se envían como ISO 8601 con zona (`Z` o
`±hh:mm`) y se normalizan a UTC. Para los filtros:

- `startDate` es el límite inferior inclusivo sobre `start_datetime`;
- `endDate` también se compara sobre `start_datetime`; si es una fecha
  `YYYY-MM-DD`, se expande hasta el último milisegundo del día en
  `CLINIC_TIMEZONE` (por defecto `America/Mexico_City`);
- un rango invertido devuelve `400`.

La conversión de fechas vive en `functions/lib/time.ts` y usa
`Intl.DateTimeFormat`, por lo que el horario de verano no requiere tablas ni
dependencias externas.

## 6. Verificación

Se ejecutaron 98 comprobaciones HTTP con `wrangler pages dev` sobre D1 local y
los datos sintéticos de la Fase 2:

- listados por rol (admin, terapeuta, asistente con tutor y asistente sin
  tutor `403`), orden y envoltorio de paginación;
- filtros por paciente, terapeuta, estado y rango de fechas (fecha sin hora e
  ISO), rango invertido, fecha inválida, límites y paginación;
- lectura individual con distinción `403`/`404`, id inválido y ausencia de
  campos sensibles;
- creación con terapeuta por defecto según rol, elección por `admin`, color
  corto, estado por defecto, notas nulas y validaciones de título, paciente,
  intervalo, zona horaria y color;
- solapamiento en creación y edición (`409` con `conflict_id`), citas
  contiguas permitidas, mismo horario con terapeutas distintos permitido y
  citas canceladas que no bloquean;
- `PUT`/`PATCH`: edición parcial, cuerpo vacío, reasignación de terapeuta solo
  por `admin`, cambio de paciente y rechazo por paciente fuera de alcance;
- transiciones válidas e inválidas de estado, estado inexistente y cita ajena
  (`403`);
- borrado por responsable y `admin`, rechazo de asistente sobre cita del tutor,
  doble borrado `404`;
- ruta anidada con filtros, paginación, paciente ajeno (`403`), inexistente
  (`404`) y asistente sin tutor (`403`).

Al finalizar se recargaron los datos sintéticos y `npm run db:verify:local`
confirmó `foreign_key_check: OK` con los conteos originales (7 citas). Las
pruebas permanentes de integración se añaden en la Fase 13.
