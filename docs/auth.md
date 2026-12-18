# Autenticación y usuarios — Allport

Contrato HTTP: [`api-contract.md`](api-contract.md), sección 4.

## 1. Contraseñas

- PBKDF2-SHA-256 con 100 000 iteraciones, salt aleatorio de 16 bytes y hash de 32 bytes.
- Formato almacenado: `pbkdf2_sha256$<iteraciones>$<salt base64url>$<hash base64url>`. La verificación compara en tiempo constante y es compatible con `scripts/lib/password.mjs` y con el alta del primer administrador.
- Política pública: 8–128 caracteres, al menos una mayúscula y un dígito. La nueva contraseña debe ser distinta de la actual.
- El login con correo inexistente ejecuta igualmente una derivación para no revelar por tiempo si la cuenta existe; el mensaje de error es siempre `Correo o contraseña incorrectos.`

## 2. Sesiones

- Cookie `allport_session`: `HttpOnly`, `Path=/`, `Max-Age=86400`, `SameSite=Lax` en desarrollo y `SameSite=Strict` + `Secure` en producción.
- El token es aleatorio (32 bytes en base64url) y solo viaja en la cookie. D1 guarda su hash SHA-256 en `auth_sessions` con `expires_at` y `revoked_at`; el token en claro nunca se persiste ni se devuelve en JSON.
- Cada petición protegida comprueba cookie, hash, expiración, revocación y que el usuario siga activo.
- `POST /api/auth/logout` revoca la sesión y borra la cookie; es idempotente.
- Cambiar la contraseña revoca las demás sesiones. Si el propio usuario cambia la suya, conserva la sesión actual; un reinicio administrativo las revoca todas.
- Al eliminar una cuenta se revocan sus sesiones y se eliminan en cascada; la autoeliminación limpia la cookie.

## 3. Roles y reglas aplicadas

- `requireAuth` resuelve la sesión; `requireRole`, `requireAdmin` y los helpers de pacientes restringen cada operación según la matriz del contrato (§2.3).
- Email único sin distinguir mayúsculas; un duplicado devuelve `409`.
- `tutor_id` solo se acepta para `assistant` y debe ser un terapeuta activo; al cambiar de rol, el tutor se limpia.
- La autoeliminación exige `current_password`. No se puede eliminar al último administrador activo ni a un usuario responsable de pacientes (`409`).
- Si `OWNER_ADMIN_EMAIL` está configurado, esa cuenta no se puede eliminar ni degradar desde la API.
- Las respuestas usan la forma pública y nunca incluyen `password_hash`, tokens ni estado de sesión.
- El límite de intentos de login (5 fallos por IP+email en 15 minutos) se implementa en `functions/lib/rate-limit.ts`; sus limitaciones están en [`operations.md`](operations.md) §3.

## 4. Verificación

La suite vigente se ejecuta con `npm test`; alcance en [`verification-phase-13.md`](verification-phase-13.md).
