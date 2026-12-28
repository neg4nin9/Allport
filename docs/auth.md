# Autenticación y usuarios — Allport

Consulta la autenticación y los usuarios en el [contrato HTTP](api-contract.md#4-autenticación-y-usuarios).

## 1. Contraseñas

- PBKDF2-SHA-256 con 100 000 iteraciones, salt aleatorio de 16 bytes y hash de 32 bytes.
- La verificación compara en tiempo constante. El alta del primer administrador utiliza el mismo formato.
- Política pública: 8–128 caracteres, al menos una mayúscula y un dígito. La nueva contraseña debe ser distinta de la actual.
- El inicio de sesión devuelve `Correo o contraseña incorrectos.` cuando las credenciales no son válidas, sin revelar si existe la cuenta.

## 2. Sesiones

- Cookie `allport_session`: `HttpOnly`, `Path=/`, `Max-Age=86400`, `SameSite=Lax` en desarrollo y `SameSite=Strict` + `Secure` en producción.
- El token es aleatorio (32 bytes en base64url) y solo viaja en la cookie. D1 guarda su hash SHA-256 en `auth_sessions` con `expires_at` y `revoked_at`; el token en claro nunca se persiste ni se devuelve en JSON.
- Cada petición protegida comprueba cookie, hash, expiración, revocación y que el usuario siga activo.
- `POST /api/auth/logout` revoca la sesión y borra la cookie; es idempotente.
- Cambiar la contraseña revoca las demás sesiones. Si el propio usuario cambia la suya, conserva la sesión actual; un reinicio administrativo las revoca todas.
- Al eliminar una cuenta se revocan sus sesiones y se eliminan en cascada; la autoeliminación limpia la cookie.

## 3. Roles y reglas aplicadas

- `requireAuth` resuelve la sesión; `requireRole`, `requireAdmin` y los helpers de pacientes restringen cada operación según la [matriz de permisos del contrato](api-contract.md#23-matriz-de-permisos-por-recurso).
- Email único sin distinguir mayúsculas; un duplicado devuelve `409`.
- `tutor_id` solo se acepta para `assistant` y debe ser un terapeuta activo; al cambiar de rol, el tutor se limpia.
- La autoeliminación exige `current_password`. No se puede eliminar al último administrador activo ni a un usuario responsable de pacientes (`409`).
- La cuenta de administración protegida, si está configurada, no se puede eliminar ni degradar desde la API.
- Las respuestas usan la forma pública y nunca incluyen `password_hash`, tokens ni estado de sesión.
- El inicio de sesión aplica un límite de intentos. Consulta los límites operativos en [operaciones](operations.md).

## 4. Verificación

Ejecuta `npm test` para verificar la suite. Consulta su alcance en [`verification.md`](verification.md).
