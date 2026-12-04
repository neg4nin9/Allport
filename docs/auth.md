# Autenticación y usuarios — Allport

Documento de la Fase 4. El contrato HTTP normativo sigue siendo
[`api-contract.md`](api-contract.md), sección 4.

## 1. Módulos

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/password.ts` | PBKDF2-SHA-256 con Web Crypto, formato autocontenido y política de contraseñas. |
| `functions/lib/auth.ts` | Cookie de sesión, hash del token, expiración, revocación, `requireAuth`, `requireRole` y `requireAdmin`. |
| `functions/lib/users.ts` | Forma pública de usuario, búsqueda, orden, paginación y comprobación de tutor/email. |
| `functions/api/auth/*` | `login`, `logout` y `me`. |
| `functions/api/users/*` | CRUD de usuarios y cambio de contraseña. |
| `functions/db/migrations/0004_auth_sessions.sql` | Tabla `auth_sessions`. |

## 2. Contraseñas

- Algoritmo: PBKDF2-SHA-256, 100 000 iteraciones, salt aleatorio de 16 bytes y
  hash de 32 bytes.
- Formato almacenado:
  `pbkdf2_sha256$<iteraciones>$<salt base64url>$<hash base64url>`.
- La verificación compara en tiempo constante y comparte formato con
  `scripts/lib/password.mjs` y el alta del primer administrador.
- Política pública: 8–128 caracteres, al menos una mayúscula y un dígito. La
  nueva contraseña debe ser distinta de la actual.
- El login con correo inexistente ejecuta igualmente una derivación para no
  revelar por tiempo si la cuenta existe. El mensaje de error es siempre
  `Correo o contraseña incorrectos.`

## 3. Sesiones

- Cookie `allport_session`: `HttpOnly`, `Path=/`, `Max-Age=86400`,
  `SameSite=Lax` en desarrollo y `SameSite=Strict` + `Secure` en producción.
- El token es aleatorio (32 bytes, base64url) y solo viaja en la cookie.
- D1 guarda su hash SHA-256 en `auth_sessions`, junto con `expires_at` y
  `revoked_at`. El token en claro nunca se persiste ni se devuelve en JSON.
- Cada petición protegida comprueba cookie, hash, expiración, revocación y que
  el usuario siga activo.
- `POST /api/auth/logout` revoca la sesión y borra la cookie; es idempotente.
- Cambiar la contraseña revoca las demás sesiones. Si el propio usuario cambia
  la suya, conserva la sesión desde la que realiza el cambio.
- Al eliminar un usuario, sus sesiones desaparecen en cascada.

## 4. Roles

`requireAuth` resuelve la sesión y `requireAdmin` restringe las operaciones de
usuarios al rol `admin`. El cambio de contraseña es la única excepción: lo puede
hacer el propio usuario o un administrador. La creación, edición, consulta
general y eliminación de usuarios rechazan a `therapist` y `assistant` con
`403`.

## 5. Reglas de negocio aplicadas

- Email único sin distinguir mayúsculas; duplicado devuelve `409`.
- `tutor_id` solo se acepta para `assistant` y debe ser un terapeuta activo.
- Al cambiar de `assistant` a otro rol, el tutor se limpia.
- No se puede eliminar la propia cuenta ni al último administrador activo.
- No se puede eliminar un usuario responsable de pacientes (`409`).
- Las respuestas usan la forma pública de usuario: nunca incluyen
  `password_hash`, tokens ni estado de sesión.

## 6. Límite de intentos

El contrato prevé `429` tras 5 intentos fallidos por IP+email en 15 minutos.
Ese control distribuido corresponde a la Fase 12 (rate limiting) y no se
implementa todavía en la Fase 4.

## 7. Verificación

Se comprobó por HTTP con `wrangler pages dev` y datos sintéticos:

- login correcto, incorrecto y genérico, cookie y ausencia de token/hash;
- `me`, sesión ausente y sesión revocada tras logout;
- listado, búsqueda, filtro por rol, paginación inválida y orden;
- rechazo de `therapist` y `assistant` en las rutas administrativas;
- alta, consulta, edición, cambio de rol/tutor, email duplicado y política de
  contraseña;
- cambio de contraseña propio y administrativo, contraseña actual incorrecta,
  confirmación distinta y nueva igual a la actual;
- autoeliminación, usuario con pacientes, eliminación correcta y 404 posterior;
- logout anónimo idempotente.

Resultado: 49 comprobaciones correctas. Las pruebas de integración permanentes
se añaden en la Fase 13.
