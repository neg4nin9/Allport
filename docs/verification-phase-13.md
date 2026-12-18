# Verificación — Allport

Cobertura automatizada de la API y checklist de validación en staging. El contrato normativo es [`api-contract.md`](api-contract.md).

## 1. Ejecución

```bash
npm test
```

Encadena dos suites:

| Suite | Archivo | Qué cubre |
|---|---|---|
| Fallos R2/D1 | `scripts/test-file-failures.mjs` | Ramas de consistencia de `api-contract.md` §9.11 con dobles de `Database` y `FILES`. |
| Integración HTTP | `scripts/test-api.mjs` | Endpoints reales sobre `wrangler pages dev`, D1 local aislado y R2 local. |

La suite HTTP requiere `client/dist` (`npm run build:client` si no existe). Después:

1. elimina y recrea `.wrangler/state-phase13`;
2. aplica todas las migraciones desde cero y comprueba el esquema;
3. carga el seed sintético con una contraseña efímera (`ALLPORT_SEED_PASSWORD`);
4. arranca `wrangler pages dev` en el puerto 8791;
5. recorre los endpoints con los seis usuarios del seed;
6. verifica la integridad referencial final y restaura los conteos iniciales.

Opciones útiles:

```bash
npm run test:api -- --keep-state   # conserva .wrangler/state-phase13
npm run test:api -- --port 8795    # usa otro puerto
npm run test:files                 # solo fallos parciales R2/D1
```

## 2. Cobertura

- **Convenciones:** envoltorios de éxito y error, `request_id`, cabeceras de seguridad, paginación, orden, búsqueda escapada y códigos HTTP (incluidos `429` tras 5 fallos de login en la misma instancia y `503` con fallos simulados).
- **Sesiones y usuarios:** login/logout/`me`, cookies, CRUD de usuarios, política de contraseñas, tutores, cambio de contraseña con revocación selectiva y borrado con restricciones.
- **Pacientes y accesos:** alcance por rol, `403`/`404`, archivado y purga, compartir/revocar/transferir con auditoría.
- **Sesiones, citas y notas:** alcance por rol, filtros, validaciones, solapamiento de citas, transiciones de estado y rutas anidadas.
- **Archivos:** allowlist, límites, clave R2, descarga con cabeceras, borrado y ramas de fallo R2/D1.
- **Notificaciones y dashboard:** visibilidad, filtros, destinatarios, permisos de edición y coherencia de conteos con los listados del mismo usuario.
- **Operación:** retención y backups son verificaciones manuales descritas en [`operations.md`](operations.md) y [`database.md`](database.md).

## 3. Checklist manual en staging

> **Estado:** pendiente. El proyecto de Cloudflare Pages y los recursos D1/R2 de staging aún no existen; hasta entonces no hay entorno desplegado. Usar solo datos sintéticos.

### Preparación

- [ ] Confirmar `APP_ENV=staging`, `CLINIC_TIMEZONE=America/Mexico_City` y `CORS_ORIGINS`.
- [ ] Aplicar migraciones con `npm run db:migrate:staging` y cargar un seed sintético con contraseñas efímeras.
- [ ] Comprobar que no hay credenciales ni datos clínicos en logs.

### Salud y autenticación

- [ ] `GET /api/health` devuelve `200`, bindings `DB`/`FILES` y entorno `staging`.
- [ ] Login de los cuatro perfiles; cookie `HttpOnly`, `Secure`, `SameSite=Strict` y sin datos de sesión en el cuerpo.
- [ ] Logout revoca la sesión y la cookie reutilizada devuelve `401`.
- [ ] Seis intentos fallidos de login desde la misma IP y correo devuelven `429` (una sola instancia).

### Autorización y datos clínicos

- [ ] Repetir la matriz de acceso de pacientes con los cuatro perfiles y verificar `403` del asistente sin tutor en todos los recursos clínicos.
- [ ] Compartir, revocar y transferir un paciente; comprobar accesos y auditoría.
- [ ] Crear y editar sesión SOAP, cita, nota rápida y notificación; comprobar listados anidados, paginación y ventanas de fecha.
- [ ] Verificar el dashboard contra los listados del mismo usuario.

### Archivos R2

- [ ] Subir PDF, JPG, PNG, WEBP, DOC, DOCX y TXT (`201`); rechazar `.exe`, MIME discordante y archivos mayores de 25 MiB.
- [ ] Descargar un archivo y comprobar cuerpo, nombre, CSP `sandbox`, `Cache-Control: private, no-store` y que la clave R2 solo se expone al admin.
- [ ] Borrar el archivo y comprobar `404` en metadatos y descarga.

### Operación

- [ ] Revisar `X-Request-Id` en respuestas correctas y de error, y confirmar ausencia de trazas, SQL y secretos.
- [ ] Comprobar retención y borrado según [`operations.md`](operations.md).
- [ ] Registrar fecha, entorno, usuario ejecutor y resultado de cada bloque.

## 4. Limitaciones conocidas

- El rate limit de login es en memoria por instancia; las pruebas lo verifican en una sola instancia y en producción multi-instancia el límite efectivo es `N × 5` (ver [`operations.md`](operations.md) §3).
- Las descargas usan `Content-Length`; el proxy de `wrangler pages dev` comprime si el cliente anuncia gzip y sustituye esa cabecera por `Transfer-Encoding`. La prueba envía `Accept-Encoding: identity`.
- La retención, los backups y la restauración son comprobaciones operativas manuales sobre un entorno desplegado.
