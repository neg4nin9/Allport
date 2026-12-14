# Autorización y pacientes — Allport

Contrato HTTP: [`api-contract.md`](api-contract.md), secciones 2 y 5.

## 1. Alcance clínico

`clinicalScope` traduce el rol del usuario a un alcance único:

| Rol | Alcance |
|---|---|
| `admin` | Todos los pacientes. |
| `therapist` | `patients.therapist_id = user.id` o fila en `patient_shares` para `user.id`. |
| `assistant` con tutor | `patients.therapist_id = tutor_id` o fila en `patient_shares` para `tutor_id`. |
| `assistant` sin tutor | `403` antes de cualquier lectura clínica. |

El mismo alcance se aplica al listado (condición SQL en el `WHERE`, por lo que
`total` ya viene filtrado), a la consulta individual y a las rutas anidadas.

`requirePatientAccess` devuelve `404` si el paciente no existe y `403` si existe
pero queda fuera del alcance. Un asistente sin tutor recibe `403` incluso antes
de comprobar la existencia.

## 2. Reglas aplicadas

- **Listado:** búsqueda por nombre, apellido, email y teléfono con `LIKE`
  escapado; filtro `therapist_id` solo para `admin`; orden
  `last_name, first_name, id`; límite 1–200 (def. 50).
- **Creación:** `admin` asigna `therapist_id` (terapeuta activo) o se asigna a
  sí mismo; `therapist` se asigna a sí mismo; `assistant` se asigna al tutor.
  Solo `admin` puede enviar `therapist_id`.
- **Edición:** cualquier rol con acceso; no permite cambiar `therapist_id` (se
  usa la transferencia). Los campos opcionales se pueden limpiar enviando
  `null`.
- **Archivado:** `admin` puede archivar cualquier paciente; el terapeuta
  responsable solo puede archivar los suyos. `DELETE /api/patients/:id` cambia
  `status` a `archived` y conserva el expediente completo. El listado por
  defecto filtra `status = active`; `?status=archived|all` permite consultar la
  papelera respetando el alcance clínico.
- **Restauración:** `admin` con cualquier paciente archivado; el terapeuta
  responsable solo con los suyos. Vuelve a `status = active`.
- **Eliminación física:** solo `admin`, únicamente desde la papelera con
  `?permanent=true`. Los objetos R2 se eliminan antes de borrar la fila D1; si
  R2 falla se devuelve `503` y no se borra D1. La cascada de D1 elimina
  sesiones, citas, notas, metadatos, accesos y auditoría.
- **Compartir/revocar/transferir:** solo el responsable actual o un `admin`.
  Un terapeuta con acceso compartido puede ver el paciente, pero no gestionar
  sus accesos.
- **Auditoría:** compartir, revocar y transferir escriben en
  `patient_transfers` dentro de la misma transacción que el cambio. Las
  transferencias también crean una entrada `transfer` en
  `patient_audit_log`; si se incluyen, las notas de traspaso quedan en
  `handover_notes` y como valor nuevo del campo `handover_notes`.
- **Transferencia:** actualiza `patients.therapist_id`, elimina un acceso
  compartido previo del destino y registra `action: "transfer"` con el texto
  opcional `handover_notes`.
- **Destinos:** deben ser terapeutas activos; un asistente no puede ser
  responsable ni receptor de un acceso compartido.
- **Datos sensibles:** las respuestas usan la forma pública de paciente y nunca
  incluyen datos de autenticación.

## 3. Verificación

La cobertura automatizada está en `scripts/test-api.mjs` (integración HTTP) y
`scripts/test-file-failures.mjs` (fallos parciales R2/D1). Ejecuta ambas suites
con `npm test`; el alcance y los requisitos previos están en
[`verification-phase-13.md`](verification-phase-13.md).