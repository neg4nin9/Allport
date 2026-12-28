# Citas y agenda — Allport

Contrato HTTP: [`api-contract.md`](api-contract.md).

## 1. Reglas aplicadas

- **Alcance:** leer, crear y editar exige acceso al paciente mediante `clinicalScope` (`functions/lib/patients.ts`). Un asistente sin tutor recibe `403` antes de cualquier lectura clínica.
- **Listado general:** filtra siempre por los pacientes visibles en SQL, por lo que `total` ya viene acotado. El orden es `start_datetime ASC, id ASC`.
- **Filtro por paciente:** un paciente existente fuera de alcance devuelve `403` y uno inexistente `404` (no un listado vacío).
- **Creación:** el terapeuta es el usuario autenticado para `therapist`, el tutor para `assistant` y, para `admin`, el `therapist_id` indicado (terapeuta activo), `null` explícito o el responsable actual si se omite. En otros roles, `therapist_id` se ignora.
- **Edición (`PUT`/`PATCH`):** ambos verbos hacen actualización parcial con al menos un campo. Solo `admin` puede reasignar `therapist_id`; en otros roles el valor actual se acepta sin cambio y cualquier cambio devuelve `403`. Cambiar `patient_id` exige acceso al paciente nuevo.
- **Validación:** en cada escritura se valida el intervalo resultante (`end_datetime` posterior a `start_datetime`), el color y el solapamiento.
- **Solapamiento:** para un mismo terapeuta, las citas `pending`, `confirmed` y `completed` no pueden superponerse. Una cita puede empezar cuando termina otra. Las citas canceladas o con estado no_show no bloquean horarios. Solo cuentan las citas de pacientes que siguen en la agenda del terapeuta. El conflicto devuelve 409 con el identificador de la cita.
- **Borrado:** solo el responsable de la cita, el responsable actual del paciente o `admin`. Un asistente no borra citas de su tutor.
- **Ruta anidada:** `GET /api/patients/:patientId/appointments` exige permiso sobre el paciente (`403`/`404`) y aplica además el alcance clínico en la consulta.

## 2. Estados y fechas

- Se admiten los estados `pending`, `confirmed`, `completed`, `cancelled` y `no_show`. La ruta de estado no revalida solapamientos.
- `start_datetime` y `end_datetime` se envían en ISO 8601 con zona y se normalizan a UTC.
- En filtros, `startDate` es el límite inferior inclusivo sobre `start_datetime`; `endDate` se compara sobre el mismo campo y, si es `YYYY-MM-DD`, se expande hasta el final del día en `CLINIC_TIMEZONE` (por defecto `America/Mexico_City`). Un rango invertido devuelve `400`.
- La conversión usa `Intl.DateTimeFormat` en `functions/lib/time.ts`, incluido el horario de verano.

## 3. Series recurrentes

`POST /api/appointments/series` crea citas semanales, quincenales o mensuales en la zona clínica. Recibe fecha inicial, hora local, duración e intervalo. La serie admite hasta 52 ocurrencias. Si hay conflictos devuelve 409; con `skip_conflicts: true` omite las fechas en conflicto. Si todas tienen conflicto, no crea la serie.

## 4. Edición de series

`PUT`, `PATCH` y `DELETE` admiten `scope=single|following|series` para operar sobre una cita, las siguientes o la serie. El valor predeterminado es `single`. Al editar toda la serie se actualizan el título, el color y las notas de las citas no completadas ni modificadas individualmente.
