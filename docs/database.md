# Base de datos D1 — Allport

El contrato HTTP define campos y comportamiento (`docs/api-contract.md`). Esta guía resume el esquema D1, las relaciones y los flujos locales.

## 1. Migraciones

Las migraciones viven en `functions/db/migrations/` y se aplican en orden:

| Migración | Contenido |
|---|---|
| `0001`–`0003` | Esquema inicial, índices, restricciones y triggers. |
| `0004` | Sesiones de autenticación. |
| `0005`–`0006` | Cola de limpieza R2 y archivado de pacientes. |
| `0007`–`0009` | Auditoría de pacientes, objetivos terapéuticos y frecuencia de sesiones. |
| `0010`–`0011` | Plantillas de sesión y notas de traspaso. |
| `0012`–`0013` | Series de citas recurrentes e índices analíticos. |
| `0014` | Bitácora global de actividad. |

Comandos:

```bash
npm run db:migrate:local
npm run db:migrate:remote
npm run db:migrate:staging
npm run db:migrate:production
```

Las migraciones son acumulativas: una migración ya aplicada no se edita. Los
cambios posteriores se añaden en un archivo nuevo con el número
consecutivo al último aplicado. Así, todos los entornos reciben los mismos
pasos en orden. El esquema actual requiere todas las migraciones disponibles.

Las migraciones se aplican en orden sobre D1. En desarrollo, el seed genera
datos sintéticos.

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
| `notifications` | Recordatorios y avisos | `sender_id`, `recipient_id → users.id` |
| `activity_audit_log` | Bitácora global de acciones | `actor_id → users.id`; referencias a entidades sin FK |

Campos de control:

- `created_at` y `updated_at` son ISO 8601 UTC (`YYYY-MM-DDTHH:MM:SS.sssZ`).
- Los triggers actualizan `updated_at` en usuarios, pacientes, sesiones, citas,
  notas rápidas, archivos, notificaciones, objetivos y series de citas. Otras
  tablas no tienen ese campo o trigger.
- Los IDs son enteros positivos con `AUTOINCREMENT`.
- Los correos de usuario son únicos sin distinguir mayúsculas (`COLLATE NOCASE`).
- `auth_sessions` guarda solo el hash SHA-256 del token de sesión, nunca el token
  en claro; una sesión caducada o revocada no autentica.
- Los binarios no se guardan en D1: `patient_files.object_key` apunta a un objeto
  privado de R2 con una clave no predecible.

Restricciones destacadas:

- `users.role` solo admite `admin`, `therapist` o `assistant`.
- Solo un asistente puede tener `tutor_id`.
- Un usuario no puede ser su propio tutor.
- Al asignar un tutor o conceder un acceso compartido, los triggers validan que
  el destino sea un terapeuta activo.
- El terapeuta responsable no puede tener un acceso compartido consigo mismo.
- `patients.status` está limitado a `active` o `archived`; el borrado directo
  se sustituye por el archivado y la purga explícita desde la papelera.
- `appointments.status` está limitado a `pending`, `confirmed`, `completed`,
  `cancelled` y `no_show`.
- `appointments.end_datetime` debe ser posterior a `start_datetime`.
- `notifications.is_read` y `read_at` deben ser coherentes.
- Los tamaños de texto respetan los máximos del contrato; los archivos no
  superan 25 MiB.

## 3. Reglas de borrado

| Al eliminar | Efecto |
|---|---|
| Usuario tutor | Los asistentes quedan con `tutor_id = NULL`. Un asistente sin tutor no accede a datos clínicos. |
| Paciente | Se eliminan en cascada sus sesiones, citas, notas, metadatos, accesos, `patient_audit_log` y `patient_transfers`. `activity_audit_log` no tiene FK al paciente y conserva sus registros. Los objetos R2 se eliminan antes de confirmar el borrado D1. |
| Terapeuta responsable | Bloqueado (`RESTRICT`): primero hay que transferir sus pacientes. |
| Terapeuta con acceso compartido | Su fila en `patient_shares` se elimina en cascada; la auditoría histórica se conserva con referencias `NULL` si el usuario ya no existe. |
| Autor/emisor de un registro | Las referencias históricas (`therapist_id`, `uploaded_by_id`, `granted_by`, actores de auditoría) pasan a `NULL` para conservar el dato clínico. |
| Notificación | Solo desaparece para sus participantes; al eliminar una cuenta se eliminan sus notificaciones en cascada. |
| Sesión de autenticación | Se elimina en cascada al borrar al usuario; también puede revocarse explícitamente al cerrar sesión o cambiar la contraseña. |

