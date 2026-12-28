# Base de datos D1 — Allport

El contrato HTTP define campos y comportamiento en [`api-contract.md`](api-contract.md). Esta guía resume el esquema D1, las relaciones y los flujos locales.

## 1. Migraciones

Las migraciones están en `functions/db/migrations/` y se aplican en orden. `0001_initial_schema.sql` crea directamente el esquema actual para bases nuevas, incluidos índices, restricciones y triggers.

Comandos:

```bash
npm run db:migrate:local
npm run db:migrate:remote
npm run db:migrate:staging
npm run db:migrate:production
```

El esquema inicial consolida las migraciones `0001` a `0016`. Las bases que ya aplicaron esas migraciones conservan su historial en `d1_migrations` y omiten `0001`. Esta consolidación presupone que las bases existentes ya están actualizadas. Para cambios futuros, añadir migraciones desde `0017` y mantenerlas intactas una vez aplicadas. En desarrollo, el seed genera datos sintéticos.

## 2. Modelo de tablas

| Tabla | Propósito | Relaciones principales |
|---|---|---|
| `users` | Cuentas, rol y tutor de asistentes | `tutor_id → users.id` |
| `auth_sessions` | Sesiones de autenticación vigentes y revocadas | `user_id → users.id` |
| `patients` | Paciente y terapeuta responsable | `therapist_id → users.id` |
| `patient_shares` | Accesos compartidos vigentes | `patient_id → patients.id`, `therapist_id → users.id`, `granted_by → users.id` |
| `patient_transfers` | Auditoría de compartir, revocar y transferir; incluye `handover_notes` opcional en transferencias | `patient_id → patients.id`, actores → `users.id` |
| `sessions` | Notas clínicas SOAP | `patient_id → patients.id`, `therapist_id → users.id` |
| `appointments` | Citas y estados | `patient_id → patients.id`, `therapist_id → users.id` |
| `quick_notes` | Notas rápidas por paciente | `patient_id → patients.id`, `created_by_id → users.id` |
| `patient_files` | Metadatos de archivos clínicos | `patient_id → patients.id`, `uploaded_by_id → users.id` |
| `patient_audit_log` | Cambios del expediente por paciente | `patient_id → patients.id`, `user_id → users.id` |
| `therapeutic_goals` | Objetivos terapéuticos | `patient_id → patients.id`, `created_by_id → users.id` |
| `session_templates` | Plantillas SOAP por usuario | `user_id → users.id` |
| `appointment_series` | Reglas de citas recurrentes | `patient_id → patients.id`, `therapist_id → users.id` |
| `file_cleanup_queue` | Claves R2 huérfanas pendientes de borrado | Sin FK: el objeto puede no existir en D1 |
| `notifications` | Notificaciones | `sender_id`, `recipient_id → users.id` |
| `user_contacts` | Contactos guardados por usuario | `user_id`, `contact_id → users.id` |
| `activity_audit_log` | Bitácora global de acciones | `actor_id → users.id`; referencias a entidades sin FK |

Campos y restricciones destacadas:

- `created_at` y `updated_at` son ISO 8601 UTC. Los triggers renuevan `updated_at` en usuarios, pacientes, sesiones, citas, notas rápidas, archivos, notificaciones, objetivos y series de citas.
- Los IDs son enteros positivos con `AUTOINCREMENT`; los correos de usuario son únicos sin distinguir mayúsculas (`COLLATE NOCASE`).
- `auth_sessions` guarda solo el hash SHA-256 del token; una sesión caducada o revocada no autentica. Los binarios viven en R2 privado y `patient_files.object_key` apunta a una clave no predecible.
- `users.role` admite `admin`, `therapist` o `assistant`; solo un asistente puede tener `tutor_id` y un usuario no puede ser su propio tutor. Los triggers exigen que el tutor o destino de un acceso compartido sea un terapeuta activo y distinto del responsable.
- `patients.status` es `active` o `archived`; el borrado directo se sustituye por archivado y purga explícita desde la papelera.
- `appointments.status` está limitado a `pending`, `confirmed`, `completed`, `cancelled` y `no_show`, y `end_datetime` debe ser posterior a `start_datetime`.
- `notifications.is_read` y `read_at` deben ser coherentes. Los tamaños de texto respetan los máximos del contrato y los archivos no superan 25 MiB.

