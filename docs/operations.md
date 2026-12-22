# Operación — Allport

Guía operativa de seguridad y procedimientos. Las recomendaciones no implementadas se identifican como tales.

## 1. Cabeceras de seguridad

Las cabeceras comunes y las de producción están definidas en [`api-contract.md`](api-contract.md) §1.7 y se aplican en `functions/lib/http.ts` y `functions/lib/security.ts`. Las descargas de archivos añaden las cabeceras descritas en [`files.md`](files.md).

## 2. CORS

Por defecto cliente y API comparten origen; no se emite CORS. Si se separan, configurar `CORS_ORIGINS` en `wrangler.jsonc` o como variable de entorno con orígenes separados por coma:

```
CORS_ORIGINS=https://app.example.com,https://staging.example.com
```

Sin comodines. La allowlist habilita `credentials`, métodos `GET, POST, PUT, PATCH, DELETE, OPTIONS`, cabeceras `Content-Type, X-Request-Id` y preflight `204` con `Access-Control-Max-Age: 86400`.

## 3. Rate limiting

Implementado en `functions/lib/rate-limit.ts`. Los límites (login, API general y subidas) están en `api-contract.md` §12.1.

**Limitación conocida:** el limitador está en memoria por instancia. Cloudflare Pages puede ejecutar varias instancias en paralelo y cada una mantiene su contador, por lo que el límite efectivo es `N × límite`. Es aceptable como primera capa; para un límite estricto distribuido:

1. Crear un Worker independiente con Durable Objects que exponga un contador interno.
2. Llamarlo desde Pages Functions antes de procesar la petición.
3. Evaluar también un límite en el perímetro de Cloudflare, confirmando disponibilidad y plan.

## 4. Secretos y variables

- Ningún secreto se guarda en el repositorio ni en `wrangler.jsonc`; se configuran con `wrangler secret put <NAME> --env <ENV>`.
- Para desarrollo local se usa `.dev.vars` (ignorado por git).
- Variables no sensibles en `wrangler.jsonc`: `APP_ENV` (`development`, `staging`, `production`), `CLINIC_TIMEZONE` (IANA) y `CORS_ORIGINS` (vacío = mismo origen).
- El primer administrador se crea con `npm run db:create-admin` (ver [`database.md`](database.md) §6).

## 5. Logs operativos

Implementado en `functions/lib/logger.ts`. Cada petición registra un objeto como:

```json
{
  "event": "api_request",
  "request_id": "req_...",
  "method": "GET",
  "path": "/api/patients/42",
  "status": 200,
  "duration_ms": 34,
  "user_id": 7,
  "role": "therapist"
}
```

**Nunca se registran:** cuerpos clínicos, contraseñas, tokens, cookies, nombres de pacientes, query strings ni claves R2 completas. Los 500 inesperados añaden `error_label`; en producción no incluyen mensaje ni traza (solo en Cloudflare Workers Logs internos).

Los logs se emiten con `console.log` / `console.error` y los captura Cloudflare Workers Logs. El código no configura su retención; 30 días es una recomendación a confirmar en la cuenta.

## 6. Retención de datos

> Propuesta sujeta a revisión legal y configuración operativa; el código no aplica estos plazos automáticamente.

| Dato | Retención | Acción al vencer |
|---|---|---|
| Pacientes y datos clínicos | 5 años desde la última actividad | Anonimización o borrado definitivo con auditoría |
| Auditoría (`patient_transfers`) | 5 años | Borrado definitivo |
| Notificaciones | 1 año desde `scheduled_at` | Propuesta; no hay tarea automática |
| Sesiones de autenticación | 24 h o hasta logout | Limpieza oportunista en login |
| Logs operativos | 30 días | Propuesta; confirmar con el proveedor |
| Backups D1/R2 | 30 días | Objetivo recomendado; verificar configuración y cobertura |

Un `admin` puede archivar un paciente (`DELETE /api/patients/:id`) y luego eliminarlo definitivamente (`DELETE /api/patients/:id?permanent=true`). La retención en copias de seguridad depende de la configuración efectiva.

## 7. Backups de D1

La disponibilidad y retención de copias automáticas dependen del servicio y plan configurados; confírmalas en Cloudflare. Exportaciones manuales:

```bash
wrangler d1 export allport-db --local --output=backup_$(date +%Y%m%d).sql
wrangler d1 export allport-db-staging --env preview --output=backup_staging_$(date +%Y%m%d).sql
wrangler d1 export allport-db-production --env production --output=backup_prod_$(date +%Y%m%d).sql
```

Los archivos exportados contienen datos clínicos; deben cifrarse, almacenarse en un destino seguro con acceso restringido y no guardarse en el repositorio.

### Restauración D1

```bash
wrangler d1 execute allport-db --local --file=backup_20260101.sql
wrangler d1 execute allport-db-staging --env preview --file=backup_20260101.sql
```

Antes de restaurar en producción:

1. Validar el archivo SQL con una herramienta compatible con SQLite (`PRAGMA integrity_check` no funciona mediante `wrangler d1 execute`).
2. Restaurar primero en staging y comprobar claves foráneas con `npm run db:verify:local -- --remote --env preview`.
3. Documentar la ventana de mantenimiento y notificar al equipo.

## 8. Backups de R2

R2 no tiene snapshots automáticos nativos ni hay una rutina de backup en el repositorio. Estrategia recomendada, pendiente de implementar y verificar:

1. **Replicación entre buckets:** Worker con Cron Trigger que copie objetos nuevos o modificados a un bucket de backup en otra región o cuenta.
2. **Exportación periódica:** listar con `wrangler r2 object list` y descargar a almacenamiento externo cifrado.
3. **Retención de 30 días:** regla de ciclo de vida en el bucket de backup.

El bucket de backup debe ser privado, sin dominio público y con acceso restringido por IAM.

## 9. Restauración de R2 (manual; validar antes de usar)

Si se elimina un objeto accidentalmente:

1. Comprobar si existe en el bucket de backup.
2. Copiarlo al bucket principal con la misma clave (`patients/{patient_id}/{uuid_v4}`).
3. Verificar que los metadatos de `patient_files` coinciden con el objeto restaurado.
4. Si se perdieron los metadatos, insertar manualmente la fila en D1 con los datos del backup.

## 10. Rollback de código

1. Identificar el despliegue anterior en Cloudflare Pages (Deployments → historial).
2. Usar "Rollback to this deployment" o:
   ```bash
   wrangler pages deployment rollback <DEPLOYMENT_ID> --project-name allport
   ```
3. Verificar `GET /api/health` y los flujos clave.
4. Si el rollback implica una migración, aplicar manualmente la reversión antes de revertir el código.

Las migraciones D1 son aditivas y no tienen reversión automática; documentar cualquier cambio destructivo antes de aplicarlo.

## 11. Observabilidad recomendada

| Herramienta | Uso |
|---|---|
| Cloudflare Workers Logs | Logs operativos en tiempo real |
| Cloudflare Analytics | Tráfico, errores y latencia por ruta |
| Cloudflare Logpush | Exportar logs a S3/R2/Datadog/etc. con retención de 30 días |
| Alertas de estado | Cloudflare Notifications para errores 5xx > umbral |

Métricas mínimas: tasa de errores 5xx y latencia p95 por ruta, intentos de login fallidos (`error_label: "Unauthorized"`) y peticiones con `429`.
