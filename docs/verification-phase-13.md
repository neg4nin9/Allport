# Verificación del contrato y calidad — Fase 13

Este documento cierra la revisión de cobertura de la Fase 13: relaciona cada
sección del contrato (`docs/api-contract.md`) con su verificación automatizada
o, cuando el entorno aún no existe, con una comprobación manual documentada.

## 1. Cómo ejecutar la verificación

```bash
npm test
```

El comando encadena dos suites:

| Suite | Archivo | Qué cubre |
| --- | --- | --- |
| Fallos R2/D1 | `scripts/test-file-failures.mjs` | Ramas de consistencia del contrato §9.11 mediante dobles de `Database` y `FILES`. |
| Integración HTTP | `scripts/test-api.mjs` | Todos los endpoints reales sobre `wrangler pages dev`, D1 local aislado y R2 local. |

La suite HTTP:

1. elimina y recrea `.wrangler/state-phase13`;
2. aplica las migraciones `0001`–`0005` desde cero y comprueba el esquema;
3. carga el seed sintético con una contraseña efímera
   (`ALLPORT_SEED_PASSWORD`) que no se guarda en el repositorio;
4. arranca `wrangler pages dev` en el puerto 8791;
5. recorre los endpoints con los seis usuarios del seed;
6. verifica la integridad referencial final y restaura los conteos iniciales.

Opciones útiles:

```bash
npm run test:api -- --keep-state   # conserva .wrangler/state-phase13
npm run test:api -- --port 8795    # usa otro puerto
npm run test:files                 # solo fallos parciales R2/D1
```

Resultado esperado: **67 comprobaciones HTTP y 9 comprobaciones unitarias
correctas**.

## 2. Matriz de cobertura del contrato

### §1 Convenciones generales

| Requisito | Verificación |
| --- | --- |
| §1.2 Fechas ISO y zona clínica | Dashboard compara `todayAppointments` con el filtro `startDate/endDate` de la zona `America/Mexico_City`; sesiones y citas prueban rangos de fecha. |
| §1.3 Envoltorios de éxito | Listados `{data,total,limit,offset}`, `201` al crear, `{message,id}` al borrar y objetos individuales en la raíz. |
| §1.4 Errores homogéneos | Todos los errores comprueban `error`, `message`, `request_id` y ausencia de trazas/SQL. |
| §1.5 Códigos HTTP | Se cubren `200`, `201`, `400`, `401`, `403`, `404`, `409`, `413`, `415` y `429`; `503` en la suite de fallos R2/D1. |
| §1.6 Paginación, orden y búsqueda | Usuarios, pacientes, sesiones, citas, notas, archivos, notificaciones y listados anidados; límites `0` e inválidos; búsqueda con `%` escapado. |
| §1.7 Request ID y cabeceras | `X-Request-Id` válido conservado, inválido reemplazado, `nosniff`, `no-referrer` y `Cache-Control: no-store`. |
| §1.8 Sesión y cookies | Login de los seis roles, `HttpOnly`, `Path=/`, `SameSite`, `Max-Age`, logout y revocación. |

### §2 Roles y autorización

| Regla | Verificación |
| --- | --- |
| Admin ve todos los datos | Pacientes, sesiones, citas, notas, archivos, notificaciones y dashboard. |
| Terapeuta ve propios y compartidos | Matriz de pacientes 1–6, sesiones, citas, notas y archivos. |
| Asistente usa el alcance de su tutor | Andrea (tutor Laura) ve los mismos pacientes que Laura; puede crear pacientes, citas, notas y archivos. |
| Asistente sin tutor recibe 403 | Bruno recibe 403 en pacientes, sesiones, citas, notas, archivos, dashboard y usuarios. |
| Compartido no administra | Un terapeuta con acceso compartido no comparte, revoca, transfiere ni borra datos ajenos. |
| Forma pública de usuario | Nunca se expone `password_hash`; las notificaciones no exponen correo ni tutor de los destinatarios. |

