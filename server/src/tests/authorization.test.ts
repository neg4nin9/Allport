process.env.NODE_ENV = 'test';

import http from 'http';
import fs from 'fs';
import dotenv from 'dotenv';
import app from '../index';
import { db } from '../db/connection';
import { runMigrations } from '../db/migrate';
import { AuthService } from '../services/auth.service';
import { UserService } from '../services/user.service';
import { canAccessPatient } from '../services/patient.service';

dotenv.config();

async function runAuthorizationTests() {
  console.log('=== RUNNING TUTORSHIP & IDOR AUTHORIZATION TEST SUITE ===\n');

  runMigrations(db);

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

  const uniqueSuffix = Date.now();
  const createdUserIds: number[] = [];
  const createdPatientIds: number[] = [];

  try {
    // -----------------------------------------------------------------------
    // 1. UserService tutor_id validation & assignment
    // -----------------------------------------------------------------------
    const adminUser = UserService.createUser({
      email: `authz-admin-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Admin Authz Test',
      role: 'admin',
    });
    createdUserIds.push(adminUser.id);

    const therapistA = UserService.createUser({
      email: `authz-therapist-a-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Dra. Terapeuta A',
      role: 'therapist',
    });
    createdUserIds.push(therapistA.id);

    const therapistB = UserService.createUser({
      email: `authz-therapist-b-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Dr. Terapeuta B',
      role: 'therapist',
    });
    createdUserIds.push(therapistB.id);

    const assistantWithTutor = UserService.createUser({
      email: `authz-assistant-a-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Asistente Con Tutor',
      role: 'assistant',
      tutor_id: therapistA.id,
    });
    createdUserIds.push(assistantWithTutor.id);

    assert(
      assistantWithTutor.tutor_id === therapistA.id &&
        assistantWithTutor.tutor_name === therapistA.full_name,
      'UserService.createUser assigns tutor_id and exposes tutor_name'
    );

    const allUsers = UserService.getAllUsers();
    const listedAssistant = allUsers.find((u) => u.id === assistantWithTutor.id);
    assert(
      listedAssistant?.tutor_id === therapistA.id &&
        listedAssistant?.tutor_name === therapistA.full_name,
      'UserService.getAllUsers exposes tutor_id and tutor_name via LEFT JOIN'
    );

    const assistantWithoutTutor = UserService.createUser({
      email: `authz-assistant-none-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Asistente Sin Tutor',
      role: 'assistant',
    });
    createdUserIds.push(assistantWithoutTutor.id);
    assert(
      assistantWithoutTutor.tutor_id === null && assistantWithoutTutor.tutor_name === null,
      'Assistant created without tutor has null tutor_id and tutor_name'
    );

    // Non-assistant cannot have tutor_id -> 400
    {
      let statusCode: number | undefined;
      try {
        UserService.createUser({
          email: `authz-bad-therapist-${uniqueSuffix}@allport.com`,
          password: 'Password123',
          full_name: 'Bad Therapist',
          role: 'therapist',
          tutor_id: therapistA.id,
        });
      } catch (err: any) {
        statusCode = err?.statusCode;
      }
      assert(statusCode === 400, 'UserService.createUser rejects tutor_id when role !== assistant (400)');
    }

    // Non-existent tutor -> 400
    {
      let statusCode: number | undefined;
      try {
        UserService.createUser({
          email: `authz-bad-tutor-${uniqueSuffix}@allport.com`,
          password: 'Password123',
          full_name: 'Bad Assistant',
          role: 'assistant',
          tutor_id: 999999,
        });
      } catch (err: any) {
        statusCode = err?.statusCode;
      }
      assert(statusCode === 400, 'UserService.createUser rejects non-existent tutor_id (400)');
    }

    // Tutor must have role === 'therapist' (admin is rejected as tutor) -> 400
    {
      let statusCode: number | undefined;
      try {
        UserService.createUser({
          email: `authz-admin-tutor-${uniqueSuffix}@allport.com`,
          password: 'Password123',
          full_name: 'Admin Tutor Assistant',
          role: 'assistant',
          tutor_id: adminUser.id,
        });
      } catch (err: any) {
        statusCode = err?.statusCode;
      }
      assert(statusCode === 400, 'UserService.createUser rejects tutor_id whose role is not therapist (400)');
    }

    // Self-tutoring on update -> 400
    {
      let statusCode: number | undefined;
      try {
        UserService.updateUser(assistantWithTutor.id, { tutor_id: assistantWithTutor.id });
      } catch (err: any) {
        statusCode = err?.statusCode;
      }
      assert(statusCode === 400, 'UserService.updateUser rejects self-tutoring (400)');
    }

    // Changing role from assistant to therapist without tutor_id clears tutor_id = null
    {
      const tempAssistant = UserService.createUser({
        email: `authz-temp-asst-${uniqueSuffix}@allport.com`,
        password: 'Password123',
        full_name: 'Temp Assistant',
        role: 'assistant',
        tutor_id: therapistA.id,
      });
      createdUserIds.push(tempAssistant.id);

      const promoted = UserService.updateUser(tempAssistant.id, { role: 'therapist' });
      assert(
        promoted?.role === 'therapist' && promoted.tutor_id === null && promoted.tutor_name === null,
        'UserService.updateUser clears tutor_id when role changes from assistant to another role'
      );
    }

    // Tokens for all actors
    const makeHeaders = (user: typeof adminUser) => ({
      Authorization: `Bearer ${AuthService.generateToken({
        id: user.id,
        email: user.email,
        role: user.role,
        full_name: user.full_name,
      })}`,
    });

    const adminHeaders = makeHeaders(adminUser);
    const therapistAHeaders = makeHeaders(therapistA);
    const therapistBHeaders = makeHeaders(therapistB);
    const assistantAHeaders = makeHeaders(assistantWithTutor);
    const assistantNoneHeaders = makeHeaders(assistantWithoutTutor);

    // -----------------------------------------------------------------------
    // 2. Patient visibility & creation by role
    // -----------------------------------------------------------------------
    let patientAId = 0;
    let patientBId = 0;
    let patientFromAssistantId = 0;

    // Therapist A creates Patient A
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...therapistAHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: 'PacienteA',
          last_name: `Authz${uniqueSuffix}`,
          therapist_id: therapistB.id, // Attempt spoof -> must be forced to therapistA.id
        }),
      });
      const data = (await res.json()) as any;
      patientAId = data.id;
      createdPatientIds.push(patientAId);
      assert(
        res.status === 201 && data.therapist_id === therapistA.id,
        'POST /api/patients by therapist forces therapist_id = user.id'
      );
    }

    // Therapist B creates Patient B
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: 'PacienteB',
          last_name: `Authz${uniqueSuffix}`,
        }),
      });
      const data = (await res.json()) as any;
      patientBId = data.id;
      createdPatientIds.push(patientBId);
      assert(
        res.status === 201 && data.therapist_id === therapistB.id,
        'POST /api/patients by therapist B assigns therapist_id = therapistB.id'
      );
    }

    // Assistant with tutor A creates Patient -> assigned to therapistA.id
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...assistantAHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: 'PacienteAsistente',
          last_name: `Authz${uniqueSuffix}`,
        }),
      });
      const data = (await res.json()) as any;
      patientFromAssistantId = data.id;
      createdPatientIds.push(patientFromAssistantId);
      assert(
        res.status === 201 && data.therapist_id === therapistA.id,
        'POST /api/patients by assistant with tutor assigns therapist_id = tutor_id'
      );
    }

    // Assistant without tutor cannot create patient -> 403
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...assistantNoneHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: 'NoPermitido',
          last_name: 'SinTutor',
        }),
      });
      assert(res.status === 403, 'POST /api/patients by assistant without tutor returns 403 Forbidden');
    }

    // canAccessPatient helper assertions
    assert(
      canAccessPatient({ id: adminUser.id, email: adminUser.email, role: 'admin', full_name: adminUser.full_name }, patientBId) === true,
      'canAccessPatient returns true for admin'
    );
    assert(
      canAccessPatient({ id: therapistA.id, email: therapistA.email, role: 'therapist', full_name: therapistA.full_name }, patientAId) === true &&
        canAccessPatient({ id: therapistA.id, email: therapistA.email, role: 'therapist', full_name: therapistA.full_name }, patientBId) === false,
      'canAccessPatient allows own patient and denies other therapist patient'
    );
    assert(
      canAccessPatient({ id: assistantWithTutor.id, email: assistantWithTutor.email, role: 'assistant', full_name: assistantWithTutor.full_name }, patientAId) === true &&
        canAccessPatient({ id: assistantWithTutor.id, email: assistantWithTutor.email, role: 'assistant', full_name: assistantWithTutor.full_name }, patientBId) === false,
      'canAccessPatient allows tutor patients and denies other patients for assistant'
    );
    assert(
      canAccessPatient({ id: assistantWithoutTutor.id, email: assistantWithoutTutor.email, role: 'assistant', full_name: assistantWithoutTutor.full_name }, patientAId) === false,
      'canAccessPatient returns false for assistant without tutor'
    );

    // GET /api/patients scoped list visibility
    {
      const [adminRes, thARes, thBRes, asstARes, asstNoneRes] = await Promise.all([
        fetch(`${baseUrl}/api/patients?search=Authz${uniqueSuffix}`, { headers: adminHeaders }),
        fetch(`${baseUrl}/api/patients?search=Authz${uniqueSuffix}`, { headers: therapistAHeaders }),
        fetch(`${baseUrl}/api/patients?search=Authz${uniqueSuffix}`, { headers: therapistBHeaders }),
        fetch(`${baseUrl}/api/patients?search=Authz${uniqueSuffix}`, { headers: assistantAHeaders }),
        fetch(`${baseUrl}/api/patients`, { headers: assistantNoneHeaders }),
      ]);

      const adminList = (await adminRes.json()) as any[];
      const thAList = (await thARes.json()) as any[];
      const thBList = (await thBRes.json()) as any[];
      const asstAList = (await asstARes.json()) as any[];
      const asstNoneList = (await asstNoneRes.json()) as any[];

      assert(
        adminList.some((p) => p.id === patientAId) &&
          adminList.some((p) => p.id === patientBId) &&
          adminList.some((p) => p.id === patientFromAssistantId),
        'Admin sees all patients'
      );
      assert(
        thAList.some((p) => p.id === patientAId) &&
          thAList.some((p) => p.id === patientFromAssistantId) &&
          !thAList.some((p) => p.id === patientBId),
        'Therapist A sees only own & tutored patients'
      );
      assert(
        thBList.some((p) => p.id === patientBId) && !thBList.some((p) => p.id === patientAId),
        'Therapist B sees only own patients'
      );
      assert(
        asstAList.some((p) => p.id === patientAId) &&
          asstAList.some((p) => p.id === patientFromAssistantId) &&
          !asstAList.some((p) => p.id === patientBId),
        'Assistant with tutor A sees only tutor A patients'
      );
      assert(
        Array.isArray(asstNoneList) && asstNoneList.length === 0,
        'Assistant without tutor sees empty patient list []'
      );
    }

    // Direct patient access IDOR checks
    {
      const thBGetA = await fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: therapistBHeaders });
      const thBPutA = await fetch(`${baseUrl}/api/patients/${patientAId}`, {
        method: 'PUT',
        headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '000-0000' }),
      });
      const asstNoneGetA = await fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: assistantNoneHeaders });
      const asstAGetB = await fetch(`${baseUrl}/api/patients/${patientBId}`, { headers: assistantAHeaders });
      const asstAGetA = await fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: assistantAHeaders });
      const thBGet404 = await fetch(`${baseUrl}/api/patients/999999`, { headers: therapistBHeaders });

      assert(thBGetA.status === 403, 'GET /api/patients/:id blocks Therapist B on Therapist A patient (403)');
      assert(thBPutA.status === 403, 'PUT /api/patients/:id blocks Therapist B on Therapist A patient (403)');
      assert(asstNoneGetA.status === 403, 'GET /api/patients/:id blocks assistant without tutor (403)');
      assert(asstAGetB.status === 403, 'GET /api/patients/:id blocks assistant on non-tutor patient (403)');
      assert(asstAGetA.status === 200, 'GET /api/patients/:id allows assistant on tutor patient (200)');
      assert(thBGet404.status === 404, 'GET /api/patients/999999 returns 404 before 403 check');
    }

    // -----------------------------------------------------------------------
    // 3. IDOR checks on Sessions, Appointments, Patient Files, Quick Notes, Dashboard
    // -----------------------------------------------------------------------

    // --- SESSIONS ---
    let sessionAId = 0;
    {
      const createRes = await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { ...therapistAHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: patientAId,
          subjective: 'Sesión privada de A',
        }),
      });
      const sessionData = (await createRes.json()) as any;
      sessionAId = sessionData.id;
      assert(createRes.status === 201, 'Therapist A creates session on own patient (201)');

      const idorCreate = await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: patientAId,
          subjective: 'Intento IDOR',
        }),
      });
      assert(idorCreate.status === 403, 'POST /api/sessions blocks Therapist B for Patient A (403)');

      const idorGet = await fetch(`${baseUrl}/api/sessions/${sessionAId}`, { headers: therapistBHeaders });
      const idorPut = await fetch(`${baseUrl}/api/sessions/${sessionAId}`, {
        method: 'PUT',
        headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjective: 'Hack' }),
      });
      const idorNested = await fetch(`${baseUrl}/api/patients/${patientAId}/sessions`, {
        headers: therapistBHeaders,
      });
      const asstNested = await fetch(`${baseUrl}/api/patients/${patientAId}/sessions`, {
        headers: assistantAHeaders,
      });
      const asstNoneList = await fetch(`${baseUrl}/api/sessions`, { headers: assistantNoneHeaders });
      const thBList = await fetch(`${baseUrl}/api/sessions?patient_id=${patientAId}`, {
        headers: therapistBHeaders,
      });

      assert(idorGet.status === 403, 'GET /api/sessions/:id blocks Therapist B (403)');
      assert(idorPut.status === 403, 'PUT /api/sessions/:id blocks Therapist B (403)');
      assert(idorNested.status === 403, 'GET /api/patients/:patientId/sessions blocks Therapist B (403)');
      assert(asstNested.status === 200, 'GET /api/patients/:patientId/sessions allows tutor assistant (200)');
      assert(((await asstNoneList.json()) as any[]).length === 0, 'GET /api/sessions returns [] for assistant without tutor');
      assert(((await thBList.json()) as any[]).length === 0, 'GET /api/sessions excludes Patient A sessions from Therapist B');
    }

    // --- APPOINTMENTS ---
    let appointmentAId = 0;
    {
      const createRes = await fetch(`${baseUrl}/api/appointments`, {
        method: 'POST',
        headers: { ...assistantAHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: patientAId,
          title: 'Cita creada por asistente',
          start_datetime: '2026-12-05T10:00:00Z',
          end_datetime: '2026-12-05T11:00:00Z',
        }),
      });
      const apptData = (await createRes.json()) as any;
      appointmentAId = apptData.id;
      assert(
        createRes.status === 201 && apptData.therapist_id === therapistA.id,
        'POST /api/appointments by assistant assigns tutor therapist_id (201)'
      );

      const idorCreate = await fetch(`${baseUrl}/api/appointments`, {
        method: 'POST',
        headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: patientAId,
          title: 'Cita IDOR',
          start_datetime: '2026-12-05T12:00:00Z',
          end_datetime: '2026-12-05T13:00:00Z',
        }),
      });
      const idorGet = await fetch(`${baseUrl}/api/appointments/${appointmentAId}`, {
        headers: therapistBHeaders,
      });
      const idorPut = await fetch(`${baseUrl}/api/appointments/${appointmentAId}`, {
        method: 'PUT',
        headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Edit IDOR' }),
      });
      const idorStatus = await fetch(`${baseUrl}/api/appointments/${appointmentAId}/status`, {
        method: 'PATCH',
        headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      const idorDelete = await fetch(`${baseUrl}/api/appointments/${appointmentAId}`, {
        method: 'DELETE',
        headers: therapistBHeaders,
      });
      const idorNested = await fetch(`${baseUrl}/api/patients/${patientAId}/appointments`, {
        headers: assistantNoneHeaders,
      });
      const thBList = await fetch(`${baseUrl}/api/appointments`, { headers: therapistBHeaders });
      const asstNoneList = await fetch(`${baseUrl}/api/appointments`, { headers: assistantNoneHeaders });

      assert(idorCreate.status === 403, 'POST /api/appointments blocks Therapist B on Patient A (403)');
      assert(idorGet.status === 403, 'GET /api/appointments/:id blocks Therapist B (403)');
      assert(idorPut.status === 403, 'PUT /api/appointments/:id blocks Therapist B (403)');
      assert(idorStatus.status === 403, 'PATCH /api/appointments/:id/status blocks Therapist B (403)');
      assert(idorDelete.status === 403, 'DELETE /api/appointments/:id blocks Therapist B (403)');
      assert(idorNested.status === 403, 'GET /api/patients/:patientId/appointments blocks assistant without tutor (403)');
      assert(
        !((await thBList.json()) as any[]).some((a) => a.id === appointmentAId),
        'GET /api/appointments excludes Patient A appointment from Therapist B'
      );
      assert(
        ((await asstNoneList.json()) as any[]).length === 0,
        'GET /api/appointments returns [] for assistant without tutor'
      );
    }

    // --- PATIENT FILES ---
    let fileAId = 0;
    let fileAPath = '';
    {
      const formData = new FormData();
      formData.append('file', new Blob(['Confidencial Paciente A'], { type: 'text/plain' }), 'confidencial_a.txt');
      const uploadRes = await fetch(`${baseUrl}/api/patients/${patientAId}/files`, {
        method: 'POST',
        headers: therapistAHeaders,
        body: formData,
      });
      const fileData = (await uploadRes.json()) as any;
      fileAId = fileData.id;
      fileAPath = fileData.path;
      assert(uploadRes.status === 201, 'POST /api/patients/:patientId/files succeeds for owner therapist (201)');

      const idorUploadForm = new FormData();
      idorUploadForm.append('patient_id', String(patientAId));
      idorUploadForm.append('file', new Blob(['Intruso'], { type: 'text/plain' }), 'intruso.txt');
      const idorUpload = await fetch(`${baseUrl}/api/files/upload`, {
        method: 'POST',
        headers: therapistBHeaders,
        body: idorUploadForm,
      });

      const idorNestedUploadForm = new FormData();
      idorNestedUploadForm.append('file', new Blob(['Intruso2'], { type: 'text/plain' }), 'intruso2.txt');
      const idorNestedUpload = await fetch(`${baseUrl}/api/patients/${patientAId}/files`, {
        method: 'POST',
        headers: therapistBHeaders,
        body: idorNestedUploadForm,
      });

      const idorGet = await fetch(`${baseUrl}/api/files/${fileAId}`, { headers: therapistBHeaders });
      const idorDownload = await fetch(`${baseUrl}/api/files/${fileAId}/download`, { headers: therapistBHeaders });
      const idorDelete = await fetch(`${baseUrl}/api/files/${fileAId}`, {
        method: 'DELETE',
        headers: therapistBHeaders,
      });
      const idorByPatient = await fetch(`${baseUrl}/api/files/patient/${patientAId}`, {
        headers: therapistBHeaders,
      });
      const idorNestedGet = await fetch(`${baseUrl}/api/patients/${patientAId}/files`, {
        headers: assistantNoneHeaders,
      });
      const asstGet = await fetch(`${baseUrl}/api/files/${fileAId}`, { headers: assistantAHeaders });
      const thBList = await fetch(`${baseUrl}/api/files`, { headers: therapistBHeaders });
      const asstNoneList = await fetch(`${baseUrl}/api/files`, { headers: assistantNoneHeaders });

      assert(idorUpload.status === 403, 'POST /api/files/upload blocks Therapist B on Patient A (403)');
      assert(idorNestedUpload.status === 403, 'POST /api/patients/:patientId/files blocks Therapist B on Patient A (403)');
      assert(idorGet.status === 403, 'GET /api/files/:id blocks Therapist B (403)');
      assert(idorDownload.status === 403, 'GET /api/files/:id/download blocks Therapist B (403)');
      assert(idorDelete.status === 403, 'DELETE /api/files/:id blocks Therapist B (403)');
      assert(idorByPatient.status === 403, 'GET /api/files/patient/:patientId blocks Therapist B (403)');
      assert(idorNestedGet.status === 403, 'GET /api/patients/:patientId/files blocks assistant without tutor (403)');
      assert(asstGet.status === 200, 'GET /api/files/:id allows tutor assistant (200)');
      assert(
        !((await thBList.json()) as any[]).some((f) => f.id === fileAId),
        'GET /api/files excludes Patient A files from Therapist B'
      );
      assert(
        ((await asstNoneList.json()) as any[]).length === 0,
        'GET /api/files returns [] for assistant without tutor'
      );
    }

    // --- QUICK NOTES ---
    let noteAId = 0;
    {
      const createRes = await fetch(`${baseUrl}/api/patients/${patientAId}/quick-notes`, {
        method: 'POST',
        headers: { ...assistantAHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Nota privada del paciente A' }),
      });
      const noteData = (await createRes.json()) as any;
      noteAId = noteData.id;
      assert(createRes.status === 201, 'POST /api/patients/:patientId/quick-notes allows tutor assistant (201)');

      const idorCreate = await fetch(`${baseUrl}/api/quick-notes`, {
        method: 'POST',
        headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: patientAId, content: 'IDOR note' }),
      });
      const idorNestedCreate = await fetch(`${baseUrl}/api/patients/${patientAId}/quick-notes`, {
        method: 'POST',
        headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'IDOR nested note' }),
      });
      const idorGet = await fetch(`${baseUrl}/api/quick-notes/${noteAId}`, { headers: therapistBHeaders });
      const idorPut = await fetch(`${baseUrl}/api/quick-notes/${noteAId}`, {
        method: 'PUT',
        headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Edited IDOR' }),
      });
      const idorDelete = await fetch(`${baseUrl}/api/quick-notes/${noteAId}`, {
        method: 'DELETE',
        headers: therapistBHeaders,
      });
      const idorNestedGet = await fetch(`${baseUrl}/api/patients/${patientAId}/quick-notes`, {
        headers: assistantNoneHeaders,
      });
      const thBList = await fetch(`${baseUrl}/api/quick-notes`, { headers: therapistBHeaders });
      const asstNoneList = await fetch(`${baseUrl}/api/quick-notes`, { headers: assistantNoneHeaders });

      assert(idorCreate.status === 403, 'POST /api/quick-notes blocks Therapist B on Patient A (403)');
      assert(idorNestedCreate.status === 403, 'POST /api/patients/:patientId/quick-notes blocks Therapist B (403)');
      assert(idorGet.status === 403, 'GET /api/quick-notes/:id blocks Therapist B (403)');
      assert(idorPut.status === 403, 'PUT /api/quick-notes/:id blocks Therapist B (403)');
      assert(idorDelete.status === 403, 'DELETE /api/quick-notes/:id blocks Therapist B (403)');
      assert(idorNestedGet.status === 403, 'GET /api/patients/:patientId/quick-notes blocks assistant without tutor (403)');
      assert(
        !((await thBList.json()) as any[]).some((n) => n.id === noteAId),
        'GET /api/quick-notes excludes Patient A note from Therapist B'
      );
      assert(
        ((await asstNoneList.json()) as any[]).length === 0,
        'GET /api/quick-notes returns [] for assistant without tutor'
      );
    }

    // --- DASHBOARD ---
    {
      const [thAStatsRes, thBStatsRes, asstNoneStatsRes, asstNoneTodayRes] = await Promise.all([
        fetch(`${baseUrl}/api/dashboard/stats`, { headers: therapistAHeaders }),
        fetch(`${baseUrl}/api/dashboard/stats`, { headers: therapistBHeaders }),
        fetch(`${baseUrl}/api/dashboard/stats`, { headers: assistantNoneHeaders }),
        fetch(`${baseUrl}/api/dashboard/today-appointments`, { headers: assistantNoneHeaders }),
      ]);

      const thAStats = (await thAStatsRes.json()) as any;
      const thBStats = (await thBStatsRes.json()) as any;
      const asstNoneStats = (await asstNoneStatsRes.json()) as any;
      const asstNoneToday = (await asstNoneTodayRes.json()) as any;

      assert(
        thAStats.totalPatients === 2 && thAStats.totalSessions === 1,
        'GET /api/dashboard/stats scopes counts to Therapist A patients/sessions'
      );
      assert(
        thBStats.totalPatients === 1 && thBStats.totalSessions === 0,
        'GET /api/dashboard/stats scopes counts to Therapist B patients/sessions'
      );
      assert(
        asstNoneStats.totalPatients === 0 &&
          asstNoneStats.totalSessions === 0 &&
          asstNoneStats.todayAppointments === 0 &&
          Array.isArray(asstNoneToday.appointments) &&
          asstNoneToday.appointments.length === 0,
        'Dashboard endpoints return zeroed/empty data for assistant without tutor'
      );
    }
  } catch (err) {
    console.error('Authorization tests encountered error:', err);
    failed++;
  } finally {
    // Cleanup physical file if present
    try {
      const filesToDelete = createdPatientIds.length
        ? (db
            .prepare(
              `SELECT id, path FROM patient_files WHERE patient_id IN (${createdPatientIds.map(() => '?').join(',')})`
            )
            .all(...createdPatientIds) as Array<{ id: number; path: string | null }>)
        : [];
      for (const f of filesToDelete) {
        if (f.path && fs.existsSync(f.path)) {
          fs.unlinkSync(f.path);
        }
      }
    } catch (_) {}

    // Delete patients first (cascades sessions, appointments, quick_notes, patient_files)
    for (const pid of createdPatientIds) {
      try {
        db.prepare('DELETE FROM patients WHERE id = ?').run(pid);
      } catch (_) {}
    }

    // Delete test users (clear tutor_id first to be clean)
    for (const uid of createdUserIds) {
      try {
        db.prepare('UPDATE users SET tutor_id = NULL WHERE tutor_id = ?').run(uid);
      } catch (_) {}
    }
    for (const uid of createdUserIds) {
      try {
        db.prepare('DELETE FROM users WHERE id = ?').run(uid);
      } catch (_) {}
    }

    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  console.log(`\n=== AUTHORIZATION TEST RESULTS: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL AUTHORIZATION TESTS PASSED!\n');
    process.exit(0);
  }
}

runAuthorizationTests().catch((err) => {
  console.error('Fatal error during authorization tests:', err);
  process.exit(1);
});
