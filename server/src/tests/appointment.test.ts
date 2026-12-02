process.env.NODE_ENV = 'test';

import http from 'http';
import dotenv from 'dotenv';
import app from '../index';
import { AuthService } from '../services/auth.service';

dotenv.config();

async function runAppointmentTests() {
  console.log('=== RUNNING APPOINTMENTS / CALENDAR TEST SUITE ===\n');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to obtain test server address');
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;
  console.log(`[Test Server] Running on ${baseUrl}\n`);

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, extraInfo?: string) {
    if (condition) {
      console.log(`✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`✗ FAIL: ${testName}`);
      if (extraInfo) console.error(`  Details: ${extraInfo}`);
      failed++;
    }
  }

  // Generate valid test JWT token (admin user, id=1)
  const testToken = AuthService.generateToken({
    id: 1,
    email: 'admin@allport.com',
    role: 'admin',
    full_name: 'Dra. Elena Rostova',
  });
  const authHeader = { Authorization: `Bearer ${testToken}` };

  let testPatientId: number = 0;
  let createdAppointmentId: number = 0;

  try {
    // SETUP: Create a test patient
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: 'Mateo',
          last_name: 'CalendarioTest',
          dob: '1992-07-15',
          phone: '555-987-6543',
          email: 'mateo.calendario@test.com',
        }),
      });
      const data = (await res.json()) as any;
      testPatientId = data.id;
      assert(res.status === 201 && testPatientId > 0, 'SETUP: Test patient created successfully');
    }

    // 1. Authentication check
    {
      const res = await fetch(`${baseUrl}/api/appointments`);
      assert(res.status === 401, 'GET /api/appointments without token returns 401 Unauthorized');
    }

    // 2. Validation: missing required fields
    {
      const res = await fetch(`${baseUrl}/api/appointments`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert(res.status === 400, 'POST /api/appointments rejects empty body with 400 Bad Request');
      const data = (await res.json()) as any;
      assert(Array.isArray(data.details), 'Response contains validation error details array');
    }

    // 3. Validation: end_datetime before start_datetime
    {
      const res = await fetch(`${baseUrl}/api/appointments`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: testPatientId,
          title: 'Cita Inválida',
          start_datetime: '2026-11-20T15:00:00Z',
          end_datetime: '2026-11-20T14:00:00Z', // Before start!
        }),
      });
      assert(res.status === 400, 'POST /api/appointments rejects end_datetime prior to start_datetime');
    }

    // 4. Validation: non-existent patient_id
    {
      const res = await fetch(`${baseUrl}/api/appointments`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: 999999,
          title: 'Cita Paciente Inexistente',
          start_datetime: '2026-11-20T10:00:00Z',
          end_datetime: '2026-11-20T11:00:00Z',
        }),
      });
      assert(res.status === 400, 'POST /api/appointments rejects non-existent patient_id with 400');
    }

    // 5. Valid appointment creation (auto-assign therapist_id from req.user)
    {
      const res = await fetch(`${baseUrl}/api/appointments`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: testPatientId,
          title: 'Sesión Psicoterapéutica Semanal',
          start_datetime: '2026-11-20T10:00:00Z',
          end_datetime: '2026-11-20T11:00:00Z',
          status: 'confirmed',
          type_color: '#10B981',
          notes: 'Primera sesión de seguimiento del plan conductual.',
        }),
      });
      assert(res.status === 201, 'POST /api/appointments creates appointment and returns 201 Created');
      const data = (await res.json()) as any;
      createdAppointmentId = data.id;

      assert(typeof createdAppointmentId === 'number', 'Created appointment has numeric ID');
      assert(data.title === 'Sesión Psicoterapéutica Semanal', 'Appointment title matches payload');
      assert(data.patient_id === testPatientId, 'Appointment patient_id matches payload');
      assert(data.therapist_id === 1, 'Appointment therapist_id auto-assigned from authenticated user');
      assert(data.status === 'confirmed', 'Appointment status is confirmed');
      assert(data.type_color === '#10B981', 'Appointment type_color matches');
      assert(data.patient_first_name === 'Mateo', 'Response includes joined patient first_name');
      assert(data.patient_last_name === 'CalendarioTest', 'Response includes joined patient last_name');
      assert(data.therapist_name === 'Dra. Elena Rostova', 'Response includes joined therapist_name');
    }

    // 6. GET /api/appointments/:id
    {
      const res = await fetch(`${baseUrl}/api/appointments/${createdAppointmentId}`, {
        headers: authHeader,
      });
      assert(res.status === 200, 'GET /api/appointments/:id returns 200 OK');
      const data = (await res.json()) as any;
      assert(data.id === createdAppointmentId, 'Returned appointment ID matches requested ID');
      assert(data.notes === 'Primera sesión de seguimiento del plan conductual.', 'Notes match stored value');
    }

    // 7. GET /api/appointments/:id for non-existent ID
    {
      const res = await fetch(`${baseUrl}/api/appointments/999999`, {
        headers: authHeader,
      });
      assert(res.status === 404, 'GET /api/appointments/999999 returns 404 Not Found');
    }

    // 8. GET /api/appointments (all appointments)
    {
      const res = await fetch(`${baseUrl}/api/appointments`, {
        headers: authHeader,
      });
      assert(res.status === 200, 'GET /api/appointments returns 200 OK');
      const data = (await res.json()) as any;
      assert(Array.isArray(data), 'GET /api/appointments returns an array');
      const found = data.some((a: any) => a.id === createdAppointmentId);
      assert(found, 'Appointments list includes the created appointment');
    }

    // 9. GET /api/appointments with date range filter (startDate, endDate)
    {
      // Matching range
      const resMatching = await fetch(
        `${baseUrl}/api/appointments?startDate=2026-11-20T00:00:00Z&endDate=2026-11-20T23:59:59Z`,
        { headers: authHeader }
      );
      assert(resMatching.status === 200, 'GET /api/appointments?startDate=...&endDate=... returns 200');
      const dataMatching = (await resMatching.json()) as any;
      const foundMatching = dataMatching.some((a: any) => a.id === createdAppointmentId);
      assert(foundMatching, 'Matching date range query includes the appointment');

      // Non-matching range
      const resNonMatching = await fetch(
        `${baseUrl}/api/appointments?startDate=2026-12-01T00:00:00Z&endDate=2026-12-02T00:00:00Z`,
        { headers: authHeader }
      );
      assert(resNonMatching.status === 200, 'GET /api/appointments with future range returns 200');
      const dataNonMatching = (await resNonMatching.json()) as any;
      const foundNonMatching = dataNonMatching.some((a: any) => a.id === createdAppointmentId);
      assert(!foundNonMatching, 'Non-matching date range query excludes the appointment');
    }

    // 10. GET /api/appointments with patient_id filter
    {
      const res = await fetch(`${baseUrl}/api/appointments?patient_id=${testPatientId}`, {
        headers: authHeader,
      });
      assert(res.status === 200, 'GET /api/appointments?patient_id=... returns 200');
      const data = (await res.json()) as any;
      assert(data.every((a: any) => a.patient_id === testPatientId), 'All returned items match patient_id');
    }

    // 11. GET /api/appointments with status filter
    {
      const res = await fetch(`${baseUrl}/api/appointments?status=confirmed`, {
        headers: authHeader,
      });
      assert(res.status === 200, 'GET /api/appointments?status=confirmed returns 200');
      const data = (await res.json()) as any;
      assert(data.every((a: any) => a.status === 'confirmed'), 'All returned items match status=confirmed');
    }

    // 12. Nested route GET /api/patients/:patientId/appointments
    {
      const res = await fetch(`${baseUrl}/api/patients/${testPatientId}/appointments`, {
        headers: authHeader,
      });
      assert(res.status === 200, 'GET /api/patients/:patientId/appointments returns 200 OK');
      const data = (await res.json()) as any;
      assert(Array.isArray(data), 'Nested patient appointments endpoint returns an array');
      assert(data.some((a: any) => a.id === createdAppointmentId), 'Nested results contain the created appointment');
    }

    // 13. PUT /api/appointments/:id (update appointment)
    {
      const res = await fetch(`${baseUrl}/api/appointments/${createdAppointmentId}`, {
        method: 'PUT',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Sesión Psicoterapéutica - Reprogramada',
          start_datetime: '2026-11-20T11:00:00Z',
          end_datetime: '2026-11-20T12:00:00Z',
          notes: 'Horario ajustado a petición del paciente.',
        }),
      });
      assert(res.status === 200, 'PUT /api/appointments/:id returns 200 OK');
      const data = (await res.json()) as any;
      assert(data.title === 'Sesión Psicoterapéutica - Reprogramada', 'Title updated successfully');
      assert(data.start_datetime === '2026-11-20T11:00:00Z', 'Start time updated successfully');
      assert(data.end_datetime === '2026-11-20T12:00:00Z', 'End time updated successfully');
      assert(data.notes === 'Horario ajustado a petición del paciente.', 'Notes updated successfully');
      assert(data.status === 'confirmed', 'Unmodified status preserved');
    }

    // 14. PATCH /api/appointments/:id (partial update)
    {
      const res = await fetch(`${baseUrl}/api/appointments/${createdAppointmentId}`, {
        method: 'PATCH',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type_color: '#EF4444',
        }),
      });
      assert(res.status === 200, 'PATCH /api/appointments/:id returns 200 OK');
      const data = (await res.json()) as any;
      assert(data.type_color === '#EF4444', 'Type color updated via PATCH');
      assert(data.title === 'Sesión Psicoterapéutica - Reprogramada', 'Other fields retained');
    }

    // 15. PATCH /api/appointments/:id/status (dedicated status endpoint)
    {
      const res = await fetch(`${baseUrl}/api/appointments/${createdAppointmentId}/status`, {
        method: 'PATCH',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'completed',
        }),
      });
      assert(res.status === 200, 'PATCH /api/appointments/:id/status returns 200 OK');
      const data = (await res.json()) as any;
      assert(data.status === 'completed', 'Appointment status updated to completed');
    }

    // 16. PUT /api/appointments/999999 returns 404
    {
      const res = await fetch(`${baseUrl}/api/appointments/999999`, {
        method: 'PUT',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Nonexistent' }),
      });
      assert(res.status === 404, 'PUT /api/appointments/999999 returns 404 Not Found');
    }

    // 17. DELETE /api/appointments/:id
    {
      const res = await fetch(`${baseUrl}/api/appointments/${createdAppointmentId}`, {
        method: 'DELETE',
        headers: authHeader,
      });
      assert(res.status === 200, 'DELETE /api/appointments/:id returns 200 OK');
      const data = (await res.json()) as any;
      assert(data.id === createdAppointmentId, 'Delete response confirms deleted ID');

      // Verify it no longer exists
      const checkRes = await fetch(`${baseUrl}/api/appointments/${createdAppointmentId}`, {
        headers: authHeader,
      });
      assert(checkRes.status === 404, 'GET /api/appointments/:id returns 404 after deletion');
    }

    // 18. DELETE /api/appointments/999999 returns 404
    {
      const res = await fetch(`${baseUrl}/api/appointments/999999`, {
        method: 'DELETE',
        headers: authHeader,
      });
      assert(res.status === 404, 'DELETE /api/appointments/999999 returns 404 Not Found');
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    console.log('\n[Test Server] Closed');
  }

  console.log(`\n=== APPOINTMENT TEST RESULTS: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL APPOINTMENT TESTS PASSED!\n');
  }
}

runAppointmentTests().catch((err) => {
  console.error('Fatal error during appointment tests:', err);
  process.exit(1);
});
