# Validación y errores comunes — Allport

Documento de la Fase 3. El contrato HTTP normativo sigue siendo
[`api-contract.md`](api-contract.md); aquí se describe cómo se implementan sus
convenciones generales en Pages Functions.

## 1. Módulos

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/errors.ts` | `ApiError` y fábricas por código HTTP (`badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `payloadTooLarge`, `unsupportedMediaType`, `tooManyRequests`, `internalServerError`, `serviceUnavailable`). |
| `functions/lib/http.ts` | Identificador de petición, cabeceras comunes, respuestas de éxito (`ok`, `created`, `deleted`, `paginated`), envoltorio de error y `withApi`. |
| `functions/lib/validation.ts` | Esquemas para cuerpos, query strings y parámetros de ruta; lectura del cuerpo JSON con límite; paginación y búsqueda. |
| `functions/lib/limits.ts` | Cifras compartidas: 1 MiB de cuerpo JSON, 100 caracteres de búsqueda y límites de paginación. |

Ninguna ruta debe construir a mano un mensaje de error, un `request_id` o el
envoltorio de un listado: importa estos helpers.

## 2. Respuestas de éxito

- Recurso individual: el objeto en la raíz, con `ok()`.
- Creación: `201` con el recurso, con `created()`.
- Borrado: `200` con `{ "message": "...", "id": 123 }`, con `deleted()`.
- Listado: `{ "data": [], "total": 0, "limit": 50, "offset": 0 }`, con
  `paginated()`.

`withApi` añade a toda respuesta:

```
X-Request-Id: req_...
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Cache-Control: no-store
Content-Type: application/json; charset=utf-8
```

El `request_id` reutiliza un `X-Request-Id` entrante si cumple
`^[A-Za-z0-9._-]{8,128}$`; en caso contrario genera uno nuevo.

## 3. Respuestas de error

Formato único:

```json
{
  "error": "Forbidden",
  "message": "No tienes permiso para acceder a este paciente.",
  "details": [{ "path": "email", "message": "El formato del correo no es válido." }],
  "request_id": "req_..."
}
```

| Estado | Etiqueta | Uso |
|---|---|---|
| 400 | `Bad Request` | JSON malformado, validación o regla de negocio inválida |
| 401 | `Unauthorized` | Sin sesión válida o credenciales incorrectas |
| 403 | `Forbidden` | Sesión válida sin permiso |
| 404 | `Not Found` | Recurso inexistente o no visible |
| 409 | `Conflict` | Duplicado, solapamiento o conflicto de estado |
| 413 | `Payload Too Large` | Cuerpo o archivo por encima del límite |
| 415 | `Unsupported Media Type` | `Content-Type`, MIME o extensión no permitidos |
| 429 | `Too Many Requests` | Límite de peticiones o intentos |
| 500 | `Internal Server Error` | Fallo inesperado |
| 503 | `Service Unavailable` | Dependencia no disponible o mantenimiento |

Garantías de seguridad:

- Un error inesperado se convierte en un 500 genérico; su mensaje y traza solo
  se registran en logs de desarrollo.
- En producción, un 500 construido con `internalServerError()` también oculta
  mensaje y `details`.
- Las respuestas nunca incluyen SQL, trazas, secretos ni cuerpos clínicos.

## 4. Validación

### 4.1 Cuerpos JSON

`readJsonBody` comprueba, en este orden:

1. que exista cuerpo (salvo `required: false`);
2. que `Content-Type` sea `application/json` (admite parámetros como
   `charset=utf-8`);
3. que `Content-Length` y el tamaño real no superen 1 MiB;
4. que el JSON esté bien formado.

Errores: `415` para `Content-Type`, `413` para tamaño y `400` para cuerpo
ausente o JSON malformado.

`parseBody(request, schema)` combina lectura y validación:

```ts
const body = await parseBody(request, object({
  email: email(),
  password: string({ min: 1, max: 128 }),
}));
```

Los errores de validación se acumulan con `path` y mensaje en español y se
devuelven juntos en `details`.

### 4.2 Query strings y parámetros de ruta

```ts
const query = parseQuery(request, object({
  search: search(),
  role: oneOf(['admin', 'therapist', 'assistant']).optional(),
  ...paginationFields(200, 50),
}));

const { id } = parseParams(context.params, object({ id: idParam() }));
```

- Los filtros desconocidos de la query se ignoran.
- Los valores vacíos de campos opcionales equivalen a no enviarlos.
- `limit` fuera del rango del endpoint, `offset` negativo o IDs no positivos
  devuelven `400`.
- `search` se recorta y admite como máximo 100 caracteres.
- `paginationFields(max, default)` fija los límites de cada endpoint y se
  combina con otros filtros; `pagination(max, default)` devuelve el esquema
  completo cuando no hay más filtros. El máximo general es 200 y el valor por
  defecto 50.

### 4.3 Fechas

- `isoDateTime()` exige hora y zona explícita (`Z` o `±hh:mm`) y normaliza a
  UTC (`YYYY-MM-DDTHH:MM:SS.sssZ`).
- `dateOnly()` exige `YYYY-MM-DD` y comprueba el calendario real (por ejemplo,
  rechaza `2025-02-29`).
- `dateOrDateTime()` acepta ambas formas para filtros de fecha.

### 4.4 Esquemas disponibles

`string`, `email`, `integer`, `boolean`, `oneOf`, `dateOnly`, `isoDateTime`,
`dateOrDateTime`, `object`, `optional`, `withDefault`, `idParam`, `search` y
`pagination`. Todos permiten `.optional()` y `.default(valor)`.

## 5. Envolver una ruta

```ts
import { withApi } from '../lib/http';
import { object, parseParams, parseQuery, pagination } from '../lib/validation';

export const onRequestGet = withApi<Env>((context) => {
  const { id } = parseParams(context.params, object({ id: idParam() }));
  const query = parseQuery(context.request, pagination(100, 50));
  return context.ok({ id, ...query });
});
```

`withApi`:

1. calcula el `request_id`;
2. construye los helpers de respuesta del contexto;
3. ejecuta el handler;
4. añade las cabeceras comunes a cualquier `Response`;
5. captura `ApiError` y errores inesperados con el envoltorio único.

`GET /api/health` ya usa este envoltorio.

## 6. Verificación

La Fase 3 se verificó con 15 pruebas de los módulos comunes (éxito, errores,
`withApi`, límites de cuerpo, paginación, búsqueda, parámetros, fechas y
fugas de información) y con `wrangler pages dev` sirviendo
`GET /api/health` con las nuevas cabeceras. Las pruebas de integración de cada
endpoint corresponden a la Fase 13.