### §3 Salud

| Endpoint | Verificación |
| --- | --- |
| `GET /api/health` | `200`, `status: ok`, entorno `development`, bindings `DB` y `FILES`, cabeceras comunes. |

### §4 Autenticación y usuarios

| Endpoint | Verificación |
| --- | --- |
| `POST /api/auth/login` | Credenciales válidas e inválidas, correo inexistente, validación, cookie y bloqueo `429` tras cinco fallos por IP+correo. |
| `POST /api/auth/logout` | Revoca la sesión, borra la cookie, es idempotente y no filtra datos. |
| `GET /api/auth/me` | Sesión válida, sesión ausente/revocada y forma pública. |
| `GET /api/users` | Solo admin, búsqueda, filtro por rol, paginación, límites inválidos, orden por nombre. |
| `GET /api/users/:id` | Existente, inexistente (`404`) e id inválido (`400`). |
| `POST /api/users` | Alta `201`, duplicado `409`, contraseña débil, tutor en rol incorrecto, tutor no terapeuta. |
| `PUT /api/users/:id` | Edición, cambio de rol, limpieza/asignación de tutor, duplicado `409`, cuerpo vacío, inexistente. |
| `PUT /api/users/:id/password` | Cambio propio, contraseña actual incorrecta, confirmación distinta, política, reset administrativo y revocación de las demás sesiones. |
| `DELETE /api/users/:id` | Autoborrado `400`, terapeuta con pacientes `409`, inexistente `404`, borrado válido; el tutor borrado deja al asistente sin tutor. |

### §5 Pacientes y accesos

| Endpoint | Verificación |
| --- | --- |
| `GET /api/patients` | Totales por rol, orden determinista, búsqueda escapada, paginación, filtro `therapist_id` solo admin. |
| `GET /api/patients/:id` | Matriz completa de acceso, `403`, `404` e id inválido. |
| `POST /api/patients` | Asignación por rol (admin elige, terapeuta se asigna, asistente usa tutor), fecha futura, correo inválido, campos obligatorios, asistente sin tutor. |
| `PUT /api/patients/:id` | Edición, `therapist_id` no modificable, fecha futura, cuerpo vacío, fuera de alcance, inexistente. |
| `DELETE /api/patients/:id` | Solo admin; borrado válido y segundo borrado `404`. |
| `GET /api/patients/:id/sharing` | Responsable, compartido, asistente del tutor, admin, sin acceso, sin tutor, inexistente. |
| `POST /api/patients/:id/share` | Alta `201` con auditoría, duplicado `409`, compartir con responsable/asistente `400`, compartido sin ser responsable `403`. |
| `DELETE /api/patients/:id/share/:therapistId` | Revocación, pérdida inmediata de acceso, segunda revocación `404`, compartido sin permiso `403`. |
| `POST /api/patients/:id/transfer` | Transferencia con auditoría, acceso anterior revocado, nuevo acceso, mismo responsable `400`, asistente `400`, antiguo responsable `403`, devolución. |

### §6 Sesiones clínicas (SOAP)

| Endpoint | Verificación |
| --- | --- |
| `GET /api/sessions` | Totales por rol, filtros por paciente/terapeuta, ventanas de fecha, rango inválido, paciente fuera de alcance `403`, inexistente `404`, límite inválido. |
| `GET /api/sessions/:id` | Acceso al paciente, paciente ajeno `403`, inexistente, id inválido. |
| `POST /api/sessions` | Autor, `therapist_id` ignorado para terapeutas y elegido por admin, SOAP, fecha futura por rol, nota larga, paciente ajeno/inexistente, asistente sin tutor. |
| `PUT /api/sessions/:id` | Autor, responsable, campos inmutables, cuerpo vacío, fecha futura, inexistente, compartido no edita sesión ajena `403`. |
| `DELETE /api/sessions/:id` | Autor, responsable, admin, compartido sin permiso `403`, inexistente. |
| `GET /api/patients/:patientId/sessions` | Listado anidado, paciente ajeno `403`, inexistente, límite inválido. |

