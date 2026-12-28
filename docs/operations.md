# Operación — Allport

Guía de operación, copias y recuperación. Los plazos y servicios pendientes se indican como propuestas.

## 1. Cabeceras de seguridad

El contrato de la API describe las cabeceras comunes y las de producción en [`api-contract.md`](api-contract.md). Las descargas añaden las cabeceras descritas en [`files.md`](files.md).

## 2. CORS

Por defecto cliente y API comparten origen; no se emite CORS. Si se separan, configurar `CORS_ORIGINS` en `wrangler.jsonc` o como variable de entorno con orígenes separados por coma:

```
CORS_ORIGINS=https://app.example.com,https://staging.example.com
```

Sin comodines. La allowlist habilita `credentials`, métodos `GET, POST, PUT, PATCH, DELETE, OPTIONS`, cabeceras `Content-Type, X-Request-Id` y preflight `204` con `Access-Control-Max-Age: 86400`.

## 3. Rate limiting

Los límites de acceso, uso de la API y subidas se describen en [`api-contract.md`](api-contract.md).

El contador vive en memoria por instancia. No garantiza un límite global cuando hay varias instancias. Un contador distribuido requiere infraestructura adicional.

## 4. Secretos y variables

- Configura los secretos mediante el gestor de secretos del entorno de despliegue. Evita incluirlos en el repositorio o en archivos de configuración versionados.
- Para desarrollo local se usa `.dev.vars` (ignorado por git).
- Variables no sensibles en `wrangler.jsonc`: `APP_ENV` (`development`, `preview`, `production`), `CLINIC_TIMEZONE` (IANA) y `CORS_ORIGINS` (vacío = mismo origen).
- Para crear el primer administrador, consulta [`database.md`](database.md).

## 5. Logs operativos

Las peticiones se registran en JSON con identificador, método, ruta sin parámetros de consulta, estado y duración. Pueden incluir ID y rol del usuario y una etiqueta de error. En producción los errores inesperados omiten el mensaje y la traza.

Cloudflare puede capturar la salida de consola. La retención no se configura en el código; confirmar el plazo en la cuenta.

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

La disponibilidad y retención de copias automáticas dependen del servicio y plan configurados. Confírmalas en Cloudflare. Para una exportación manual, sustituye las variables por los valores del entorno autorizado.

```bash
wrangler d1 export "$D1_DATABASE" --remote --env "$DEPLOY_ENV" --output="$BACKUP_FILE"
```

Los archivos exportados contienen datos clínicos; deben cifrarse, almacenarse en un destino seguro con acceso restringido y no guardarse en el repositorio.

### Restauración D1

```bash
wrangler d1 execute "$D1_DATABASE" --remote --env "$DEPLOY_ENV" --file="$BACKUP_FILE"
```

Antes de restaurar en producción:

1. Validar el archivo SQL con una herramienta compatible con SQLite (`PRAGMA integrity_check` no funciona mediante `wrangler d1 execute`).
2. Restaurar primero en un entorno de prueba y comprobar las claves foráneas con `PRAGMA foreign_key_check;`.
3. Documentar la ventana de mantenimiento y notificar al equipo.

## 8. Backups de R2

R2 no tiene snapshots automáticos nativos ni hay una rutina de backup en el repositorio. Estrategia recomendada, pendiente de implementar y verificar:

1. **Replicación entre buckets:** Worker con Cron Trigger que copie objetos nuevos o modificados a un bucket de backup en otra región o cuenta.
2. **Exportación periódica:** definir un proceso de inventario y copia a almacenamiento externo cifrado.
3. **Retención de 30 días:** regla de ciclo de vida en el bucket de backup.

El bucket de backup debe ser privado, sin dominio público y con acceso restringido por IAM.

## 9. Restauración de R2 (manual; validar antes de usar)

Si se elimina un objeto accidentalmente:

1. Comprobar si existe en el bucket de backup.
2. Copiarlo al bucket principal con su clave original.
3. Verificar que los metadatos de `patient_files` coinciden con el objeto restaurado.
4. Si se perdieron los metadatos, recuperarlos desde una copia validada antes de modificar la base de datos.

## 10. Rollback de código

1. Identificar el despliegue anterior en Cloudflare Pages (Deployments → historial).
2. Revisar la compatibilidad del código anterior con el esquema actual y preparar una recuperación de datos si hace falta.
3. Usar "Rollback to this deployment" en Cloudflare Pages.
4. Verificar `GET /api/health` y los flujos clave.

Las migraciones D1 no tienen reversión automática en el proyecto. Cualquier cambio de esquema requiere un plan específico antes del rollback.

## 11. Observabilidad recomendada

| Herramienta | Uso |
|---|---|
| Cloudflare Workers Logs | Logs operativos en tiempo real |
| Cloudflare Analytics | Tráfico, errores y latencia por ruta |
| Cloudflare Logpush | Exportar logs a S3/R2/Datadog/etc. con retención de 30 días |
| Alertas de estado | Cloudflare Notifications para errores 5xx > umbral |

Métricas mínimas: tasa de errores 5xx y latencia p95 por ruta, intentos de login fallidos (`error_label: "Unauthorized"`) y peticiones con `429`.
