# Notas rápidas — Allport

Documento de la Fase 8. El contrato HTTP normativo sigue siendo
[`api-contract.md`](api-contract.md), secciones 2.3 y 8.

## 1. Módulos

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/quick-notes.ts` | Consulta, listado con alcance clínico y forma pública. |
| `functions/api/quick-notes/index.ts` | `GET /api/quick-notes` y `POST /api/quick-notes`. |
| `functions/api/quick-notes/[id].ts` | `GET`, `PUT`, `PATCH` y `DELETE /api/quick-notes/:id`. |
| `functions/api/patients/[patientId]/quick-notes.ts` | `GET` y `POST /api/patients/:patientId/quick-notes`. |

## 2. Forma pública

```json
{
  "id": 300,
  "patient_id": 42,
  "content": "Prefiere sesiones por la tarde.",
  "category_tag": "preferencias",
  "created_at": "2026-12-03T12:00:00.000Z",
  "updated_at": "2026-12-03T12:00:00.000Z"
}
```

Nunca se exponen `created_by_id` ni otros metadatos internos. El autor se
guarda en D1 para trazabilidad, pero no forma parte de la respuesta.

## 3. Reglas aplicadas

- **Alcance:** leer, crear, editar y borrar exige acceso al paciente según
  `clinicalScope` (`functions/lib/patients.ts`). Un asistente sin tutor recibe
  `403` antes de cualquier lectura clínica.
- **Listado general:** filtra siempre por los pacientes visibles en SQL, por lo
  que `total` ya viene acotado. Filtros `patient_id`, `category_tag` (máx. 50),
  `search` (contenido o categoría, máx. 100), `limit` 1–100 (def. 50) y
  `offset`. Orden `created_at DESC, id DESC`.
- **Filtro por paciente:** si se envía `patient_id`, se comprueba el acceso; un
  paciente existente fuera de alcance devuelve `403` y uno inexistente `404`
  (no un listado vacío).
- **Creación general:** `patient_id` y `content` (1–10 000 caracteres,
  recortado) son obligatorios; `category_tag` es opcional y usa `general` por
  defecto. El autor es el usuario autenticado.
- **Edición (`PUT` y `PATCH`):** actualización parcial de `content` y/o
  `category_tag`; el cuerpo vacío devuelve `400`. La nota no cambia de paciente
  ni de autor. `updated_at` se actualiza en cada cambio.
- **Borrado:** elimina la fila de D1. No hay binarios asociados.
- **Ruta anidada:** `GET`/`POST /api/patients/:patientId/quick-notes` exigen el
  permiso del paciente (`403` fuera de alcance, `404` inexistente). El `POST`
  toma `patient_id` de la ruta; si el cuerpo lo incluye y no coincide, devuelve
  `400`.
- **Búsqueda:** el texto se escapa antes de usarlo en `LIKE`, de modo que `%`,
  `_` y `\` se buscan literalmente.

## 4. Verificación

Se ejecutaron 63 comprobaciones HTTP con `wrangler pages dev` sobre D1 local y
los datos sintéticos de la Fase 2:

- listados por rol: admin (6), terapeuta (propias + compartidas), asistente con
  tutor (4) y asistente sin tutor (`403`); sin sesión (`401`);
- orden, forma pública sin datos internos, filtros por paciente, categoría y
  texto (contenido y categoría), búsqueda escapada, paginación y límites;
- filtro por paciente ajeno (`403`) e inexistente (`404`);
- consulta individual permitida, fuera de alcance (`403`), inexistente (`404`)
  e id no entero (`400`);
- creación general por rol con `patient_id` obligatorio, contenido recortado,
  categoría por defecto, rechazo de contenido vacío o demasiado largo,
  categoría larga, paciente ajeno (`403`) e inexistente (`404`);
- edición y actualización parcial por el autor y por acceso compartido,
  cuerpo vacío (`400`), contenido largo (`400`) y edición ajena (`403`);
- rutas anidadas con los mismos filtros y totales, `patient_id` discrepante
  (`400`), paciente ajeno (`403`) e inexistente (`404`);
- borrado, `404` posterior, borrado ajeno (`403`) y doble borrado (`404`).

Al finalizar, `npm run db:verify:local` confirmó `foreign_key_check: OK` y los
conteos originales del seed (6 notas). Las pruebas permanentes de integración se
añaden en la Fase 13.
