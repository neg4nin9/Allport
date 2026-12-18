# Sesiones clínicas (SOAP) — Allport

Contrato HTTP: [`api-contract.md`](api-contract.md), secciones 1.2, 2 y 6.

## 1. Estructura clínica de la nota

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

## 2. Reglas aplicadas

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

## 3. Fechas y zona horaria

`CLINIC_TIMEZONE` (por defecto `America/Mexico_City`) se resuelve en
`functions/lib/time.ts`. Toda `session_date` se guarda como instante UTC:

- un instante ISO (`2026-12-03T15:00:00-06:00`) se normaliza a `Z`;
- una fecha sin hora (`2026-12-03`) se interpreta como el inicio de ese día en
  la zona de la clínica;
- los filtros con fecha sin hora cubren el día completo de la clínica; los
  filtros con instante se comparan de forma inclusiva.

El desfase se calcula con `Intl.DateTimeFormat`, por lo que el horario de verano
se aplica sin tablas propias ni dependencias externas.

## 4. Verificación

La suite vigente se ejecuta con `npm test`; alcance en [`verification-phase-13.md`](verification-phase-13.md).
