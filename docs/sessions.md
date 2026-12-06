# Sesiones clínicas (SOAP) — Allport

Documento de la Fase 6. El contrato HTTP normativo sigue siendo
[`api-contract.md`](api-contract.md), secciones 1.2, 2 y 6.

## 1. Módulos

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/sessions.ts` | Consulta, listado con alcance clínico y autorización de edición/borrado. |
| `functions/lib/time.ts` | Zona horaria de la clínica y conversión de fechas sin hora a instantes UTC. |
| `functions/api/sessions/index.ts` | `GET /api/sessions` y `POST /api/sessions`. |
| `functions/api/sessions/[id].ts` | `GET`, `PUT` y `DELETE /api/sessions/:id`. |
| `functions/api/patients/[patientId]/sessions.ts` | `GET /api/patients/:patientId/sessions`. |

## 2. Estructura clínica de la nota

Cada sesión queda vinculada a un paciente (`patient_id`, obligatorio) y a un
usuario terapeuta (`therapist_id`). La nota se compone de las secciones SOAP y
una nota libre, todas opcionales y de hasta 20 000 caracteres:

| Campo | Sección | Contenido |
|---|---|---|
| `subjective` | S | Relato y síntomas referidos por el paciente. |
| `objective` | O | Observación clínica del profesional (afecto, discurso, signos). |
| `assessment` | A | Impresión, evaluación o diagnóstico de la sesión. |
| `plan` | P | Plan terapéutico y siguientes pasos. |
| `general_notes` | — | Notas libres que no encajan en SOAP. |
| `session_date` | — | Fecha u hora de la sesión; por defecto el instante de creación. |

El contrato no exige ningún apartado: una sesión puede guardar solo la fecha,
solo notas generales o cualquier combinación. Enviar `null` limpia un campo en
una edición; las cadenas vacías se rechazan.

Los valores públicos son los de la sección 6 del contrato (`SessionRow`):
identificador, paciente, terapeuta, fecha, secciones SOAP, `created_at` y los
nombres del paciente y del terapeuta. Nunca se exponen datos de autenticación.

## 3. Reglas aplicadas

- **Alcance:** leer y crear exige acceso al paciente según `clinicalScope`
  (`functions/lib/patients.ts`). Un asistente sin tutor recibe `403` antes de
  cualquier lectura clínica.
- **Listado general:** filtra siempre por los pacientes visibles en SQL, por lo
  que `total` ya viene acotado. Filtros `patient_id`, `therapist_id`,
  `from_date`, `to_date` (inclusivos), `limit` 1–100 (def. 50) y `offset`.
  Orden `session_date DESC, id DESC`.
- **Filtro por paciente:** si se envía `patient_id`, se comprueba el acceso; un
  paciente existente fuera de alcance devuelve `403` y uno inexistente `404`
  (no un listado vacío).
- **Creación:** cualquier rol con acceso. El autor es el usuario autenticado;
  solo `admin` puede enviar `therapist_id` (terapeuta activo). Si `admin` lo
  omite, se usa el responsable actual del paciente.
- **Fecha futura:** solo `admin` puede registrar o editar una sesión con fecha
  posterior al momento actual.
- **Edición/borrado:** autor de la sesión, responsable actual del paciente o
  `admin`. Un terapeuta con acceso compartido puede leer la sesión, pero no
  editarla ni borrarla si no es autor ni responsable. No se puede cambiar
  `patient_id` ni `therapist_id`.
- **Ruta anidada:** `GET /api/patients/:patientId/sessions` exige el permiso del
  paciente (`403` fuera de alcance, `404` inexistente) y aplica además el
  alcance clínico en la consulta.
- **Borrado:** elimina la fila; no hay binarios asociados a una sesión.

## 4. Fechas y zona horaria

`CLINIC_TIMEZONE` (por defecto `America/Mexico_City`) se resuelve en
`functions/lib/time.ts`. Toda `session_date` se guarda como instante UTC:

- un instante ISO (`2026-12-03T15:00:00-06:00`) se normaliza a `Z`;
- una fecha sin hora (`2026-12-03`) se interpreta como el inicio de ese día en
  la zona de la clínica;
- los filtros con fecha sin hora cubren el día completo de la clínica; los
  filtros con instante se comparan de forma inclusiva.

El desfase se calcula con `Intl.DateTimeFormat`, por lo que el horario de verano
se aplica sin tablas propias ni dependencias externas.

## 5. Verificación

Se ejecutaron 72 comprobaciones HTTP con `wrangler pages dev` sobre D1 local y
los datos sintéticos de la Fase 2:

- listados por rol: admin (7), terapeuta (propias + compartidas), asistente con
  tutor (5) y asistente sin tutor (`403`); sesión ausente (`401`);
- filtros por paciente, terapeuta y rango de fechas (ISO y sin hora), rango
  invertido y fechas inválidas; paginación y límites; filtro por paciente ajeno
  (`403`) e inexistente (`404`);
- creación SOAP completa, fecha sin hora convertida a la zona de la clínica,
  autoría por el usuario de la sesión, fecha futura rechazada para no admin y
  permitida para `admin`;
- creación en paciente ajeno (`403`), inexistente (`404`), sin `patient_id`
  (`400`), notas demasiado largas (`400`) y `session_date` inválida (`400`);
- `therapist_id` solo para `admin`, con validación de terapeuta activo, rechazo
  de asistentes y de `null`; en otros roles se ignora;
- consulta individual por autor, admin, terapeuta sin acceso (`403`), asistente
  sin tutor (`403`), inexistente (`404`) e id no entero (`400`);
- edición por autor y admin, rechazo de edición por acceso compartido sin
  autoría (`403`), cuerpo vacío (`400`), cambio de paciente/terapeuta (`400`) y
  fecha futura (`400`);
- rutas anidadas con el mismo total que el listado filtrado, filtros y
  paginación, paciente ajeno (`403`) e inexistente (`404`);
- borrado por autor y admin, rechazo por no autor/responsable (`403`), `404`
  posterior y doble borrado (`404`).

Al finalizar, `npm run db:verify:local` confirmó `foreign_key_check: OK` y los
conteos originales del seed (7 sesiones). Las pruebas permanentes de integración
se añaden en la Fase 13.