### §7 Citas y agenda

| Endpoint | Verificación |
| --- | --- |
| `GET /api/appointments` | Totales por rol, filtros por paciente/estado/terapeuta, ventanas de fecha, rango y estado inválidos, paciente ajeno/inexistente, límite inválido. |
| `GET /api/appointments/:id` | Acceso, paciente ajeno `403`, inexistente, id inválido. |
| `POST /api/appointments` | Creación, estado por defecto, solapamiento `409` con `conflict_id`, intervalo semiabierto (adyacente permitido), otro terapeuta a la misma hora, asistente usa tutor, intervalo/color/estado inválidos, paciente ajeno/inexistente, asistente sin tutor. |
| `PUT/PATCH /api/appointments/:id` | Edición parcial, reasignación solo admin, solapamiento al editar, exclusión de la propia cita, intervalo inválido, cuerpo vacío, inexistente. |
| `PATCH /api/appointments/:id/status` | Todas las transiciones permitidas, estado terminal `completed`, estado inválido, inexistente. |
| `DELETE /api/appointments/:id` | Autor, responsable, admin, compartido sin permiso `403`, cita completada, inexistente. |
| `GET /api/patients/:patientId/appointments` | Listado anidado, paciente ajeno `403`, inexistente, estado inválido. |

### §8 Notas rápidas

| Endpoint | Verificación |
| --- | --- |
| `GET /api/quick-notes` | Totales por rol, filtros por paciente/categoría, búsqueda y `%` escapado, paciente ajeno/inexistente, límite inválido. |
| `GET /api/quick-notes/:id` | Acceso, paciente ajeno `403`, inexistente, id inválido. |
| `POST /api/quick-notes` | Categoría por defecto, paciente ajeno/inexistente, contenido vacío, asistente sin tutor. |
| `PUT/PATCH /api/quick-notes/:id` | Edición de contenido y categoría, cuerpo vacío, inexistente, paciente ajeno `403`. |
| `DELETE /api/quick-notes/:id` | Borrado, paciente ajeno `403`, inexistente. |
| `GET /api/patients/:patientId/quick-notes` | Listado anidado, paciente ajeno `403`, inexistente. |
| `POST /api/patients/:patientId/quick-notes` | Alta anidada, `patient_id` discrepante `400`. |

### §9 Archivos clínicos (R2)

| Endpoint / regla | Verificación |
| --- | --- |
| `GET /api/files` | Totales por rol, `filename` solo admin, búsqueda, filtro por paciente, paciente ajeno/inexistente, límite inválido. |
| `GET /api/files/patient/:patientId` | Alias del listado por paciente, búsqueda, límite por defecto, `403`, `404`, id y límite inválidos. |
| `GET /api/files/:id` | Metadatos, `object_key` solo admin, paciente ajeno `403`, inexistente, id inválido. |
| `GET /api/files/:id/download` | Ciclo R2 completo, cuerpo íntegro, `Content-Disposition` con `filename*`, `Content-Length`, CSP `sandbox`, `Cache-Control: private, no-store`, objeto R2 ausente `404`. |
| `POST /api/files/upload` | Alta `201`, clave `patients/{id}/{uuid}` sin extensión, tamaño/MIME, campo obligatorio, `patient_id` inválido, extensión bloqueada `415`, MIME discordante `415`, no multipart `415`, más de 25 MiB `413`, paciente ajeno `403`/inexistente `404`, asistente sin tutor. |
| `DELETE /api/files/:id` | Autor, compartido sin permiso `403`, borrado de R2+D1, metadatos y descarga posteriores `404`, inexistente. |
| `POST /api/patients/:patientId/files` | Alta anidada, `patient_id` discrepante `400`. |
| `GET /api/patients/:patientId/files` | Listado anidado, paciente ajeno `403`, inexistente, límite inválido. |
| §9.11 Consistencia R2/D1 | Suite `test:files`: fallo de R2 al guardar, fallo de D1 tras guardar, fallo simultáneo de D1 y limpieza (cola `d1_insert_failed`), fila D1 ausente, borrado R2 fallido `503` sin tocar D1, borrado correcto R2→D1. |

