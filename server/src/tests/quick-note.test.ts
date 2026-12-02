process.env.NODE_ENV = 'test';

import http from 'http';
import dotenv from 'dotenv';
import app from '../index';
import { AuthService } from '../services/auth.service';

dotenv.config();

async function runQuickNoteTests() {
  console.log('=== RUNNING QUICK NOTES CRUD & VALIDATION TEST SUITE ===\n');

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

  let testPatientId: number = 0;
  let createdNoteId: number = 0;

  try {
    // SETUP: Create a test patient
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: 'Paciente',
          last_name: 'NotasTest',
          dob: '1990-05-15',
        }),
      });
      const data: any = await res.json();
      testPatientId = data.id;
      assert(res.status === 201 && testPatientId > 0, 'SETUP: Test patient created successfully');
    }

    // 1. GET /api/quick-notes without auth returns 401
    {
      const res = await fetch(`${baseUrl}/api/quick-notes`);
      assert(res.status === 401, 'GET /api/quick-notes without token returns 401 Unauthorized');
    }

    // 2. POST /api/quick-notes rejects empty body with 400
    {
      const res = await fetch(`${baseUrl}/api/quick-notes`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data: any = await res.json();
      assert(res.status === 400, 'POST /api/quick-notes rejects empty body with 400 Bad Request');
      assert(Array.isArray(data.details), 'Response contains validation error details array');
    }

    // 3. POST /api/quick-notes rejects non-existent patient_id with 400
    {
      const res = await fetch(`${baseUrl}/api/quick-notes`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: 999999,
          content: 'Nota para paciente fantasma',
        }),
      });
      assert(res.status === 400, 'POST /api/quick-notes rejects non-existent patient_id with 400');
    }

    // 4. POST /api/quick-notes creates note successfully (201)
    {
      const res = await fetch(`${baseUrl}/api/quick-notes`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: testPatientId,
          content: 'Paciente refiere leve mejoría en síntomas de ansiedad',
          category_tag: 'seguimiento',
        }),
      });
      const data: any = await res.json();
      createdNoteId = data.id;

      assert(res.status === 201, 'POST /api/quick-notes creates note and returns 201 Created');
      assert(typeof data.id === 'number', 'Created note has numeric ID');
      assert(data.patient_id === testPatientId, 'Note patient_id matches payload');
      assert(data.content === 'Paciente refiere leve mejoría en síntomas de ansiedad', 'Note content matches');
      assert(data.category_tag === 'seguimiento', 'Note category_tag matches');
      assert(data.patient_first_name === 'Paciente', 'Response includes joined patient first_name');
      assert(data.patient_last_name === 'NotasTest', 'Response includes joined patient last_name');
    }

    // 5. GET /api/quick-notes/:id returns note
    {
      const res = await fetch(`${baseUrl}/api/quick-notes/${createdNoteId}`, {
        headers: authHeader,
      });
      const data: any = await res.json();
      assert(res.status === 200, 'GET /api/quick-notes/:id returns 200 OK');
      assert(data.id === createdNoteId, 'Returned note ID matches requested ID');
      assert(data.content.includes('leve mejoría'), 'Note content is accurate');
    }

    // 6. GET /api/quick-notes/999999 returns 404
    {
      const res = await fetch(`${baseUrl}/api/quick-notes/999999`, {
        headers: authHeader,
      });
      assert(res.status === 404, 'GET /api/quick-notes/999999 returns 404 Not Found');
    }

    // 7. GET /api/quick-notes with query filters (patient_id, search)
    {
      const res = await fetch(`${baseUrl}/api/quick-notes?patient_id=${testPatientId}&search=ansiedad`, {
        headers: authHeader,
      });
      const data: any = await res.json();
      assert(res.status === 200, 'GET /api/quick-notes with filters returns 200 OK');
      assert(Array.isArray(data) && data.length >= 1, 'Search filter returns matching note');
      assert(data[0].id === createdNoteId, 'Matching note is the created one');
    }

    // 8. GET /api/patients/:patientId/quick-notes nested route
    {
      const res = await fetch(`${baseUrl}/api/patients/${testPatientId}/quick-notes`, {
        headers: authHeader,
      });
      const data: any = await res.json();
      assert(res.status === 200, 'GET /api/patients/:patientId/quick-notes returns 200 OK');
      assert(Array.isArray(data) && data.length >= 1, 'Nested route returns list for patient');
    }

    // 9. POST /api/patients/:patientId/quick-notes nested create
    {
      const res = await fetch(`${baseUrl}/api/patients/${testPatientId}/quick-notes`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: 'Recordatorio: traer consentimiento informado firmado',
          category_tag: 'admin',
        }),
      });
      const data: any = await res.json();
      assert(res.status === 201, 'POST /api/patients/:patientId/quick-notes creates note (201)');
      assert(data.patient_id === testPatientId, 'Nested note assigned to patient');
      assert(data.category_tag === 'admin', 'Nested note category_tag set');
    }

    // 10. PUT /api/quick-notes/:id updates note
    {
      const res = await fetch(`${baseUrl}/api/quick-notes/${createdNoteId}`, {
        method: 'PUT',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: 'Paciente reporta mejoría notable y buen descanso nocturno',
          category_tag: 'evolucion',
        }),
      });
      const data: any = await res.json();
      assert(res.status === 200, 'PUT /api/quick-notes/:id returns 200 OK');
      assert(data.content === 'Paciente reporta mejoría notable y buen descanso nocturno', 'Content updated');
      assert(data.category_tag === 'evolucion', 'Category tag updated');
    }

    // 11. PATCH /api/quick-notes/:id partially updates note
    {
      const res = await fetch(`${baseUrl}/api/quick-notes/${createdNoteId}`, {
        method: 'PATCH',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category_tag: 'destacado',
        }),
      });
      const data: any = await res.json();
      assert(res.status === 200, 'PATCH /api/quick-notes/:id returns 200 OK');
      assert(data.category_tag === 'destacado', 'Category tag updated via PATCH');
      assert(data.content.includes('notable'), 'Content preserved after PATCH');
    }

    // 12. PUT /api/quick-notes/999999 returns 404
    {
      const res = await fetch(`${baseUrl}/api/quick-notes/999999`, {
        method: 'PUT',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Inexistente' }),
      });
      assert(res.status === 404, 'PUT /api/quick-notes/999999 returns 404 Not Found');
    }

    // 13. DELETE /api/quick-notes/:id deletes note
    {
      const res = await fetch(`${baseUrl}/api/quick-notes/${createdNoteId}`, {
        method: 'DELETE',
        headers: authHeader,
      });
      const data: any = await res.json();
      assert(res.status === 200, 'DELETE /api/quick-notes/:id returns 200 OK');
      assert(data.id === createdNoteId, 'Delete response confirms deleted ID');

      // Verify it no longer exists
      const verifyRes = await fetch(`${baseUrl}/api/quick-notes/${createdNoteId}`, {
        headers: authHeader,
      });
      assert(verifyRes.status === 404, 'GET /api/quick-notes/:id returns 404 after deletion');
    }

    // 14. DELETE /api/quick-notes/999999 returns 404
    {
      const res = await fetch(`${baseUrl}/api/quick-notes/999999`, {
        method: 'DELETE',
        headers: authHeader,
      });
      assert(res.status === 404, 'DELETE /api/quick-notes/999999 returns 404 Not Found');
    }

    // CLEANUP: Delete test patient
    if (testPatientId > 0) {
      await fetch(`${baseUrl}/api/patients/${testPatientId}`, {
        method: 'DELETE',
        headers: authHeader,
      });
    }
  } finally {
    server.close();
  }

  console.log(`\n=== QUICK NOTE TEST RESULTS: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL QUICK NOTE TESTS PASSED!\n');
  }
}

runQuickNoteTests().catch((err) => {
  console.error('Fatal error during quick note tests:', err);
  process.exit(1);
});
