# Verificación del contrato — Fase 13

Este documento resume qué cubre la verificación automatizada del contrato de
API y qué queda pendiente de comprobar en staging.

## Ejecutar las pruebas

```bash
npm test
```

El comando ejecuta dos suites:

- `npm run test:files` comprueba fallos parciales al guardar y borrar archivos
  entre R2 y D1, mediante dobles de prueba.
- `npm run test:api` crea un estado local aislado, aplica las migraciones,
  carga datos sintéticos y recorre la API con los seis usuarios del seed.

La suite HTTP usa `.wrangler/state-phase13`; recrea ese estado en cada
ejecución. Para conservarlo, usa `npm run test:api -- --keep-state`. Para
cambiar el puerto, usa `npm run test:api -- --port 8795`. La suite de archivos
se ejecuta por separado con `npm run test:files`.

## Cobertura automatizada

La suite HTTP comprueba las rutas definidas en `docs/api-contract.md`, con
énfasis en:

- autenticación, cookies, errores y permisos para admin, terapeutas y
  asistentes con y sin tutor;
- acceso a pacientes y sus sesiones, citas, notas rápidas y archivos, incluido
  compartir, revocar y transferir acceso;
- validación, filtros, búsqueda, paginación, fechas clínicas y conflictos de
  agenda;
- subida y descarga privada de archivos, límites de tamaño y metadatos;
- notificaciones, dashboard, cabeceras de seguridad y forma de las respuestas
  de error.

La suite de archivos verifica los fallos de R2 y D1 que no se pueden provocar
fiablemente por HTTP: fallos al guardar o borrar, limpieza de objetos huérfanos
y registro en la cola de limpieza cuando también falla esa limpieza.

## Pendiente en staging

El recorrido desplegado sigue pendiente hasta que exista el entorno de staging
con D1 y R2. Al habilitarlo, usar únicamente datos sintéticos y comprobar:

- variables de entorno, migraciones y `/api/health`;
- inicio y cierre de sesión, cookies seguras y bloqueo de acceso;
- permisos, compartir, revocar y transferir pacientes;
- operaciones clínicas y resultados del dashboard frente a los listados;
- subida, descarga y borrado de archivos, incluidos tipos y tamaños límite;
- identificadores de petición, ausencia de secretos en respuestas y logs, y
  procedimientos de retención y restauración.

Registrar fecha, entorno, usuario ejecutor y resultado. Para el rate limit de
login, el sexto intento fallido dentro de 15 minutos responde `429`; el límite
se mantiene en memoria por instancia, así que el recorrido solo confirma el
comportamiento de una instancia.

## Cambios asociados a la fase

- Los mensajes de notificación vacíos o ausentes se normalizan a `null` antes
  de insertarlos en D1.
- El seed admite un destino de persistencia local y una contraseña efímera para
  las pruebas; rechaza destinos remotos.
- Los helpers de Wrangler propagan el destino local al ejecutar consultas,
  archivos SQL y migraciones.
- La verificación local de integridad comprueba el esquema, las migraciones,
  las claves foráneas y los conteos finales; Wrangler no permite ejecutar
  `PRAGMA integrity_check` mediante `d1 execute --local`.

## Limitaciones

- El rate limit está en memoria por instancia. Con varias instancias, cada una
  mantiene su propio contador. Para un límite distribuido, se requiere otra
  solución, como Durable Objects.
- La comprobación de `Content-Length` en desarrollo debe solicitar
  `Accept-Encoding: identity`, porque Wrangler puede comprimir la respuesta y
  sustituir esa cabecera.
- Retención, backups y restauración requieren comprobación operativa en un
  entorno desplegado; no quedan validados por las pruebas locales.
