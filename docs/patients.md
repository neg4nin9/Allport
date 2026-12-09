# Autorización y pacientes — Allport

Documento de la Fase 5. El contrato HTTP normativo sigue siendo
[`api-contract.md`](api-contract.md), secciones 2 y 5.

## 1. Módulos

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/patients.ts` | Alcance clínico, condición SQL de acceso, listado, accesos compartidos, auditoría y comprobaciones 403/404. |
| `functions/api/patients/index.ts` | `GET /api/patients` y `POST /api/patients`. |
| `functions/api/patients/[id].ts` | `GET`, `PUT` y `DELETE /api/patients/:id`. |
| `functions/api/patients/[id]/sharing.ts` | `GET /api/patients/:id/sharing`. |
| `functions/api/patients/[id]/share.ts` | `POST /api/patients/:id/share`. |
| `functions/api/patients/[id]/share/[therapistId].ts` | `DELETE /api/patients/:id/share/:therapistId`. |
| `functions/api/patients/[id]/transfer.ts` | `POST /api/patients/:id/transfer`. |
| `functions/api/patients/[id]/restore.ts` | `POST /api/patients/:id/restore`. |

## 2. Alcance clínico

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

## 3. Reglas aplicadas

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

## 4. Verificación

Se ejecutaron 70 comprobaciones HTTP con `wrangler pages dev`, D1 y R2 locales:

- listados y aislamiento entre terapeutas, accesos compartidos, asistente con
  tutor y asistente sin tutor;
- búsqueda, paginación, filtro de responsable solo para `admin` y límites
  inválidos;
- consulta individual con `403` fuera de alcance y `404` inexistente;
- creación por cada rol, asignación de responsable y validación de fecha, email
  y campos vacíos;
- edición con acceso, rechazo sin acceso, edición administrativa, limpieza de
  campos con `null` y rechazo de `therapist_id`;
- consulta de accesos compartidos por cada rol;
- compartir con validación de destino, duplicados `409` y permisos de
  responsable/admin;
- revocar con permisos, `404` de acceso inexistente y pérdida inmediata de
  acceso;
- transferencia con permisos, destino inválido, cambio de responsable y
  pérdida de acceso del anterior responsable;
- eliminación solo por `admin`, cascada y `404` posterior.

`PRAGMA foreign_key_check` quedó sin problemas y las filas de
`patient_transfers` concuerdan con los cambios de `patient_shares` y
`patients.therapist_id`. Las pruebas permanentes de integración se añaden en la
Fase 13.
