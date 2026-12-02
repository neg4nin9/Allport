process.env.NODE_ENV = 'test';

import http from 'http';
import dotenv from 'dotenv';
import app from '../index';
import { db } from '../db/connection';
import { runMigrations } from '../db/migrate';
import { AuthService } from '../services/auth.service';
import { UserService } from '../services/user.service';
import { canAccessPatient } from '../services/patient.service';

dotenv.config();

async function runPatientSharingTests() {
  console.log('=== RUNNING PATIENT SHARING & TRANSFER TEST SUITE ===\n');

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
    const adminUser = UserService.createUser({
      email: `share-admin-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Admin Share Test',
      role: 'admin',
    });
    createdUserIds.push(adminUser.id);

    const therapistA = UserService.createUser({
      email: `share-therapist-a-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Dra. Titular A',
      role: 'therapist',
    });
    createdUserIds.push(therapistA.id);

    const therapistB = UserService.createUser({
      email: `share-therapist-b-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Dr. Compartido B',
      role: 'therapist',
    });
    createdUserIds.push(therapistB.id);

    const therapistC = UserService.createUser({
      email: `share-therapist-c-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Dra. Tercero C',
      role: 'therapist',
    });
    createdUserIds.push(therapistC.id);

    const assistantA = UserService.createUser({
      email: `share-assistant-a-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Asistente Tutor A',
      role: 'assistant',
      tutor_id: therapistA.id,
    });
    createdUserIds.push(assistantA.id);

    const assistantB = UserService.createUser({
      email: `share-assistant-b-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Asistente Tutor B',
      role: 'assistant',
      tutor_id: therapistB.id,
    });
    createdUserIds.push(assistantB.id);

    const assistantNone = UserService.createUser({
      email: `share-assistant-none-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Asistente Sin Tutor',
      role: 'assistant',
    });
    createdUserIds.push(assistantNone.id);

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
    const therapistCHeaders = makeHeaders(therapistC);
    const assistantAHeaders = makeHeaders(assistantA);
    const assistantBHeaders = makeHeaders(assistantB);
    const assistantNoneHeaders = makeHeaders(assistantNone);

    // Create patient owned by Therapist A
    let patientAId = 0;
    const uniqueLastName = `ShareTest${uniqueSuffix}`;
    {
      const res = await fetch(`${baseUrl}/api/patients`, {
        method: 'POST',
        headers: { ...therapistAHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: 'Lucia',
          last_name: uniqueLastName,
        }),
      });
      const data = (await res.json()) as any;
      patientAId = data.id;
      createdPatientIds.push(patientAId);
      assert(
        res.status === 201 && data.therapist_id === therapistA.id,
        'Setup: Therapist A creates patient A'
      );
    }

    // -----------------------------------------------------------------------
    // 1. Validation & Permission checks on POST /api/patients/:id/share
    // -----------------------------------------------------------------------
    {
      const [asstShare, thirdShare, selfShare, badRoleShare, missingUserShare] = await Promise.all([
        fetch(`${baseUrl}/api/patients/${patientAId}/share`, {
          method: 'POST',
          headers: { ...assistantAHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ therapist_id: therapistB.id }),
        }),
        fetch(`${baseUrl}/api/patients/${patientAId}/share`, {
          method: 'POST',
          headers: { ...therapistCHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ therapist_id: therapistB.id }),
        }),
        fetch(`${baseUrl}/api/patients/${patientAId}/share`, {
          method: 'POST',
          headers: { ...therapistAHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ therapist_id: therapistA.id }),
        }),
        fetch(`${baseUrl}/api/patients/${patientAId}/share`, {
          method: 'POST',
          headers: { ...therapistAHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ therapist_id: assistantB.id }),
        }),
        fetch(`${baseUrl}/api/patients/${patientAId}/share`, {
          method: 'POST',
          headers: { ...therapistAHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ therapist_id: 999999 }),
        }),
      ]);

      assert(asstShare.status === 403, 'POST /share blocks tutored assistant (403)');
      assert(thirdShare.status === 403, 'POST /share blocks unauthorized third therapist (403)');
      assert(selfShare.status === 400, 'POST /share rejects sharing with current owner/self (400)');
      assert(badRoleShare.status === 400, 'POST /share rejects target user without therapist role (400)');
      assert(missingUserShare.status === 400, 'POST /share rejects non-existent target therapist (400)');
    }

    // -----------------------------------------------------------------------
    // 2. Owner shares patient A with Therapist B -> 201 + audit
    // -----------------------------------------------------------------------
    {
      const res = await fetch(`${baseUrl}/api/patients/${patientAId}/share`, {
        method: 'POST',
        headers: { ...therapistAHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ therapist_id: therapistB.id }),
      });
      const data = (await res.json()) as any;
      assert(
        res.status === 201 &&
          data.share?.patient_id === patientAId &&
          data.share?.therapist_id === therapistB.id &&
          data.share?.granted_by === therapistA.id &&
          data.transfer?.action === 'share' &&
          data.transfer?.from_therapist_id === therapistA.id &&
          data.transfer?.to_therapist_id === therapistB.id &&
          data.transfer?.actor_id === therapistA.id,
        'POST /api/patients/:id/share creates patient_shares and patient_transfers audit entry'
      );

      // Duplicate share -> 409
      const dupRes = await fetch(`${baseUrl}/api/patients/${patientAId}/share`, {
        method: 'POST',
        headers: { ...therapistAHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ therapist_id: therapistB.id }),
      });
      assert(dupRes.status === 409, 'POST /api/patients/:id/share rejects duplicate share with 409');
    }

    // -----------------------------------------------------------------------
    // 3. Shared therapist & tutored assistant gain access; third parties blocked
    // -----------------------------------------------------------------------
    {
      assert(
        canAccessPatient(
          { id: therapistB.id, email: therapistB.email, role: 'therapist', full_name: therapistB.full_name },
          patientAId
        ) === true,
        'canAccessPatient returns true for shared therapist B'
      );
      assert(
        canAccessPatient(
          { id: assistantB.id, email: assistantB.email, role: 'assistant', full_name: assistantB.full_name },
          patientAId
        ) === true,
        'canAccessPatient returns true for tutored assistant B of shared therapist B'
      );
      assert(
        canAccessPatient(
          { id: therapistC.id, email: therapistC.email, role: 'therapist', full_name: therapistC.full_name },
          patientAId
        ) === false,
        'canAccessPatient returns false for unshared therapist C'
      );

      const [thBGet, asstBGet, thCGet, asstNoneGet, thBList, asstBSearch, thCList, thBSessions] =
        await Promise.all([
          fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: therapistBHeaders }),
          fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: assistantBHeaders }),
          fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: therapistCHeaders }),
          fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: assistantNoneHeaders }),
          fetch(`${baseUrl}/api/patients`, { headers: therapistBHeaders }),
          fetch(`${baseUrl}/api/patients?search=${uniqueLastName}`, { headers: assistantBHeaders }),
          fetch(`${baseUrl}/api/patients`, { headers: therapistCHeaders }),
          fetch(`${baseUrl}/api/patients/${patientAId}/sessions`, { headers: therapistBHeaders }),
        ]);

      assert(thBGet.status === 200, 'GET /api/patients/:id allows shared therapist B (200)');
      assert(asstBGet.status === 200, 'GET /api/patients/:id allows tutored assistant B (200)');
      assert(thCGet.status === 403, 'GET /api/patients/:id blocks unshared therapist C (403)');
      assert(asstNoneGet.status === 403, 'GET /api/patients/:id blocks assistant without tutor (403)');
      assert(thBSessions.status === 200, 'GET /api/patients/:id/sessions allows shared therapist B (200)');

      const thBPatients = (await thBList.json()) as any[];
      const asstBPatients = (await asstBSearch.json()) as any[];
      const thCPatients = (await thCList.json()) as any[];

      assert(
        thBPatients.some((p) => p.id === patientAId),
        'GET /api/patients includes shared patient for therapist B'
      );
      assert(
        asstBPatients.some((p) => p.id === patientAId),
        'GET /api/patients?search=... includes shared patient for tutored assistant B'
      );
      assert(
        !thCPatients.some((p) => p.id === patientAId),
        'GET /api/patients excludes shared patient from unshared therapist C'
      );
    }

    // -----------------------------------------------------------------------
    // 4. Shared therapist cannot re-share or transfer or revoke
    // -----------------------------------------------------------------------
    {
      const [sharedReshare, sharedRevoke, sharedTransfer, asstTransfer, thirdTransfer] =
        await Promise.all([
          fetch(`${baseUrl}/api/patients/${patientAId}/share`, {
            method: 'POST',
            headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
            body: JSON.stringify({ therapist_id: therapistC.id }),
          }),
          fetch(`${baseUrl}/api/patients/${patientAId}/share/${therapistB.id}`, {
            method: 'DELETE',
            headers: therapistBHeaders,
          }),
          fetch(`${baseUrl}/api/patients/${patientAId}/transfer`, {
            method: 'POST',
            headers: { ...therapistBHeaders, 'Content-Type': 'application/json' },
            body: JSON.stringify({ therapist_id: therapistC.id }),
          }),
          fetch(`${baseUrl}/api/patients/${patientAId}/transfer`, {
            method: 'POST',
            headers: { ...assistantAHeaders, 'Content-Type': 'application/json' },
            body: JSON.stringify({ therapist_id: therapistB.id }),
          }),
          fetch(`${baseUrl}/api/patients/${patientAId}/transfer`, {
            method: 'POST',
            headers: { ...therapistCHeaders, 'Content-Type': 'application/json' },
            body: JSON.stringify({ therapist_id: therapistB.id }),
          }),
        ]);

      assert(sharedReshare.status === 403, 'Shared therapist B cannot share patient A (403)');
      assert(sharedRevoke.status === 403, 'Shared therapist B cannot revoke share (403)');
      assert(sharedTransfer.status === 403, 'Shared therapist B cannot transfer patient A (403)');
      assert(asstTransfer.status === 403, 'Tutored assistant A cannot transfer patient A (403)');
      assert(thirdTransfer.status === 403, 'Third-party therapist C cannot transfer patient A (403)');
    }

    // -----------------------------------------------------------------------
    // 5. Revoke share -> 200 and access is removed
    // -----------------------------------------------------------------------
    {
      const revokeRes = await fetch(
        `${baseUrl}/api/patients/${patientAId}/share/${therapistB.id}`,
        {
          method: 'DELETE',
          headers: therapistAHeaders,
        }
      );
      assert(revokeRes.status === 200, 'DELETE /api/patients/:id/share/:therapistId revokes share (200)');

      const revokeAgainRes = await fetch(
        `${baseUrl}/api/patients/${patientAId}/share/${therapistB.id}`,
        {
          method: 'DELETE',
          headers: therapistAHeaders,
        }
      );
      assert(revokeAgainRes.status === 404, 'DELETE non-existent share returns 404');

      const [thBGetAfter, asstBGetAfter, thBListAfter] = await Promise.all([
        fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: therapistBHeaders }),
        fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: assistantBHeaders }),
        fetch(`${baseUrl}/api/patients`, { headers: therapistBHeaders }),
      ]);

      assert(thBGetAfter.status === 403, 'Shared therapist B loses access after revocation (403)');
      assert(asstBGetAfter.status === 403, 'Assistant B loses access after revocation (403)');
      assert(
        !((await thBListAfter.json()) as any[]).some((p) => p.id === patientAId),
        'GET /api/patients excludes patient after share revocation'
      );
    }

    // -----------------------------------------------------------------------
    // 6. Transfer ownership cleans redundant share & logs audit
    // -----------------------------------------------------------------------
    {
      // Admin shares patient A with therapist B first so we can verify redundant share cleanup
      const adminShareRes = await fetch(`${baseUrl}/api/patients/${patientAId}/share`, {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ therapist_id: therapistB.id }),
      });
      assert(adminShareRes.status === 201, 'Admin can share patient A with therapist B (201)');

      // Transfer to current owner -> 400
      const sameOwnerRes = await fetch(`${baseUrl}/api/patients/${patientAId}/transfer`, {
        method: 'POST',
        headers: { ...therapistAHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ therapist_id: therapistA.id }),
      });
      assert(sameOwnerRes.status === 400, 'POST /transfer rejects transferring to current owner (400)');

      // Transfer from therapist A to therapist B -> 200
      const transferRes = await fetch(`${baseUrl}/api/patients/${patientAId}/transfer`, {
        method: 'POST',
        headers: { ...therapistAHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ therapist_id: therapistB.id }),
      });
      const transferData = (await transferRes.json()) as any;

      const remainingRedundantShare = db
        .prepare('SELECT * FROM patient_shares WHERE patient_id = ? AND therapist_id = ?')
        .get(patientAId, therapistB.id);

      assert(
        transferRes.status === 200 &&
          transferData.patient?.therapist_id === therapistB.id &&
          transferData.transfer?.action === 'transfer' &&
          transferData.transfer?.from_therapist_id === therapistA.id &&
          transferData.transfer?.to_therapist_id === therapistB.id &&
          transferData.transfer?.actor_id === therapistA.id &&
          !remainingRedundantShare,
        'POST /api/patients/:id/transfer updates owner, cleans redundant share, and logs audit'
      );

      // Former owner A and assistant A lose access; new owner B and assistant B have access
      const [thAGetAfter, asstAGetAfter, thBGetOwned, asstBGetOwned] = await Promise.all([
        fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: therapistAHeaders }),
        fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: assistantAHeaders }),
        fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: therapistBHeaders }),
        fetch(`${baseUrl}/api/patients/${patientAId}`, { headers: assistantBHeaders }),
      ]);

      assert(thAGetAfter.status === 403, 'Former owner A loses access after transfer (403)');
      assert(asstAGetAfter.status === 403, 'Assistant A loses access after transfer (403)');
      assert(thBGetOwned.status === 200, 'New owner B has access after transfer (200)');
      assert(asstBGetOwned.status === 200, 'Assistant B has access after transfer (200)');

      // Admin can transfer from therapist B to therapist C
      const adminTransferRes = await fetch(`${baseUrl}/api/patients/${patientAId}/transfer`, {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ therapist_id: therapistC.id }),
      });
      const adminTransferData = (await adminTransferRes.json()) as any;
      assert(
        adminTransferRes.status === 200 &&
          adminTransferData.patient?.therapist_id === therapistC.id &&
          adminTransferData.transfer?.from_therapist_id === therapistB.id &&
          adminTransferData.transfer?.to_therapist_id === therapistC.id &&
          adminTransferData.transfer?.actor_id === adminUser.id,
        'Admin can transfer patient between therapists and audit records actor_id = admin'
      );
    }
  } catch (err) {
    console.error('Patient sharing tests encountered error:', err);
    failed++;
  } finally {
    for (const pid of createdPatientIds) {
      try {
        db.prepare('DELETE FROM patients WHERE id = ?').run(pid);
      } catch (_) {}
    }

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

  console.log(`\n=== PATIENT SHARING TEST RESULTS: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL PATIENT SHARING TESTS PASSED!\n');
    process.exit(0);
  }
}

runPatientSharingTests().catch((err) => {
  console.error('Fatal error during patient sharing tests:', err);
  process.exit(1);
});
