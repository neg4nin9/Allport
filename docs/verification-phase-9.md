# Verificación de la Fase 9 — Archivos clínicos con R2

Fecha: 2026-12-04
Entorno: local, `wrangler pages dev ./client/dist` sobre D1 y R2 locales, con los
datos sintéticos de la Fase 2.

## Preparación

```bash
npm run db:seed:local     # aplica migraciones 0001–0005 y reconstruye el seed
npm run build:client
npx wrangler pages dev ./client/dist --port 8788
```

`GET /api/health` respondió `200` con `"DB": true` y `"FILES": true`.

## Resultado

**61 comprobaciones HTTP correctas, 0 fallidas.**

Cobertura:

- `GET /api/files`: totales por rol (admin 3, terapeuta con acceso 2, asistente
  con tutor 2, asistente sin tutor `403`, sin sesión `401`), `filename` solo
  para admin, filtro `patient_id`, paciente ajeno `403`, paciente inexistente
  `404`, búsqueda por nombre original, búsqueda escapada, `limit` fuera de
  rango `400`.
- `GET /api/files/:id`: metadatos visibles, paciente fuera de alcance `403`,
  inexistente `404`, id no entero `400`.
- `GET /api/files/:id/download`: objeto ausente en R2 `404`; subida y descarga
  posterior con `200`, `Content-Type`, `Content-Length`,
  `Content-Disposition` con nombre saneado y `filename*`, `Cache-Control:
  private, no-store, max-age=0`, `Content-Security-Policy: sandbox`, y cuerpo
  íntegro.
- `POST /api/files/upload`: `201`, metadatos correctos, `filename` con el
  patrón `patients/{patientId}/{uuid}`, paciente visible, contenido recortado
  (nombre original), MIME correcto.
- `POST /api/patients/:patientId/files`: `201`, paciente tomado de la ruta,
  `patient_id` discrepante `400`, paciente ajeno `403`, inexistente `404`.
- Validaciones de subida: sin archivo `400`, sin `patient_id` `400`,
  `patient_id` inválido `400`, extensión bloqueada `.exe` `415`, MIME y
  extensión discordantes `415`, `Content-Type` que no es multipart `415`,
  archivo de 25 MiB + 1 byte `413`, asistente sin tutor `403`.
- `DELETE /api/files/:id`: sin sesión `401`, usuario con acceso compartido pero
  sin ser autor/responsable/admin `403`, admin `200`, metadatos y descarga
  posteriores `404`, doble borrado `404`, responsable del paciente puede borrar
  un archivo subido por otro autor `200`.
- `npm run db:verify:local`: `foreign_key_check: OK` y conteos del seed
  (`archivos: 3`), lo que confirma que las rutas no alteraron datos fuera de lo
  esperado.

Los objetos R2 locales se crearon con la API y se recuperaron mediante
`/api/files/:id/download`; no se accedió a ninguna URL pública.

## Suite permanente de la Fase 13

Las comprobaciones anteriores fueron manuales. La Fase 13 ya incorpora una
suite permanente (`npm test`) para todos los endpoints, el ciclo completo de
archivos, los fallos parciales R2/D1 y las migraciones desde cero. La matriz
de cobertura está en [`docs/verification-phase-13.md`](verification-phase-13.md).
