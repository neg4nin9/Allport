# Verificación

La suite automatizada comprueba la API sobre recursos locales aislados. El contrato de la API está en [api-contract.md](api-contract.md).

## Pruebas locales

La suite HTTP requiere `client/dist`. Compila el cliente si esa salida no existe o está desactualizada.

```bash
npm run build:client
npm test
```

`npm test` ejecuta las pruebas de fallos de archivos y las pruebas de integración HTTP. También pueden ejecutarse por separado.

```bash
npm run test:files
npm run test:api
```

La suite HTTP reemplaza su estado temporal local al iniciar, aplica migraciones, carga datos sintéticos y arranca un servidor. Comprueba claves foráneas y conteos durante la ejecución. Por defecto elimina el estado temporal al terminar. `--keep-state` lo conserva al finalizar, pero la siguiente ejecución vuelve a crearlo.

Para elegir un puerto o conservar el estado al finalizar:

```bash
npm run test:api -- --port 8791 --keep-state
```

## Cobertura

- Respuestas, errores, paginación, filtros y cabeceras de seguridad.
- Autenticación, sesiones, usuarios y permisos por rol.
- Pacientes, accesos compartidos, transferencias, archivado y purga.
- Sesiones clínicas, citas, notas rápidas y sus validaciones.
- Archivos, descargas, borrado y fallos parciales de almacenamiento.
- Notificaciones, dashboard y coherencia con los listados del usuario.
- Integridad referencial y limpieza de los datos temporales de la suite.

## Validación manual en staging

Usar únicamente datos sintéticos y credenciales temporales. Confirmar la configuración del entorno antes de aplicar migraciones o cargar datos.

- [ ] Verificar la disponibilidad del servicio y sus recursos.
- [ ] Comprobar el inicio y cierre de sesión, las opciones de seguridad de la cookie y el rechazo de una sesión revocada.
- [ ] Verificar los permisos de cada rol, incluido el acceso del asistente sin tutor, y el comportamiento de compartir, revocar y transferir pacientes.
- [ ] Crear y editar sesiones, citas, notas y notificaciones. Comprobar filtros, paginación y coherencia del dashboard con los listados.
- [ ] Verificar la subida, descarga y eliminación de archivos admitidos, el rechazo de archivos inválidos y las cabeceras de descarga.
- [ ] Revisar que las respuestas y los registros no expongan datos sensibles y que incluyan el identificador de petición cuando corresponda.
- [ ] Comprobar las políticas de retención, respaldo y restauración según [operations.md](operations.md).
- [ ] Registrar fecha, entorno y resultado de cada comprobación.

## Límites de las pruebas

El limitador de peticiones opera por instancia. La suite local no verifica un límite global entre instancias. La comprobación de cabeceras de descarga solicita la respuesta sin compresión.