### §10 Notificaciones y recordatorios

| Endpoint | Verificación |
| --- | --- |
| `GET /api/notifications/recipients` | Cualquier autenticado, orden por rol, solo campos públicos, sin sesión `401`. |
| `GET /api/notifications` | Bandejas `received/sent/all` por rol, `unreadOnly`, tipo, `daysAhead`, `scope` inválido, límite inválido, sin sesión. |
| `GET /api/notifications/:id` | Emisor, destinatario, tercero `404`, admin no participante `404`, inexistente, id inválido. |
| `POST /api/notifications` | Emisor autenticado (incluido asistente sin tutor), mensaje vacío normalizado a `null`, destinatario inválido, campos obligatorios, fecha inválida, `lead_days` inválido. |
| `PUT/PATCH /api/notifications/:id` | Emisor edita contenido, destinatario marca leída por PUT, emisor no marca leída `403`, cuerpo vacío, tercero `404`. |
| `PATCH /api/notifications/:id/read` | Destinatario, idempotencia, emisor `403`, tercero `404`. |
| `DELETE /api/notifications/:id` | Emisor y destinatario, tercero `404`, inexistente. |

### §11 Dashboard

| Endpoint | Verificación |
| --- | --- |
| `GET /api/dashboard/stats` | Totales por rol contrastados con los listados reales, `recentPatients` calculado con la ventana de 7×24 h, `todayAppointments` y `pendingAppointments` numéricos, asistente sin tutor `403`, sin sesión `401`. |
| `GET /api/dashboard/today-appointments` | Longitud coincide con el contador, orden cronológico, `patient_name`, contraste con `GET /api/appointments` para el día clínico, asistente sin tutor `403`. |

### §12–§14 Seguridad transversal, retención y errores

| Requisito | Verificación |
| --- | --- |
| §12.1 Límites de cuerpo | JSON malformado `400`, `Content-Type` incorrecto `415`, cuerpo superior a 1 MiB `413`, archivo superior a 25 MiB `413`. |
| §12.2 CORS | Sin `Access-Control-Allow-Origin` por defecto ante un origen no permitido. |
| §12.3 Logs y §12.4 secretos | Las respuestas no contienen hashes, cookies, trazas ni SQL; los errores internos solo exponen el envoltorio y `request_id`. |
| §13 Retención y borrado | Cubierto por diseño en `docs/operations.md` y `docs/database.md` (verificación manual operativa, no automatizable sin un entorno desplegado). |
| §14 Ejemplos de error | `401`, `403` de asistente sin tutor, `400` de validación y `409` de solapamiento se reproducen con los mismos envoltorios. |

## 3. Recorrido manual en staging

> **Estado:** pendiente. El proyecto de Cloudflare Pages y los recursos D1/R2 de
> staging se crean en la Fase 14; a fecha de esta verificación no existen
> (`wrangler pages project list` solo muestra otro proyecto). Hasta entonces no
> es posible ejecutar el recorrido en un entorno desplegado sin adelantar la
> Fase 14.

Cuando exista staging, ejecutar este checklist con datos sintéticos (nunca
datos reales):

### 3.1 Preparación

- [ ] Confirmar `APP_ENV=staging`, `CLINIC_TIMEZONE=America/Mexico_City` y
      `CORS_ORIGINS` en el proyecto de staging.
- [ ] Aplicar migraciones con `npm run db:migrate:staging`.
- [ ] Cargar un seed sintético de staging con contraseñas efímeras.
- [ ] Comprobar que no hay credenciales ni datos clínicos en logs.

### 3.2 Salud y autenticación

