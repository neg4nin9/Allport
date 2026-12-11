# Operación — Allport

Guía operativa de seguridad y procedimientos. Las recomendaciones que no estén implementadas se identifican como tales.

---

## 1. Cabeceras de seguridad

Todas las respuestas incluyen (`functions/lib/http.ts` + `functions/lib/security.ts`):

```
X-Request-Id: req_...
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Cache-Control: no-store
```

En producción (`APP_ENV=production`) se añaden:

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'self'; script-src 'self'; ...
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

Las descargas de archivos conservan `Cache-Control: private, no-store, max-age=0`
y añaden `Content-Security-Policy: sandbox` (ver `docs/files.md`).

---

## 2. CORS

Por defecto cliente y API comparten origen; no se emite ninguna cabecera CORS.

Si se separan, configurar `CORS_ORIGINS` en `wrangler.jsonc` (o como variable
de entorno en Cloudflare) con la lista de orígenes permitidos separados por
coma:

```
CORS_ORIGINS=https://app.example.com,https://staging.example.com
```

Reglas:
- Sin comodines.
- `credentials: true` implícito (la cookie de sesión lo requiere).
- Métodos: `GET, POST, PUT, PATCH, DELETE, OPTIONS`.
- Cabeceras permitidas: `Content-Type, X-Request-Id`.
- Preflight respondido con `204` y `Access-Control-Max-Age: 86400`.

---

## 3. Rate limiting

Implementado en `functions/lib/rate-limit.ts`.

| Ámbito | Límite | Ventana | Clave |
|---|---|---|---|
| Login | 5 intentos fallidos | 15 min | IP + email |
| API general | 300 peticiones | 1 min | session key (opaca) |
| Subidas | 20 archivos | 1 hora | user_id |

### Limitación conocida

El rate limiter es **en memoria por instancia**. Cloudflare Pages puede
ejecutar múltiples instancias en paralelo; cada una mantiene su propio
contador. El límite efectivo en producción con N instancias es `N × límite`.

Esto es aceptable como primera capa de defensa. Para un límite estricto
distribuido en producción:

1. Crear un Worker independiente con **Durable Objects** que exponga un
   endpoint interno de conteo.
2. Llamarlo desde Pages Functions vía `fetch` interno antes de procesar la
   petición.
3. También puede evaluarse un límite en el perímetro de Cloudflare; confirmar disponibilidad y plan vigente antes de adoptarlo.

---

## 4. Secretos

Reglas:
- Ningún secreto se guarda en el repositorio ni en `wrangler.jsonc`.
- Los secretos se configuran con `wrangler secret put <NAME> --env <ENV>`.
- Para desarrollo local se usa `.dev.vars` (ignorado por git).

Variables no sensibles declaradas en `wrangler.jsonc`:

| Variable | Descripción |
|---|---|
| `APP_ENV` | `development`, `staging` o `production` |
| `CLINIC_TIMEZONE` | Zona horaria de la clínica (IANA) |
| `CORS_ORIGINS` | Orígenes CORS permitidos (vacío = mismo origen) |

No hay contraseñas por defecto ni credenciales en el repositorio. El primer
administrador se crea con `npm run db:create-admin` (ver `README.md`).

---

## 5. Logs operativos

Implementado en `functions/lib/logger.ts`. Cada petición registra:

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

**Nunca se registran:** cuerpos clínicos, contraseñas, tokens, cookies,
nombres de pacientes, query strings (pueden contener búsquedas) ni claves R2
completas.

Los errores 500 inesperados registran adicionalmente `error_label`. En
producción no se incluye mensaje ni traza en el log (solo en Cloudflare
Workers Logs internos).

Los logs se emiten con `console.log` / `console.error` y Cloudflare Workers Logs los captura. El código no configura su retención; 30 días es una recomendación que debe confirmarse en la cuenta.

---

## 6. Retención de datos

> Propuesta sujeta a revisión legal y configuración operativa; estos plazos no se aplican automáticamente por el código actual.

| Dato | Retención | Acción al vencer |
|---|---|---|
| Pacientes y datos clínicos | 5 años desde última actividad | Anonimización o borrado definitivo con auditoría |
| Auditoría (`patient_transfers`) | 5 años | Borrado definitivo |
| Notificaciones | 1 año desde `remind_at` | Propuesta; no se identificó tarea automática |
| Sesiones de autenticación | 24 h o hasta logout | Borrado automático (limpieza oportunista en login) |
| Logs operativos | 30 días | Propuesta; confirmar retención del proveedor o destino configurado |
| Backups D1/R2 | 30 días | Objetivo recomendado; verificar configuración y cobertura de cada servicio |

