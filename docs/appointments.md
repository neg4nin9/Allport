# Citas y agenda — Allport

Contrato HTTP: [`api-contract.md`](api-contract.md), secciones 1.2, 2 y 7.

## 1. Reglas aplicadas

- **Alcance:** leer, crear y editar exige acceso al paciente mediante `clinicalScope` (`functions/lib/patients.ts`). Un asistente sin tutor recibe `403` antes de cualquier lectura clínica.
- **Listado general:** filtra siempre por los pacientes visibles en SQL, por lo que `total` ya viene acotado. Los filtros y límites están en el contrato §7.1; el orden es `start_datetime ASC, id ASC`.
- **Filtro por paciente:** un paciente existente fuera de alcance devuelve `403` y uno inexistente `404` (no un listado vacío).
- **Creación:** el terapeuta es el usuario autenticado para `therapist`, el tutor para `assistant` y, para `admin`, el `therapist_id` indicado (terapeuta activo), `null` explícito o el responsable actual si se omite. En otros roles, `therapist_id` se ignora.
- **Edición (`PUT`/`PATCH`):** ambos verbos hacen actualización parcial con al menos un campo. Solo `admin` puede reasignar `therapist_id`; en otros roles el valor actual se acepta sin cambio y cualquier cambio devuelve `403`. Cambiar `patient_id` exige acceso al paciente nuevo.
- **Validación:** en cada escritura se valida el intervalo resultante (`end_datetime` posterior a `start_datetime`), el color y el solapamiento.
- **Solapamiento:** para el mismo `therapist_id`, una cita activa (`pending`, `confirmed` o `completed`) no puede cruzar el intervalo `[start, end)` de otra activa (`start < otro_fin AND end > otro_inicio`); citas contiguas sí pueden. `cancelled` y `no_show` no bloquean ni se comprueban. Solo bloquean las citas cuyo paciente sigue en la agenda del terapeuta (responsable actual o acceso compartido vigente), igual que en el listado; las citas de pacientes transferidos o con acceso revocado dejan de bloquear. Se devuelve `409` con `details: [{ "conflict_id": <id> }]`.
- **Borrado:** solo el responsable de la cita, el responsable actual del paciente o `admin`. Un asistente no borra citas de su tutor.
- **Ruta anidada:** `GET /api/patients/:patientId/appointments` exige permiso sobre el paciente (`403`/`404`) y aplica además el alcance clínico en la consulta.

## 2. Estados y fechas

- Las transiciones y demás validaciones de campos son las del contrato §7. Una transición no permitida devuelve `400` con `details[].path = "status"`. La ruta de estado no revalida solapamiento.
- `start_datetime` y `end_datetime` se envían en ISO 8601 con zona y se normalizan a UTC.
- En filtros, `startDate` es el límite inferior inclusivo sobre `start_datetime`; `endDate` se compara sobre el mismo campo y, si es `YYYY-MM-DD`, se expande hasta el final del día en `CLINIC_TIMEZONE` (por defecto `America/Mexico_City`). Un rango invertido devuelve `400`.
- La conversión usa `Intl.DateTimeFormat` en `functions/lib/time.ts`, incluido el horario de verano.

## 3. Verificación

La suite vigente se ejecuta con `npm test`; alcance en [`verification-phase-13.md`](verification-phase-13.md).