## 3. Reglas de borrado

| Al eliminar | Efecto |
|---|---|
| Usuario tutor | Los asistentes quedan con `tutor_id = NULL`; sin tutor no acceden a datos clínicos. |
| Paciente | Se eliminan en cascada sus sesiones, citas, notas, metadatos, accesos, `patient_audit_log` y `patient_transfers`. `activity_audit_log` no tiene FK al paciente y conserva sus registros. Los objetos R2 se eliminan antes de confirmar el borrado D1. |
| Terapeuta responsable | Bloqueado (`RESTRICT`): primero hay que transferir sus pacientes. |
| Terapeuta con acceso compartido | Su fila en `patient_shares` se elimina en cascada; la auditoría histórica conserva referencias `NULL` si el usuario ya no existe. |
| Autor/emisor de un registro | Las referencias históricas (`therapist_id`, `uploaded_by_id`, `granted_by`, actores de auditoría) pasan a `NULL` para conservar el dato clínico. |
| Notificación | Solo desaparece para sus participantes; al eliminar una cuenta se eliminan sus notificaciones en cascada. |
| Sesión de autenticación | Se elimina en cascada al borrar al usuario; también se revoca al cerrar sesión o cambiar la contraseña. |

Las FK y los triggers impiden referencias inválidas. Borrar un paciente es la única operación que arrastra datos clínicos y está reservada a `admin`. La retención de `activity_audit_log` debe definirse antes de producción.

## 4. Acceso a D1 desde Pages Functions

Toda consulta pasa por `functions/lib/db.ts`:

```ts
const db = getDatabase(env);
const patient = await db.first<PatientRow>(
  'SELECT * FROM patients WHERE id = ?',
  [id],
);
const rows = await db.all<PatientRow>(
  'SELECT * FROM patients WHERE therapist_id = ? ORDER BY id LIMIT ? OFFSET ?',
  [userId, limit, offset],
);
```

- `first`, `all` y `run` enlazan valores con `bind`; nunca se interpola SQL con datos de usuario.
- `batch` agrupa sentencias en la transacción implícita de D1; `transaction` es un alias semántico para cambios atómicos.
- Los módulos de servicio deben recibir `Database`, no el binding crudo, salvo para operaciones específicas.

## 5. Datos sintéticos de desarrollo

```bash
npm run db:seed:local
npm run db:verify:local
```

`db:seed:local` aplica las migraciones locales, reemplaza los datos de desarrollo de las tablas principales (sin vaciar `activity_audit_log`) y crea usuarios (`admin`, `therapist`, `assistant` con tutor y `assistant` sin tutor), pacientes propios/compartidos/transferidos, sesiones, citas, notas, metadatos de archivos, auditoría y notificaciones. Por defecto genera una contraseña aleatoria por usuario y la muestra solo en esa ejecución; en pruebas admite `ALLPORT_SEED_PASSWORD`. No guarda contraseñas ni hashes y se niega a ejecutarse con `--remote` o `--env`: nunca toca staging ni producción.

`db:verify:local` comprueba `foreign_key_check` y muestra conteos de tablas seleccionadas.

La migración de staging usa el entorno `preview` de Wrangler. Verificar la configuración del destino antes de ejecutar operaciones remotas.

## 6. Alta segura del primer administrador

No existe contraseña por defecto ni credenciales en el repositorio.

```bash
npm run db:create-admin
```

- Aplica las migraciones pendientes antes de insertar y pide correo, nombre y contraseña de forma interactiva (sin mostrar la contraseña en terminal).
- Exige 12–128 caracteres, una mayúscula y un dígito, y guarda el hash PBKDF2-SHA-256.
- Si ya existe un administrador activo, el script se detiene por defecto.
- Para operaciones remotas, verificar el destino y gestionar las credenciales mediante la configuración segura del entorno. La contraseña no se imprime.
