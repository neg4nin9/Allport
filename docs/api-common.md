# Validación y respuestas comunes — Allport

Pages Functions aplica las convenciones generales del [contrato HTTP](api-contract.md#1-convenciones-generales).

## 1. Helpers

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/errors.ts` | `ApiError` y fábricas por estado HTTP (`badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `payloadTooLarge`, `unsupportedMediaType`, `tooManyRequests`, `internalServerError`, `serviceUnavailable`). |
| `functions/lib/http.ts` | Identificador de petición, cabeceras comunes, respuestas de éxito (`ok`, `created`, `deleted`, `paginated`), envoltorio de error y `withApi`. |
| `functions/lib/validation.ts` | Esquemas para cuerpos, query strings y parámetros; lectura del cuerpo JSON, paginación y búsqueda. |
| `functions/lib/limits.ts` | Límites compartidos: cuerpo JSON de 1 MiB, búsqueda de 100 caracteres y `limit` máximo 200 por defecto 50. |

Usa los helpers de respuesta para mantener el formato del contrato.

## 2. Respuestas y errores

`withApi` añade a toda respuesta las cabeceras definidas en el [contrato HTTP](api-contract.md#17-identificador-de-petición-y-cabeceras-de-seguridad). Para `X-Request-Id`, reutiliza el valor entrante si cumple `^[A-Za-z0-9._-]{8,128}$`; si no, genera `req_...`.

Los formatos de éxito y error están en las [convenciones del contrato HTTP](api-contract.md#1-convenciones-generales). Los errores inesperados devuelven un 500 genérico. En producción, los errores 500 también ocultan el mensaje interno y los detalles. Los errores esperados pueden incluir detalles definidos por la ruta.

## 3. Validación

`readJsonBody` comprueba en orden: cuerpo presente (salvo `required: false`), `Content-Type: application/json` (admite parámetros), tamaño máximo de 1 MiB (`Content-Length` y real) y JSON válido. Devuelve `415`, `413` o `400` según corresponda.

`parseBody(request, schema)` combina lectura y validación; los errores se acumulan en `details` con `path` y mensaje en español. `parseQuery` y `parseParams` validan la query y los parámetros de ruta con el mismo sistema:

- Los filtros desconocidos se ignoran y los campos opcionales vacíos equivalen a no enviados.
- `limit` fuera de rango, `offset` negativo o IDs no positivos devuelven `400`.
- `search` se recorta y admite hasta 100 caracteres.
- `paginationFields(max, default)` fija los límites de cada endpoint; `pagination(max, default)` devuelve el esquema completo.
- `isoDateTime()` exige zona explícita (`Z` o `±hh:mm`) y normaliza a UTC; `dateOnly()` exige `YYYY-MM-DD` con calendario real; `dateOrDateTime()` acepta ambas formas.

Los esquemas admiten `.optional()` y `.default(valor)`. Consulta `functions/lib/validation.ts` para los tipos disponibles y sus opciones.

## 4. Verificación

Ejecuta `npm test` para verificar la suite. Consulta su alcance en [`verification.md`](verification.md).
