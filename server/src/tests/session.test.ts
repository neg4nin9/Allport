process.env.NODE_ENV = 'test';

import http from 'http';
import dotenv from 'dotenv';
import app from '../index';
import { AuthService } from '../services/auth.service';

dotenv.config();

async function runSessionTests() {
  console.log('=== RUNNING SESSIONS (SOAP) CRUD & VALIDATION TEST SUITE ===\n');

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
    full_name: 'Admin User',
  });
  const authHeader = { Authorization: `Bearer ${testToken}` };

  // We need a patient to attach sessions to
  let testPatientId: number = 0;
  let createdSessionId: number = 0;

  try {
    // SETUP: Create a test patient
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: 'Paciente',
          last_name: 'SesionTest',
          dob: '1985-03-20',
          phone: '555-123-4567',
        }),
      });
      const data = await res.json() as any;
      testPatientId = data.id;
      assert(res.status === 201, 'SETUP: Test patient created successfully');
    }

    // TEST 1: Unauthorized access without token (401)
    {
      const res = await fetch(`${baseUrl}/api/sessions`);
      assert(res.status === 401, 'GET /api/sessions without token returns 401 Unauthorized');
    }

    // TEST 2: Zod validation rejects missing required fields (400)
    {
      const res = await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json() as any;
      assert(res.status === 400, 'POST /api/sessions rejects missing patient_id with 400');
      assert(Array.isArray(data.details), 'Response includes validation error details array');
    }

    // TEST 3: Successful session creation (201)
    {
      const sessionPayload = {
        patient_id: testPatientId,
        session_date: '2026-11-10T10:00:00.000Z',
        subjective: 'El paciente reporta ansiedad persistente durante la última semana.',
        objective: 'Se observa inquietud motora y dificultad para mantener contacto visual.',
        assessment: 'Trastorno de ansiedad generalizada (TAG) – episodio moderado.',
        plan: 'Continuar terapia cognitivo-conductual semanal. Evaluar referencia a psiquiatría.',
        general_notes: 'El paciente muestra buena disposición al proceso terapéutico.',
      };

      const res = await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify(sessionPayload),
      });
      const data = await res.json() as any;

      assert(res.status === 201, 'POST /api/sessions creates session and returns 201 Created');
      assert(typeof data.id === 'number', 'Created session has numeric ID');
      assert(data.patient_id === testPatientId, 'Session patient_id matches payload');
      assert(data.therapist_id === 1, 'Session therapist_id auto-populated from authenticated user');
      assert(data.subjective === sessionPayload.subjective, 'Session subjective (S) field matches');
      assert(data.objective === sessionPayload.objective, 'Session objective (O) field matches');
      assert(data.assessment === sessionPayload.assessment, 'Session assessment (A) field matches');
      assert(data.plan === sessionPayload.plan, 'Session plan (P) field matches');
      assert(data.patient_first_name === 'Paciente', 'Response includes joined patient first_name');
      assert(data.therapist_name !== undefined, 'Response includes joined therapist_name');

      createdSessionId = data.id;
    }

    // TEST 4: Get session by ID (200)
    {
      const res = await fetch(`${baseUrl}/api/sessions/${createdSessionId}`, {
        headers: authHeader,
      });
      const data = await res.json() as any;

      assert(res.status === 200, 'GET /api/sessions/:id returns 200 OK');
      assert(data.id === createdSessionId, 'Returned session ID matches requested ID');
      assert(data.general_notes !== null, 'Session general_notes is present');
    }

    // TEST 5: Get session by non-existent ID (404)
    {
      const res = await fetch(`${baseUrl}/api/sessions/999999`, {
        headers: authHeader,
      });
      assert(res.status === 404, 'GET /api/sessions/999999 returns 404 Not Found');
    }

    // TEST 6: List sessions filtered by patient_id
    {
      const res = await fetch(`${baseUrl}/api/sessions?patient_id=${testPatientId}`, {
        headers: authHeader,
      });
      const data = await res.json() as any[];

      assert(res.status === 200, 'GET /api/sessions?patient_id=... returns 200 OK');
      assert(Array.isArray(data), 'Filtered sessions response is an array');
      assert(data.length > 0, 'Filtered sessions include at least the created session');
      const found = data.some((s) => s.id === createdSessionId);
      assert(found, 'Filtered results contain the created session');
    }

    // TEST 7: Nested route - GET /api/patients/:patientId/sessions
    {
      const res = await fetch(`${baseUrl}/api/patients/${testPatientId}/sessions`, {
        headers: authHeader,
      });
      const body = await res.json() as any;

      assert(res.status === 200, 'GET /api/patients/:patientId/sessions returns 200 OK');
      assert(Array.isArray(body.data), 'Nested route returns data array');
      assert(typeof body.total === 'number', 'Nested route returns total count');
      assert(body.data.length > 0, 'Nested route includes sessions for the patient');
    }

    // TEST 8: Update session SOAP fields with PUT (200)
    {
      const updatePayload = {
        subjective: 'Paciente reporta mejoría en niveles de ansiedad.',
        plan: 'Reducir frecuencia a sesiones quincenales. Mantener ejercicios de respiración.',
      };

      const res = await fetch(`${baseUrl}/api/sessions/${createdSessionId}`, {
        method: 'PUT',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify(updatePayload),
      });
      const data = await res.json() as any;

      assert(res.status === 200, 'PUT /api/sessions/:id returns 200 OK');
      assert(data.subjective === updatePayload.subjective, 'Session subjective updated successfully');
      assert(data.plan === updatePayload.plan, 'Session plan updated successfully');
      assert(data.objective !== null, 'Unmodified SOAP fields remain intact (objective)');
      assert(data.assessment !== null, 'Unmodified SOAP fields remain intact (assessment)');
    }

    // TEST 9: Update non-existent session returns 404
    {
      const res = await fetch(`${baseUrl}/api/sessions/999999`, {
        method: 'PUT',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjective: 'Test' }),
      });
      assert(res.status === 404, 'PUT /api/sessions/999999 returns 404 Not Found');
    }

    // TEST 10: Create a second session for same patient (to test multiple sessions)
    {
      const res = await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: testPatientId,
          session_date: '2026-11-17T10:00:00.000Z',
          subjective: 'Segunda sesión de seguimiento.',
        }),
      });
      assert(res.status === 201, 'POST /api/sessions creates second session for same patient');

      // Verify count via nested route
      const listRes = await fetch(`${baseUrl}/api/patients/${testPatientId}/sessions`, {
        headers: authHeader,
      });
      const listBody = await listRes.json() as any;
      assert(listBody.total === 2, 'Patient now has 2 total sessions');
    }

    // Security Test: Non-admin cannot spoof therapist_id
    {
      const therapistToken = AuthService.generateToken({
        id: 1,
        email: 'therapist@allport.com',
        role: 'therapist',
        full_name: 'Dr. Terapeuta Test',
      });
      const therapistHeader = { Authorization: `Bearer ${therapistToken}` };

      const res = await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { ...therapistHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: testPatientId,
          therapist_id: 9999, // Attempt to spoof therapist_id
          session_date: '2026-11-18T10:00:00.000Z',
          subjective: 'Intento de suplantar therapist_id.',
        }),
      });
      assert(res.status === 201, 'POST /api/sessions by therapist succeeds (201)');
      const data = await res.json() as any;
      assert(data.therapist_id === 1, 'therapist_id forced to authenticated user ID (prevented spoofing)');
    }

    // Security Test: Assistant role cannot create or update session (403 Forbidden)
    {
      const assistantToken = AuthService.generateToken({
        id: 99,
        email: 'assistant@allport.com',
        role: 'assistant',
        full_name: 'Asistente Test',
      });
      const assistantHeader = { Authorization: `Bearer ${assistantToken}` };

      const createRes = await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { ...assistantHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: testPatientId,
          session_date: '2026-11-18T10:00:00.000Z',
          subjective: 'Intento no autorizado de asistente.',
        }),
      });
      assert(createRes.status === 403, 'POST /api/sessions denies assistant role with 403 Forbidden');

      const updateRes = await fetch(`${baseUrl}/api/sessions/${createdSessionId}`, {
        method: 'PUT',
        headers: { ...assistantHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjective: 'Edición no autorizada' }),
      });
      assert(updateRes.status === 403, 'PUT /api/sessions/:id denies assistant role with 403 Forbidden');
    }

    // Security Test: Therapist role cannot delete session (403 Forbidden, only admin allowed)
    {
      const therapistToken = AuthService.generateToken({
        id: 1,
        email: 'therapist@allport.com',
        role: 'therapist',
        full_name: 'Dr. Terapeuta Test',
      });
      const therapistHeader = { Authorization: `Bearer ${therapistToken}` };

      const res = await fetch(`${baseUrl}/api/sessions/${createdSessionId}`, {
        method: 'DELETE',
        headers: therapistHeader,
      });
      assert(res.status === 403, 'DELETE /api/sessions/:id denies therapist role with 403 Forbidden');
    }

    // TEST 11: Delete session (200)
    {
      const res = await fetch(`${baseUrl}/api/sessions/${createdSessionId}`, {
        method: 'DELETE',
        headers: authHeader,
      });
      const data = await res.json() as any;

      assert(res.status === 200, 'DELETE /api/sessions/:id returns 200 OK');
      assert(data.message === 'Session deleted successfully', 'Delete returns success message');

      // Verify session no longer exists
      const verifyRes = await fetch(`${baseUrl}/api/sessions/${createdSessionId}`, {
        headers: authHeader,
      });
      assert(verifyRes.status === 404, 'GET /api/sessions/:id returns 404 after deletion');
    }

    // TEST 12: Delete non-existent session returns 404
    {
      const res = await fetch(`${baseUrl}/api/sessions/999999`, {
        method: 'DELETE',
        headers: authHeader,
      });
      assert(res.status === 404, 'DELETE /api/sessions/999999 returns 404 Not Found');
    }

    // CLEANUP: Delete test patient (cascade deletes remaining sessions)
    {
      await fetch(`${baseUrl}/api/patients/${testPatientId}`, {
        method: 'DELETE',
        headers: authHeader,
      });
    }
  } catch (err) {
    console.error('Session tests encountered error:', err);
    failed++;
  } finally {
    server.close();
  }

  console.log(`\n=== SESSION TEST RESULTS: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL SESSION TESTS PASSED!\n');
    process.exit(0);
  }
}

runSessionTests();
