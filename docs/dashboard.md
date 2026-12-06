# Dashboard — Allport

Documento de la Fase 11. El contrato HTTP normativo sigue siendo
[`api-contract.md`](api-contract.md), secciones 1.2, 2 y 11.

## 1. Módulos

| Archivo | Responsabilidad |
|---|---|
| `functions/lib/dashboard.ts` | Conteos y listado de citas del día con alcance clínico y zona horaria. |
| `functions/api/dashboard/stats.ts` | `GET /api/dashboard/stats`. |
| `functions/api/dashboard/today-appointments.ts` | `GET /api/dashboard/today-appointments`. |

## 2. Alcance por rol

Ambos endpoints usan `clinicalScope` (`functions/lib/patients.ts`), el mismo
alcance que pacientes, sesiones y citas:

| Rol | Datos visibles |
|---|---|
| `admin` | Todos los pacientes y sus registros. |
| `therapist` | Pacientes propios y compartidos con él. |
| `assistant` con tutor | Pacientes del tutor y compartidos con el tutor. |
| `assistant` sin tutor | `403` antes de cualquier lectura clínica. |

Las condiciones de acceso se aplican en SQL (`WHERE`) en todas las consultas,
de modo que ningún conteo suma registros fuera del alcance del usuario.

## 3. `GET /api/dashboard/stats`

Respuesta 200:

```json
{
  "totalPatients": 18,
  "todayAppointments": 4,
  "pendingAppointments": 2,
  "totalSessions": 76,
  "recentPatients": 3
}
```

Definiciones aplicadas:

- **`totalPatients`:** pacientes visibles (propios + compartidos; para
  asistente, los del tutor + compartidos con el tutor).
- **`todayAppointments`:** citas visibles con `start_datetime` entre el inicio
  y el último milisegundo del día actual en `CLINIC_TIMEZONE`, cualquier estado.
- **`pendingAppointments`:** citas visibles con `status = 'pending'` y
  `start_datetime >= inicio de hoy` en zona clínica, sin límite superior.
- **`totalSessions`:** sesiones de pacientes visibles.
- **`recentPatients`:** pacientes visibles creados en las últimas 7×24 h
  (`created_at >= ahora − 7 días`).

Errores: `401` sin sesión válida; `403` asistente sin tutor.

## 4. `GET /api/dashboard/today-appointments`

Respuesta 200:

```json
{
  "appointments": [
    {
      "id": 200,
      "title": "Sesión de seguimiento",
      "start_datetime": "2026-12-04T16:00:00.000Z",
      "end_datetime": "2026-12-04T17:00:00.000Z",
      "status": "confirmed",
      "type_color": "#3B82F6",
      "patient_name": "Ana Ruiz",
      "patient_id": 42
    }
  ]
}
```

- Se incluyen todas las citas del día (cualquier estado) y solo las visibles.
- Orden: `start_datetime ASC, id ASC`.
- `patient_name` concatena nombre y apellido; no se exponen otros datos del
  paciente ni campos internos.
- Errores: `401` sin sesión válida; `403` asistente sin tutor.

## 5. Fecha local y zona horaria

El día se calcula con `clinicToday`, `clinicDayStartIso` y `clinicDayEndIso`
(`functions/lib/time.ts`), que usan `CLINIC_TIMEZONE` (por defecto
`America/Mexico_City`) mediante `Intl.DateTimeFormat`, incluido el horario de
verano. No se usa la zona horaria del servidor ni la del navegador, y cambiar
la variable no reescribe datos: solo cambia los límites de día.

## 6. Verificación

Se ejecutaron 64 comprobaciones HTTP con `wrangler pages dev` sobre D1 local y
los datos sintéticos de la Fase 2:

- respuesta `401` sin cookie de sesión en ambos endpoints;
- `admin`, tres terapeutas y asistente con tutor reciben cifras concordantes
  con sus registros visibles; el asistente sin tutor recibe `403`;
- los conteos de pacientes, sesiones y citas coinciden con los listados
  filtrados por el mismo alcance (admin 6/7; Laura y Andrea 4/5; Carlos 2/2;
  Marta 2/3);
- `pendingAppointments` solo cuenta `pending` desde el inicio de hoy (admin 2;
  Laura/Andrea/Marta 1; Carlos 0);
- `recentPatients` respeta la ventana de 7×24 h (admin 3; resto 1);
- `todayAppointments` coincide en cada rol con la longitud de
  `today-appointments`;
- `today-appointments` devuelve solo citas del día en zona clínica, con todos
  los estados, forma pública exacta (sin campos internos) y orden
  `start_datetime ASC, id ASC`;
- `patient_name` se compone de nombre y apellido.

Al finalizar se recargaron los datos sintéticos y `npm run db:verify:local`
confirmó `foreign_key_check: OK` con los conteos originales (6 pacientes, 7
sesiones, 7 citas). Las pruebas permanentes de integración se añaden en la
Fase 13.
