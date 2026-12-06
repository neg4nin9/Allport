# Archivos clínicos — Allport

Documento de la Fase 9. El contrato HTTP normativo sigue siendo
[`api-contract.md`](api-contract.md), sección 9.

## 1. Módulos

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/files.ts` | Allowlist, límites, saneado de nombres, clave R2, consultas, forma pública y consistencia R2/D1. |
| `functions/api/files/index.ts` | `GET /api/files`. |
| `functions/api/files/upload.ts` | `POST /api/files/upload`. |
| `functions/api/files/[id].ts` | `GET` y `DELETE /api/files/:id`. |
| `functions/api/files/[id]/download.ts` | `GET /api/files/:id/download`. |
| `functions/api/files/patient/[patientId].ts` | `GET /api/files/patient/:patientId`. |
| `functions/api/patients/[patientId]/files.ts` | `GET` y `POST /api/patients/:patientId/files`. |
| `functions/db/migrations/0005_file_cleanup_queue.sql` | Cola de objetos R2 huérfanos. |

El binding R2 es `FILES` (`wrangler.jsonc`), un bucket privado sin dominio
público. `patient_files.object_key` es la única referencia al binario.

## 2. Forma pública

```json
{
  "id": 400,
  "patient_id": 42,
  "filename": "patients/42/7f1c2b9e-4a1d-4d6f-9f0a-3c2b1a0d9e8f",
  "original_name": "informe.pdf",
  "mime_type": "application/pdf",
  "size": 348211,
  "created_at": "2026-12-03T13:00:00.000Z"
}
```

`filename` es la clave R2 y **solo** se incluye en la respuesta para
`admin`; para el resto de roles se omite. Nunca se expone `uploaded_by_id` ni
`updated_at`.

## 3. Reglas aplicadas

- **Alcance:** listar, consultar, descargar, subir y borrar exigen acceso al
  paciente mediante `requirePatientAccess` (`functions/lib/patients.ts`). Un
  asistente sin tutor recibe `403` antes de leer datos clínicos.
- **Listados:** filtran siempre por los pacientes visibles en SQL, de modo que
  `total` ya viene acotado. Filtros `patient_id` (general), `search` (nombre
  original, máx. 100), `limit` 1–100 (def. 50) y `offset`. Orden
  `created_at DESC, id DESC`. La búsqueda escapa `%`, `_` y `\`.
- **Filtro por paciente:** si el paciente existe fuera de alcance devuelve
  `403`; si no existe, `404` (nunca un listado vacío).
- **Subida:** `multipart/form-data`, un único archivo en el campo `file`. En
  `/api/files/upload` también es obligatorio `patient_id`; en la ruta anidada
  el paciente se toma de la URL y un `patient_id` distinto devuelve `400`.
- **Límites:** máximo 25 MiB por archivo (`413`). Un archivo vacío devuelve
  `400`. El `Content-Length` se comprueba antes de construir el `FormData`
  (25 MiB + 1 MiB de margen multipart).
- **Tipos permitidos:** PDF, JPG/JPEG, PNG, WEBP, DOC, DOCX y TXT. MIME y
  extensión deben coincidir; las extensiones ejecutables o de script se
  rechazan siempre con `415`.
- **Nombre y clave:** el nombre original se reduce a su base, se eliminan
  caracteres de control y se limita a 255 caracteres conservando la extensión.
  La clave R2 es `patients/{patient_id}/{uuid_v4}`, no se deriva del nombre y no
  lleva extensión.
- **Borrado:** puede hacerlo quien subió el archivo, el responsable del paciente
  o un `admin`. Se elimina primero R2 y después D1; si R2 falla, la fila D1 se
  conserva y se devuelve `503`.
- **Descarga:** solo por la API autenticada. Devuelve el MIME almacenado y las
  cabeceras `Content-Disposition: attachment` con nombre saneado, `Cache-Control:
  private, no-store, max-age=0`, `X-Content-Type-Options: nosniff` y
  `Content-Security-Policy: sandbox`. Si D1 tiene metadatos pero R2 no tiene el
  objeto, se devuelve `404` sin revelar la clave.

## 4. Consistencia R2/D1 y reintentos

1. Se valida el archivo y se sube a R2 con una clave nueva.
2. Se insertan los metadatos en D1.
3. Si D1 falla, se borra el objeto recién subido. Si ese borrado también falla,
   la clave se registra en `file_cleanup_queue` (sin incluirla en logs) y la
   respuesta es `503`.
4. En descargas, un objeto ausente devuelve `404`.
5. En borrado, primero R2 y después D1; un fallo de R2 devuelve `503` y no toca
   D1.
6. **Reconciliación:** un trabajo programado o una revisión manual puede leer
   `file_cleanup_queue`, reintentar `FILES.delete(object_key)` y, si tiene éxito,
   eliminar la fila e incrementar `attempts`/`last_attempt_at`. La cola se
   guarda en D1 para que la clave no aparezca en logs ni en URLs.
7. El borrado de un paciente ya elimina los objetos R2 antes de confirmar el
   borrado en cascada de D1 (`functions/api/patients/[id].ts`).

No se generan URLs públicas, firmadas ni de `r2.dev`: el bucket no tiene acceso
público y los binarios solo salen por `/api/files/:id/download`.

## 5. Verificación

Ver `docs/verification-phase-9.md` para el detalle de las comprobaciones
ejecutadas en local con `wrangler pages dev`, D1 y R2.

Pruebas permanentes de integración se añaden en la Fase 13.