Consecuencias:

- No quedan filas clínicas huérfanas: las FK y los triggers impiden referencias
  inválidas.
- Borrar un paciente es la única operación que arrastra datos clínicos; está
  reservada a `admin` en el contrato.
- `patient_audit_log` y `patient_transfers` se eliminan con el paciente.
  `activity_audit_log` se conserva porque no tiene FK al paciente. La política
  de retención de auditoría debe definirse antes de producción.

## 4. Acceso a D1 desde Pages Functions

Toda consulta pasa por `functions/lib/db.ts`:

```ts
import { getDatabase } from '../../lib/db';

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

- `first`, `all` y `run` enlazan siempre los valores con `bind`.
- `batch` agrupa sentencias en la transacción implícita de D1.
- `transaction` es un alias semántico de `batch` para cambios atómicos.
- No se interpola SQL con datos de usuario.
- Los módulos de servicios de fases posteriores deben recibir `Database`, no el
  binding crudo, salvo para operaciones específicas.

## 5. Datos sintéticos de desarrollo

```bash
npm run db:seed:local
npm run db:verify:local
```

`db:seed:local`:

1. aplica las migraciones locales;
2. reemplaza los datos de desarrollo de las tablas principales. No vacía
   `activity_audit_log`;
3. crea usuarios `admin`, `therapist`, `assistant` con tutor y `assistant` sin
   tutor;
4. crea pacientes propios, compartidos y transferidos, sesiones, citas, notas,
   metadatos de archivos, auditoría y notificaciones;
5. por defecto genera una contraseña aleatoria por usuario y la muestra solo
   en esa ejecución. En pruebas puede usarse `ALLPORT_SEED_PASSWORD`. No
   guarda contraseñas ni hashes en el repositorio;
6. ejecuta `PRAGMA foreign_key_check` y muestra los conteos.

El seed se niega a ejecutarse con `--remote` o `--env`: nunca toca staging ni
producción.

`db:verify:local` comprueba `foreign_key_check` y muestra conteos de tablas
seleccionadas; úsalo localmente. La opción remota no coincide con staging en
Wrangler: sus recursos están bajo `preview`, pero el script deriva el nombre
de la base del valor `--env`. No uses esa combinación en staging hasta
alinearla.


## 6. Alta segura del primer administrador

No existe contraseña por defecto ni credenciales en el repositorio.

```bash
npm run db:create-admin
npm run db:create-admin -- --remote
npm run db:create-admin -- --env production --remote
```

- Aplica las migraciones pendientes antes de insertar.
- Pide correo, nombre y contraseña de forma interactiva. La contraseña no se
  muestra en pantalla cuando hay terminal.
- Exige 12–128 caracteres, una mayúscula y un dígito.
- Guarda `pbkdf2_sha256$100000$<salt>$<hash>` calculado con PBKDF2-SHA-256.
- Se niega a crear otro administrador si ya existe uno activo, salvo `--force`
  para una cuenta de emergencia.
- En remoto exige confirmar el nombre del entorno.
- **Staging:** hay una discrepancia que debe resolverse antes de usar el
  script. `wrangler.jsonc` define la D1 `allport-db-staging` bajo `preview`,
  mientras el script forma el nombre de la base con `--env`. No ejecutes
  `--env staging` hasta alinear ambas configuraciones.
- Para automatización admite `ALLPORT_ADMIN_EMAIL`, `ALLPORT_ADMIN_NAME` y
  `ALLPORT_ADMIN_PASSWORD`; la contraseña no se imprime ni se escribe en SQL
  más allá del archivo temporal que se elimina al terminar.
