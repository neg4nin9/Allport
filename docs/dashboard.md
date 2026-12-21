# Dashboard — Allport

Contrato HTTP: [`api-contract.md`](api-contract.md), secciones 1.2, 2 y 11.

## 1. Alcance

Los endpoints de estadísticas y citas usan `clinicalScope` (`functions/lib/patients.ts`), el mismo alcance que pacientes, sesiones y citas: `admin` ve todo, `therapist` lo propio y compartido, `assistant` lo de su tutor y lo compartido con el tutor, y `assistant` sin tutor recibe `403` antes de cualquier lectura clínica.

Las condiciones de acceso se aplican en SQL (`WHERE`), por lo que ningún conteo suma registros fuera del alcance.

## 2. Respuestas

`GET /api/dashboard/stats` devuelve las cinco cifras definidas en el contrato §11.1. `todayAppointments` incluye cualquier estado; `pendingAppointments` exige `status = 'pending'` y `start_datetime >= inicio de hoy` en zona clínica, sin límite superior; `recentPatients` cubre las últimas 7×24 h.

`GET /api/dashboard/today-appointments` devuelve las citas visibles del día (cualquier estado), ordenadas por `start_datetime ASC, id ASC`. `patient_name` concatena nombre y apellido. La respuesta también incluye `patient_id`, título, horario, estado y color del tipo de cita.

## 3. Carga de trabajo

`GET /api/dashboard/workload` devuelve, solo para administradores, los pacientes activos, las sesiones del mes y los pacientes con frecuencia vencida por terapeuta activo. El conteo de vencidos omite pacientes sin sesiones previas o sin frecuencia definida.

## 4. Fecha local

El día se calcula con `clinicToday`, `clinicDayStartIso` y `clinicDayEndIso` (`functions/lib/time.ts`), que usan `CLINIC_TIMEZONE` (por defecto `America/Mexico_City`) mediante `Intl.DateTimeFormat`, incluido el horario de verano. No se usa la zona del servidor ni del navegador; cambiar la variable solo modifica los límites de día, no reescribe datos.

## 5. Verificación

La suite vigente se ejecuta con `npm test`; alcance en [`verification-phase-13.md`](verification-phase-13.md).