- [ ] `GET /api/health` responde `200`, bindings `DB`/`FILES` y entorno
      `staging`.
- [ ] Login de admin, terapeuta, asistente con tutor y asistente sin tutor.
- [ ] Cookie `HttpOnly`, `Secure`, `SameSite=Strict` y sin datos de sesión en
      el cuerpo.
- [ ] Logout revoca la sesión; reutilizar la cookie devuelve `401`.
- [ ] Seis intentos fallidos de login desde la misma IP y correo devuelven
      `429` (una sola instancia de staging).

### 3.3 Autorización y datos clínicos

- [ ] Repetir la matriz de acceso de pacientes con los cuatro perfiles.
- [ ] Verificar `403` para asistente sin tutor en todos los recursos clínicos.
- [ ] Compartir un paciente, comprobar acceso del destinatario, revocar y
      comprobar `403`.
- [ ] Transferir un paciente, comprobar pérdida de acceso del anterior
      responsable y acceso del nuevo.
- [ ] Revisar la auditoría de compartición, revocación y transferencia.
- [ ] Crear y editar sesión SOAP, cita, nota rápida y notificación.
- [ ] Comprobar listados anidados y paginación con `limit`/`offset`.
- [ ] Comprobar ventanas de fecha de sesiones, citas y notificaciones.
- [ ] Verificar el dashboard contra los listados del mismo usuario.

### 3.4 Archivos R2

- [ ] Subir PDF, JPG, PNG, WEBP, DOC, DOCX y TXT; comprobar `201`.
- [ ] Rechazar `.exe`, MIME discordante y archivo mayor de 25 MiB.
- [ ] Descargar un archivo y comprobar cuerpo, nombre, CSP `sandbox` y
      `Cache-Control: private, no-store`.
- [ ] Borrar el archivo y comprobar `404` en metadatos y descarga.
- [ ] Comprobar que la clave R2 solo se expone al admin.

### 3.5 Operación

- [ ] Revisar `X-Request-Id` en respuestas correctas y de error.
- [ ] Confirmar ausencia de trazas, SQL y secretos en respuestas y logs.
- [ ] Comprobar retención/borrado según `docs/operations.md`.
- [ ] Registrar fecha, entorno, usuario ejecutor y resultado de cada bloque.

## 4. Hallazgos corregidos durante la Fase 13

| Hallazgo | Corrección |
| --- | --- |
| `POST /api/notifications` devolvía `500` cuando `message` era `''` o se omitía, porque el validador producía `undefined` y D1 no acepta ese tipo. | `functions/api/notifications/index.ts` normaliza cualquier mensaje vacío/ausente a `null`. |
| El seed no permitía un estado aislado ni una contraseña efímera para pruebas. | `scripts/seed-dev.mjs` acepta `--persist-to` y `ALLPORT_SEED_PASSWORD`; sigue rechazando `--remote` y `--env`. |
| Los helpers D1 no aceptaban `--persist-to`. | `scripts/lib/wrangler.mjs` lo propaga en consultas, ejecución de archivos y migraciones. |
| `PRAGMA integrity_check` no está autorizado por `wrangler d1 execute --local`. | La suite verifica el número de tablas del esquema, `d1_migrations`, `foreign_key_check` y los conteos finales. |

## 5. Limitaciones conocidas

- El rate limit de login es en memoria por instancia. Las pruebas lo verifican
  en una sola instancia; en producción multi-instancia el límite efectivo es
  `N × 5`. Está documentado en `functions/lib/rate-limit.ts` y
  `docs/operations.md`.
- Los enlaces de descarga usan `Content-Length`; el proxy de desarrollo de
  Wrangler comprime si el cliente anuncia gzip y sustituye esa cabecera por
  `Transfer-Encoding`. La prueba solicita `Accept-Encoding: identity` para
  verificar la cabecera del contrato.
- La retención, backups y restauración son comprobaciones operativas manuales
  sobre un entorno desplegado (`docs/operations.md`).
