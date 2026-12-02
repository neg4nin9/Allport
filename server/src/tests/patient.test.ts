process.env.NODE_ENV = 'test';

import http from 'http';
import dotenv from 'dotenv';
import app from '../index';
import { AuthService } from '../services/auth.service';

dotenv.config();

async function runPatientTests() {
  console.log('=== RUNNING PATIENTS CRUD & VALIDATION TEST SUITE ===\n');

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

  // Generate valid test JWT token
  const testToken = AuthService.generateToken({
    id: 1,
    email: 'admin@allport.com',
    role: 'admin',
    full_name: 'Admin User',
  });
  const authHeader = { Authorization: `Bearer ${testToken}` };

  try {
    // TEST 1: Unauthorized access without token (401)
    {
      const res = await fetch(`${baseUrl}/api/patients`);
      assert(res.status === 401, 'GET /api/patients without token returns 401 Unauthorized');
    }

    // TEST 2: Zod validation rejects missing required fields (400)
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json() as any;
      assert(res.status === 400, 'POST /api/patients rejects missing first_name and last_name with 400');
      assert(Array.isArray(data.details), 'Response includes validation error details array');
    }

    // TEST 3: Zod validation rejects invalid email format (400)
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: 'Carlos',
          last_name: 'Prueba',
          email: 'not-an-email',
        }),
      });
      assert(res.status === 400, 'POST /api/patients rejects invalid email format with 400');
    }

    // TEST 4: Successful patient creation (201)
    let createdPatientId: number = 0;
    {
      const newPatientPayload = {
        first_name: 'Laura',
        last_name: 'Mendez',
        dob: '1990-05-15',
        phone: '555-987-6543',
        email: 'laura.mendez@example.com',
        emergency_contact_name: 'Roberto Mendez',
        emergency_contact_phone: '555-111-2222',
        medical_history: 'Alergia a la penicilina',
      };

      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify(newPatientPayload),
      });
      const data = await res.json() as any;

      assert(res.status === 201, 'POST /api/patients creates patient and returns 201 Created');
      assert(typeof data.id === 'number', 'Created patient has numeric ID');
      assert(data.first_name === 'Laura', 'Patient first_name matches payload');
      assert(data.last_name === 'Mendez', 'Patient last_name matches payload');
      assert(data.medical_history === 'Alergia a la penicilina', 'Patient medical_history saved correctly');

      createdPatientId = data.id;
    }

    // TEST 5: Get patient by ID (200)
    {
      const res = await fetch(`${baseUrl}/api/patients/${createdPatientId}`, {
        headers: authHeader,
      });
      const data = await res.json() as any;

      assert(res.status === 200, 'GET /api/patients/:id returns 200 OK');
      assert(data.id === createdPatientId, 'Returned patient ID matches requested ID');
      assert(data.email === 'laura.mendez@example.com', 'Patient email matches stored value');
    }

    // TEST 6: Get patient by non-existent ID (404)
    {
      const res = await fetch(`${baseUrl}/api/patients/999999`, {
        headers: authHeader,
      });
      assert(res.status === 404, 'GET /api/patients/999999 returns 404 Not Found');
    }

    // TEST 7: Search patients by name (GET /api/patients?search=...)
    {
      const res = await fetch(`${baseUrl}/api/patients?search=Mendez`, {
        headers: authHeader,
      });
      const data = await res.json() as any[];

      assert(res.status === 200, 'GET /api/patients?search=Mendez returns 200 OK');
      assert(Array.isArray(data), 'Search returns an array');
      const found = data.some((p) => p.id === createdPatientId);
      assert(found, 'Search results include the created patient by last_name');
    }

    // TEST 8: Search with no matches returns empty array
    {
      const res = await fetch(`${baseUrl}/api/patients?search=PersonaInexistenteXYZ123`, {
        headers: authHeader,
      });
      const data = await res.json() as any[];

      assert(res.status === 200, 'Search with no matches returns 200 OK');
      assert(Array.isArray(data) && data.length === 0, 'Search with no matches returns empty array');
    }

    // TEST 9: Update patient with PUT (200)
    {
      const updatePayload = {
        phone: '555-000-9999',
        medical_history: 'Alergia a la penicilina y asma leve',
      };

      const res = await fetch(`${baseUrl}/api/patients/${createdPatientId}`, {
        method: 'PUT',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify(updatePayload),
      });
      const data = await res.json() as any;

      assert(res.status === 200, 'PUT /api/patients/:id returns 200 OK');
      assert(data.phone === '555-000-9999', 'Patient phone successfully updated');
      assert(data.medical_history === 'Alergia a la penicilina y asma leve', 'Patient medical_history updated');
      assert(data.first_name === 'Laura', 'Unmodified fields remain intact');
    }

    // TEST 10: Update non-existent patient returns 404
    {
      const res = await fetch(`${baseUrl}/api/patients/999999`, {
        method: 'PUT',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({ first_name: 'Test' }),
      });
      assert(res.status === 404, 'PUT /api/patients/999999 returns 404 Not Found');
    }

    // Security Test: Non-admin cannot delete patient (403 Forbidden)
    {
      const therapistToken = AuthService.generateToken({
        id: 2,
        email: 'therapist@allport.com',
        role: 'therapist',
        full_name: 'Dr. Terapeuta Test',
      });
      const therapistHeader = { Authorization: `Bearer ${therapistToken}` };

      const res = await fetch(`${baseUrl}/api/patients/${createdPatientId}`, {
        method: 'DELETE',
        headers: therapistHeader,
      });
      assert(res.status === 403, 'DELETE /api/patients/:id denies non-admin with 403 Forbidden');
    }

    // TEST 11: Delete patient (200)
    {
      const res = await fetch(`${baseUrl}/api/patients/${createdPatientId}`, {
        method: 'DELETE',
        headers: authHeader,
      });
      const data = await res.json() as any;

      assert(res.status === 200, 'DELETE /api/patients/:id returns 200 OK');
      assert(data.message === 'Patient deleted successfully', 'Delete returns success message');

      // Verify patient no longer exists
      const verifyRes = await fetch(`${baseUrl}/api/patients/${createdPatientId}`, {
        headers: authHeader,
      });
      assert(verifyRes.status === 404, 'GET /api/patients/:id returns 404 after deletion');
    }

    // TEST 12: Delete non-existent patient returns 404
    {
      const res = await fetch(`${baseUrl}/api/patients/999999`, {
        method: 'DELETE',
        headers: authHeader,
      });
      assert(res.status === 404, 'DELETE /api/patients/999999 returns 404 Not Found');
    }
  } catch (err) {
    console.error('Patient tests encountered error:', err);
    failed++;
  } finally {
    server.close();
  }

  console.log(`\n=== PATIENT TEST RESULTS: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL PATIENT TESTS PASSED!\n');
    process.exit(0);
  }
}

runPatientTests();
