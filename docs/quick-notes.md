# Notas rápidas

Referencia breve de las notas rápidas. El contrato HTTP completo está en
[`api-contract.md`](api-contract.md), secciones 2.3 y 8.

## Acceso y consultas

Todas las rutas requieren autenticación y permiso sobre el paciente. Las
listas solo incluyen notas de pacientes visibles; un filtro por paciente fuera
del alcance devuelve `403` y uno inexistente, `404`. Un asistente sin tutor
recibe `403` antes de consultar datos clínicos.

`GET /api/quick-notes` y `GET /api/patients/:patientId/quick-notes` admiten
filtros por `category_tag` y por `search` (contenido o categoría), además de
paginación (`limit` de 1 a 100, predeterminado 50; `offset` predeterminado 0).
El listado general también admite `patient_id`. Los resultados se ordenan por
fecha de creación descendente y luego por ID descendente. Los caracteres `%`,
`_` y `\` de la búsqueda se tratan literalmente.

## Crear, editar y borrar

- `POST /api/quick-notes` requiere `patient_id` y `content`; `POST` en la ruta
  del paciente toma el ID de la ruta. El contenido se recorta y debe tener
  entre 1 y 10 000 caracteres. `category_tag` es opcional, admite hasta 50
  caracteres y usa `general` por defecto.
- `PUT` y `PATCH /api/quick-notes/:id` actualizan parcialmente `content` y/o
  `category_tag`. El cuerpo debe incluir al menos uno. El paciente y el autor
  originales no cambian; `updated_at` se renueva.
- `DELETE /api/quick-notes/:id` elimina la nota.

La respuesta pública contiene `id`, `patient_id`, `content`, `category_tag`,
`created_at` y `updated_at`. `created_by_id` se guarda para trazabilidad, pero
no se expone.