Un `admin` puede archivar al paciente (`DELETE /api/patients/:id`) y luego eliminarlo definitivamente (`DELETE /api/patients/:id?permanent=true`). La retención de datos en copias de seguridad depende de la configuración efectiva; confirma el plazo antes de comunicarlo.

---

## 7. Backups de D1

La disponibilidad y retención de copias automáticas dependen del servicio y plan configurados; confírmalas en la cuenta de Cloudflare. Para exportaciones manuales:

```bash
# Exportar la base de datos local a un archivo SQL
wrangler d1 export allport-db --local --output=backup_$(date +%Y%m%d).sql

# Exportar staging
wrangler d1 export allport-db-staging --env preview --output=backup_staging_$(date +%Y%m%d).sql

# Exportar producción
wrangler d1 export allport-db-production --env production --output=backup_prod_$(date +%Y%m%d).sql
```

Los archivos exportados contienen datos clínicos; deben cifrarse y almacenarse
en un destino seguro con acceso restringido. No se guardan en el repositorio.

### Restauración D1

```bash
# Restaurar en local desde un backup SQL
wrangler d1 execute allport-db --local --file=backup_20260101.sql

# Restaurar en staging (requiere credenciales Cloudflare)
wrangler d1 execute allport-db-staging --env preview --file=backup_20260101.sql
```

Antes de restaurar en producción:
1. Validar el archivo SQL con una herramienta compatible con SQLite. `PRAGMA integrity_check` no se puede ejecutar mediante `wrangler d1 execute`.
2. Restaurar primero en staging y comprobar claves foráneas con `npm run db:verify:local -- --remote --env preview`.
3. Documentar la ventana de mantenimiento y notificar al equipo.

---

## 8. Backups de R2

R2 no tiene snapshots automáticos nativos. No hay una rutina de backup R2 en el repositorio; la siguiente es una estrategia recomendada, que requiere implementación y verificación:

1. **Replicación entre buckets:** usar un Worker programado (Cron Trigger) que
   copie objetos nuevos o modificados a un bucket de backup en otra región o
   cuenta.
2. **Exportación periódica:** listar objetos con `wrangler r2 object list` y
   descargarlos a almacenamiento externo cifrado.
3. **Retención de 30 días:** configurar una regla de ciclo de vida en el bucket
   de backup para eliminar objetos con más de 30 días.

Los objetos R2 contienen archivos clínicos; el bucket de backup debe ser
privado, sin dominio público y con acceso restringido por IAM.

---

## 9. Restauración de R2 (procedimiento manual; validar antes de usar)

Si un objeto se elimina accidentalmente:

1. Comprobar si existe en el bucket de backup.
2. Copiar el objeto al bucket principal con la misma clave
   (`patients/{patient_id}/{uuid_v4}`).
3. Verificar que los metadatos en D1 (`patient_files`) coinciden con el objeto
   restaurado.
4. Si los metadatos se perdieron, insertar manualmente la fila en D1 con los
   datos del backup.

---

## 10. Procedimiento de rollback de código

1. Identificar el despliegue anterior en el panel de Cloudflare Pages
   (Deployments → historial).
2. Hacer clic en "Rollback to this deployment" o usar:
   ```bash
   wrangler pages deployment rollback <DEPLOYMENT_ID> --project-name allport
   ```
3. Verificar `GET /api/health` y los flujos clave tras el rollback.
4. Si el rollback implica una migración de base de datos, aplicar la migración
   inversa manualmente antes de revertir el código.

> Las migraciones D1 son aditivas; no se incluyen migraciones de reversión
> automáticas. Documentar cualquier cambio destructivo antes de aplicarlo.

---

## 11. Observabilidad recomendada

| Herramienta | Uso |
|---|---|
| Cloudflare Workers Logs | Logs operativos en tiempo real |
| Cloudflare Analytics | Tráfico, errores y latencia por ruta |
| Cloudflare Logpush | Exportar logs a S3/R2/Datadog/etc. con retención 30 días |
| Alertas de estado | Configurar alertas en Cloudflare Notifications para errores 5xx > umbral |

Métricas mínimas a monitorizar:
- Tasa de errores 5xx por ruta.
- Latencia p95 por ruta.
- Intentos de login fallidos (campo `error_label: "Unauthorized"` en logs).
- Peticiones con `429` (rate limit alcanzado).
