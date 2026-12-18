# Validación y respuestas comunes — Allport

Implementación de las convenciones de [`api-contract.md`](api-contract.md) (§1) en Pages Functions.

## 1. Helpers

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/errors.ts` | `ApiError` y fábricas por estado HTTP (`badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `payloadTooLarge`, `unsupportedMediaType`, `tooManyRequests`, `internalServerError`, `serviceUnavailable`). |
| `functions/lib/http.ts` | Identificador de petición, cabeceras comunes, respuestas de éxito (`ok`, `created`, `deleted`, `paginated`), envoltorio de error y `withApi`. |
| `functions/lib/validation.ts` | Esquemas para cuerpos, query strings y parámetros; lectura del cuerpo JSON, paginación y búsqueda. |
| `functions/lib/limits.ts` | Límites compartidos: cuerpo JSON de 1 MiB, búsqueda de 100 caracteres y `limit` máximo 200 por defecto 50. |

Las rutas no construyen a mano mensajes de error, `request_id` ni envoltorios de listado.

## 2. Respuestas y errores

`withApi` añade a toda respuesta las cabeceras de `api-contract.md` §1.7. Para `X-Request-Id`, reutiliza el valor entrante si cumple `^[A-Za-z0-9._-]{8,128}$`; si no, genera `req_...`.

Los formatos de éxito (`ok`, `created`, `deleted`, `paginated`), la tabla de estados y el envoltorio de error están definidos en `api-contract.md` §1.3–§1.5. Garantías de seguridad:

- Un error no controlado se convierte en un 500 genérico; mensaje y traza solo se registran en desarrollo.
- En producción, un 500 creado con `internalServerError()` también oculta `message` y `details`.
- Las respuestas nunca incluyen SQL, trazas, secretos ni cuerpos clínicos.

## 3. Validación

`readJsonBody` comprueba en orden: cuerpo presente (salvo `required: false`), `Content-Type: application/json` (admite parámetros), tamaño máximo de 1 MiB (`Content-Length` y real) y JSON válido. Devuelve `415`, `413` o `400` según corresponda.

`parseBody(request, schema)` combina lectura y validación; los errores se acumulan en `details` con `path` y mensaje en español. `parseQuery` y `parseParams` validan la query y los parámetros de ruta con el mismo sistema:

- Los filtros desconocidos se ignoran y los campos opcionales vacíos equivalen a no enviados.
- `limit` fuera de rango, `offset` negativo o IDs no positivos devuelven `400`.
- `search` se recorta y admite hasta 100 caracteres.
- `paginationFields(max, default)` fija los límites de cada endpoint; `pagination(max, default)` devuelve el esquema completo.
- `isoDateTime()` exige zona explícita (`Z` o `±hh:mm`) y normaliza a UTC; `dateOnly()` exige `YYYY-MM-DD` con calendario real; `dateOrDateTime()` acepta ambas formas.

Esquemas disponibles: `string`, `email`, `integer`, `boolean`, `oneOf`, `dateOnly`, `isoDateTime`, `dateOrDateTime`, `object`, `optional`, `withDefault`, `idParam`, `search` y `pagination`. Todos admiten `.optional()` y `.default(valor)`.

Ejemplo de uso:

```ts
export const onRequestGet = withApi<Env>((context) => {
  const { id } = parseParams(context.params, object({ id: idParam() }));
  const query = parseQuery(context.request, pagination(100, 50));
  return context.ok({ id, ...query });
});
```

`withApi` calcula el `request_id`, construye los helpers de respuesta, ejecuta el handler, aplica las cabeceras comunes y captura `ApiError` y errores inesperados.

## 4. Verificación

La suite vigente se ejecuta con `npm test`; alcance en [`verification-phase-13.md`](verification-phase-13.md).
