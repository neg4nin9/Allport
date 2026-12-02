process.env.NODE_ENV = 'test';

import http from 'http';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import app from '../index';
import { AuthService } from '../services/auth.service';

dotenv.config();

async function runPatientFileTests() {
  console.log('=== RUNNING PATIENT FILES (UPLOADS & DOWNLOADS) TEST SUITE ===\n');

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
  let uploadedFileId: number = 0;
  let uploadedFilePath: string = '';

  try {
    // SETUP: Create a test patient
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: 'Paciente',
          last_name: 'ArchivosTest',
          dob: '1992-08-20',
        }),
      });
      const data: any = await res.json();
      testPatientId = data.id;
      assert(res.status === 201 && testPatientId > 0, 'SETUP: Test patient created successfully');
    }

    // 1. GET /api/files without auth returns 401
    {
      const res = await fetch(`${baseUrl}/api/files`);
      assert(res.status === 401, 'GET /api/files without token returns 401 Unauthorized');
    }

    // 2. POST /api/files/upload without file returns 400
    {
      const formData = new FormData();
      formData.append('patient_id', String(testPatientId));

      const res = await fetch(`${baseUrl}/api/files/upload`, {
        method: 'POST',
        headers: authHeader,
        body: formData,
      });
      assert(res.status === 400, 'POST /api/files/upload without file returns 400 Bad Request');
    }

    // 3. POST /api/files/upload with file but missing patient_id returns 400
    {
      const formData = new FormData();
      const fileContent = 'Contenido sin paciente';
      const blob = new Blob([fileContent], { type: 'text/plain' });
      formData.append('file', blob, 'test_orphaned.txt');

      const res = await fetch(`${baseUrl}/api/files/upload`, {
        method: 'POST',
        headers: authHeader,
        body: formData,
      });
      assert(res.status === 400, 'POST /api/files/upload missing patient_id returns 400 Validation Error');
    }

    // 4. POST /api/files/upload with non-existent patient returns 400
    {
      const formData = new FormData();
      formData.append('patient_id', '999999');
      const blob = new Blob(['Prueba archivo'], { type: 'text/plain' });
      formData.append('file', blob, 'test_ghost.txt');

      const res = await fetch(`${baseUrl}/api/files/upload`, {
        method: 'POST',
        headers: authHeader,
        body: formData,
      });
      assert(res.status === 400, 'POST /api/files/upload rejects non-existent patient with 400');
    }

    // Security Test: Reject dangerous executable (.exe)
    {
      const formData = new FormData();
      formData.append('patient_id', String(testPatientId));
      const blob = new Blob(['MZ executable content'], { type: 'application/x-msdownload' });
      formData.append('file', blob, 'malware.exe');

      const res = await fetch(`${baseUrl}/api/files/upload`, {
        method: 'POST',
        headers: authHeader,
        body: formData,
      });
      assert(res.status === 400, 'POST /api/files/upload rejects .exe file with 400 Bad Request');
    }

    // Security Test: Reject unpermitted MIME type / script (.sh)
    {
      const formData = new FormData();
      formData.append('patient_id', String(testPatientId));
      const blob = new Blob(['#!/bin/bash\necho test'], { type: 'application/x-sh' });
      formData.append('file', blob, 'script.sh');

      const res = await fetch(`${baseUrl}/api/files/upload`, {
        method: 'POST',
        headers: authHeader,
        body: formData,
      });
      assert(res.status === 400, 'POST /api/files/upload rejects .sh script with 400 Bad Request');
    }

    // 5. POST /api/files/upload successfully uploads file (201)
    {
      const testFileContent = 'Informe Clínico: Paciente presenta evolución favorable en sesión.';
      const formData = new FormData();
      formData.append('patient_id', String(testPatientId));
      const blob = new Blob([testFileContent], { type: 'text/plain' });
      formData.append('file', blob, 'informe_clinico_01.txt');

      const res = await fetch(`${baseUrl}/api/files/upload`, {
        method: 'POST',
        headers: authHeader,
        body: formData,
      });

      const data: any = await res.json();
      uploadedFileId = data.id;
      uploadedFilePath = data.path;

      assert(res.status === 201, 'POST /api/files/upload returns 201 Created');
      assert(typeof data.id === 'number', 'Created file record has numeric ID');
      assert(data.patient_id === testPatientId, 'Recorded patient_id matches');
      assert(data.original_name === 'informe_clinico_01.txt', 'Recorded original_name matches');
      assert(typeof data.filename === 'string' && data.filename.length > 0, 'Filename generated on server');
      assert(data.mime_type === 'text/plain', 'MIME type recorded correctly');
      assert(data.size > 0, 'File size recorded in bytes');
      assert(typeof data.created_at === 'string', 'Timestamp created_at present');
      assert(data.patient_first_name === 'Paciente', 'Response includes joined patient first_name');
      assert(data.patient_last_name === 'ArchivosTest', 'Response includes joined patient last_name');

      // Verify physical file exists on disk
      assert(fs.existsSync(uploadedFilePath), 'Physical file was saved onto disk in uploads directory');
    }

    // 6. GET /api/files/:id returns file metadata
    {
      const res = await fetch(`${baseUrl}/api/files/${uploadedFileId}`, {
        headers: authHeader,
      });
      const data: any = await res.json();
      assert(res.status === 200, 'GET /api/files/:id returns 200 OK');
      assert(data.id === uploadedFileId, 'Metadata ID matches requested ID');
      assert(data.original_name === 'informe_clinico_01.txt', 'Metadata original_name is accurate');
    }

    // 7. GET /api/files/999999 returns 404
    {
      const res = await fetch(`${baseUrl}/api/files/999999`, {
        headers: authHeader,
      });
      assert(res.status === 404, 'GET /api/files/999999 returns 404 Not Found');
    }

    // 8. GET /api/files with query filter patient_id
    {
      const res = await fetch(`${baseUrl}/api/files?patient_id=${testPatientId}`, {
        headers: authHeader,
      });
      const data: any = await res.json();
      assert(res.status === 200, 'GET /api/files?patient_id=... returns 200 OK');
      assert(Array.isArray(data) && data.length >= 1, 'Returns array containing uploaded file');
      assert(data[0].id === uploadedFileId, 'Matching file ID matches uploaded file');
    }

    // 9. GET /api/files/patient/:patientId returns files for patient
    {
      const res = await fetch(`${baseUrl}/api/files/patient/${testPatientId}`, {
        headers: authHeader,
      });
      const data: any = await res.json();
      assert(res.status === 200, 'GET /api/files/patient/:patientId returns 200 OK');
      assert(Array.isArray(data) && data.length >= 1, 'Patient endpoint returns files array');
    }

    // 10. POST /api/patients/:patientId/files upload via nested route
    let nestedFileId: number = 0;
    {
      const nestedBlob = new Blob(['Consentimiento informado firmado electrónicamente'], {
        type: 'text/plain',
      });
      const formData = new FormData();
      formData.append('file', nestedBlob, 'consentimiento_firmado.txt');

      const res = await fetch(`${baseUrl}/api/patients/${testPatientId}/files`, {
        method: 'POST',
        headers: authHeader,
        body: formData,
      });
      const data: any = await res.json();
      nestedFileId = data.id;

      assert(res.status === 201, 'POST /api/patients/:patientId/files creates file (201)');
      assert(data.patient_id === testPatientId, 'Nested route correctly assigned file to patient');
      assert(data.original_name === 'consentimiento_firmado.txt', 'Original name is accurate');
    }

    // 11. GET /api/patients/:patientId/files nested route
    {
      const res = await fetch(`${baseUrl}/api/patients/${testPatientId}/files`, {
        headers: authHeader,
      });
      const data: any = await res.json();
      assert(res.status === 200, 'GET /api/patients/:patientId/files returns 200 OK');
      assert(data.length === 2, 'Patient now has 2 files attached');
    }

    // 12. GET /api/files/:id/download downloads physical file content
    {
      const res = await fetch(`${baseUrl}/api/files/${uploadedFileId}/download`, {
        headers: authHeader,
      });
      assert(res.status === 200, 'GET /api/files/:id/download returns 200 OK');
      const text = await res.text();
      assert(
        text.includes('Paciente presenta evolución favorable'),
        'Downloaded file content matches uploaded content'
      );
      const disposition = res.headers.get('content-disposition');
      assert(
        disposition !== null && disposition.includes('informe_clinico_01.txt'),
        'Content-Disposition header includes original filename'
      );
    }

    // Security Test: Assistant role cannot delete file (403 Forbidden)
    {
      const assistantToken = AuthService.generateToken({
        id: 99,
        email: 'assistant@allport.com',
        role: 'assistant',
        full_name: 'Asistente Test',
      });
      const assistantHeader = { Authorization: `Bearer ${assistantToken}` };

      const res = await fetch(`${baseUrl}/api/files/${uploadedFileId}`, {
        method: 'DELETE',
        headers: assistantHeader,
      });
      assert(res.status === 403, 'DELETE /api/files/:id denies assistant role with 403 Forbidden');
    }

    // 13. DELETE /api/files/:id deletes DB record AND removes physical file from disk
    {
      const res = await fetch(`${baseUrl}/api/files/${uploadedFileId}`, {
        method: 'DELETE',
        headers: authHeader,
      });
      const data: any = await res.json();
      assert(res.status === 200, 'DELETE /api/files/:id returns 200 OK');
      assert(data.id === uploadedFileId, 'Delete response confirms deleted ID');

      // Verify physical file was removed from disk
      assert(!fs.existsSync(uploadedFilePath), 'Physical file unlinked from disk upon deletion');

      // Verify DB record no longer exists
      const verifyRes = await fetch(`${baseUrl}/api/files/${uploadedFileId}`, {
        headers: authHeader,
      });
      assert(verifyRes.status === 404, 'GET /api/files/:id returns 404 after deletion');
    }

    // 14. Clean up second file
    if (nestedFileId > 0) {
      await fetch(`${baseUrl}/api/files/${nestedFileId}`, {
        method: 'DELETE',
        headers: authHeader,
      });
    }

    // 15. DELETE /api/files/999999 returns 404
    {
      const res = await fetch(`${baseUrl}/api/files/999999`, {
        method: 'DELETE',
        headers: authHeader,
      });
      assert(res.status === 404, 'DELETE /api/files/999999 returns 404 Not Found');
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

  console.log(`\n=== PATIENT FILE TEST RESULTS: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL PATIENT FILE TESTS PASSED!\n');
  }
}

runPatientFileTests().catch((err) => {
  console.error('Fatal error during patient file tests:', err);
  process.exit(1);
});
