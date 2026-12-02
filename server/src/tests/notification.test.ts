process.env.NODE_ENV = 'test';

import http from 'http';
import dotenv from 'dotenv';
import app from '../index';
import { db } from '../db/connection';
import { runMigrations } from '../db/migrate';
import { AuthService } from '../services/auth.service';
import { UserService } from '../services/user.service';

dotenv.config();

async function runNotificationTests() {
  console.log('=== RUNNING NOTIFICATIONS & REMINDERS TEST SUITE ===\n');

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
  const createdNotificationIds: number[] = [];

  const isoInDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

  try {
    const sender = UserService.createUser({
      email: `notif-sender-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Dra. Remitente',
      role: 'therapist',
    });
    createdUserIds.push(sender.id);

    const recipient = UserService.createUser({
      email: `notif-recipient-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Dr. Destinatario',
      role: 'therapist',
    });
    createdUserIds.push(recipient.id);

    const outsider = UserService.createUser({
      email: `notif-outsider-${uniqueSuffix}@allport.com`,
      password: 'Password123',
      full_name: 'Dra. Ajena',
      role: 'therapist',
    });
    createdUserIds.push(outsider.id);

    const makeHeaders = (user: typeof sender) => ({
      Authorization: `Bearer ${AuthService.generateToken({
        id: user.id,
        email: user.email,
        role: user.role,
        full_name: user.full_name,
      })}`,
    });

    const senderHeaders = makeHeaders(sender);
    const recipientHeaders = makeHeaders(recipient);
    const outsiderHeaders = makeHeaders(outsider);

    const createNotification = async (
      headers: Record<string, string>,
      payload: Record<string, unknown>
    ) => {
      const res = await fetch(`${baseUrl}/api/notifications`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as any;
      if (data && typeof data.id === 'number') {
        createdNotificationIds.push(data.id);
      }
      return { res, data };
    };

    // -----------------------------------------------------------------------
    // 1. Authentication & validation
    // -----------------------------------------------------------------------
    {
      const noAuthRes = await fetch(`${baseUrl}/api/notifications`);
      assert(noAuthRes.status === 401, 'GET /api/notifications without token returns 401');
    }

    {
      const [missingRecipient, missingTitle, invalidDate, badLeadDays, missingRecipientUser] =
        await Promise.all([
          createNotification(senderHeaders, { title: 'Sin destinatario', remind_at: isoInDays(1) }),
          createNotification(senderHeaders, {
            recipient_id: recipient.id,
            remind_at: isoInDays(1),
          }),
          createNotification(senderHeaders, {
            recipient_id: recipient.id,
            title: 'Fecha inválida',
            remind_at: 'no-es-una-fecha',
          }),
          createNotification(senderHeaders, {
            recipient_id: recipient.id,
            title: 'Lead inválido',
            remind_at: isoInDays(1),
            lead_days: -2,
          }),
          createNotification(senderHeaders, {
            recipient_id: 9_999_999,
            title: 'Destinatario inexistente',
            remind_at: isoInDays(1),
          }),
        ]);

      assert(missingRecipient.res.status === 400, 'POST rejects missing recipient_id (400)');
      assert(missingTitle.res.status === 400, 'POST rejects missing title (400)');
      assert(invalidDate.res.status === 400, 'POST rejects invalid remind_at (400)');
      assert(badLeadDays.res.status === 400, 'POST rejects negative lead_days (400)');
      assert(
        missingRecipientUser.res.status === 400,
        'POST rejects non-existent recipient (400)'
      );
    }

    // -----------------------------------------------------------------------
    // 2. Creation defaults & privacy of creation
    // -----------------------------------------------------------------------
    let reminderId = 0;
    {
      const { res, data } = await createNotification(senderHeaders, {
        recipient_id: recipient.id,
        title: 'Revisión de expediente',
        message: 'Preparar el resumen SOAP antes de la sesión.',
        remind_at: isoInDays(1),
      });

      reminderId = data.id;
      assert(
        res.status === 201 &&
          data.sender_id === sender.id &&
          data.recipient_id === recipient.id &&
          data.type === 'reminder' &&
          data.lead_days === 3 &&
          data.is_read === 0 &&
          data.read_at === null &&
          data.sender_name === sender.full_name &&
          data.recipient_name === recipient.full_name,
        'POST /api/notifications creates a reminder with defaults and joined names'
      );
      assert(
        typeof data.remind_at === 'string' && data.remind_at.includes('T'),
        'POST stores remind_at as normalized ISO 8601'
      );
    }

    // -----------------------------------------------------------------------
    // 3. Scope filtering & privacy isolation
    // -----------------------------------------------------------------------
    {
      const [sentRes, receivedRes, allRes, outsiderAllRes, outsiderGet] = await Promise.all([
        fetch(`${baseUrl}/api/notifications?scope=sent`, { headers: senderHeaders }),
        fetch(`${baseUrl}/api/notifications?scope=received`, { headers: recipientHeaders }),
        fetch(`${baseUrl}/api/notifications?scope=all`, { headers: senderHeaders }),
        fetch(`${baseUrl}/api/notifications?scope=all`, { headers: outsiderHeaders }),
        fetch(`${baseUrl}/api/notifications/${reminderId}`, { headers: outsiderHeaders }),
      ]);

      const sent = (await sentRes.json()) as any[];
      const received = (await receivedRes.json()) as any[];
      const all = (await allRes.json()) as any[];
      const outsiderAll = (await outsiderAllRes.json()) as any[];

      assert(
        sent.some((n) => n.id === reminderId) && sent.every((n) => n.sender_id === sender.id),
        'GET ?scope=sent returns only notifications sent by the user'
      );
      assert(
        received.some((n) => n.id === reminderId) &&
          received.every((n) => n.recipient_id === recipient.id),
        'GET ?scope=received returns only notifications received by the user'
      );
      assert(
        all.some((n) => n.id === reminderId),
        'GET ?scope=all returns notifications where the user participates'
      );
      assert(
        !outsiderAll.some((n) => n.id === reminderId),
        'GET isolates notifications from non-participant users'
      );
      assert(outsiderGet.status === 404, 'GET /api/notifications/:id hides rows from outsiders (404)');
    }

    // -----------------------------------------------------------------------
    // 4. type, unreadOnly and daysAhead filters
    // -----------------------------------------------------------------------
    {
      const { data: soonData } = await createNotification(senderHeaders, {
        recipient_id: recipient.id,
        title: 'Recordatorio próximo',
        remind_at: isoInDays(2),
      });
      const { data: farData } = await createNotification(senderHeaders, {
        recipient_id: recipient.id,
        title: 'Recordatorio lejano',
        remind_at: isoInDays(20),
      });
      const { data: pastData } = await createNotification(senderHeaders, {
        recipient_id: recipient.id,
        title: 'Recordatorio pasado',
        remind_at: isoInDays(-2),
      });

      const [typeRes, daysRes, unreadRes] = await Promise.all([
        fetch(`${baseUrl}/api/notifications?type=reminder&scope=received`, {
          headers: recipientHeaders,
        }),
        fetch(`${baseUrl}/api/notifications?scope=received&daysAhead=7`, {
          headers: recipientHeaders,
        }),
        fetch(`${baseUrl}/api/notifications?scope=received&unreadOnly=true`, {
          headers: recipientHeaders,
        }),
      ]);

      const typed = (await typeRes.json()) as any[];
      const upcoming = (await daysRes.json()) as any[];
      const unread = (await unreadRes.json()) as any[];

      assert(
        typed.length >= 4 && typed.every((n) => n.type === 'reminder'),
        'GET ?type=reminder filters by notification type'
      );
      assert(
        upcoming.some((n) => n.id === reminderId) &&
          upcoming.some((n) => n.id === soonData.id) &&
          !upcoming.some((n) => n.id === farData.id) &&
          !upcoming.some((n) => n.id === pastData.id),
        'GET ?daysAhead=7 includes upcoming reminders and excludes far/past ones'
      );
      assert(
        unread.some((n) => n.id === reminderId) && unread.every((n) => n.is_read === 0),
        'GET ?unreadOnly=true returns only unread notifications'
      );
    }

    // -----------------------------------------------------------------------
    // 5. Mark as read (recipient) and sender visibility
    // -----------------------------------------------------------------------
    {
      const [readRes, outsiderRead] = await Promise.all([
        fetch(`${baseUrl}/api/notifications/${reminderId}/read`, {
          method: 'PATCH',
          headers: recipientHeaders,
        }),
        fetch(`${baseUrl}/api/notifications/${reminderId}/read`, {
          method: 'PATCH',
          headers: outsiderHeaders,
        }),
      ]);
      const readData = (await readRes.json()) as any;

      assert(
        readRes.status === 200 && readData.is_read === 1 && readData.read_at !== null,
        'PATCH /:id/read marks notification as read for the recipient'
      );
      assert(outsiderRead.status === 404, 'PATCH /:id/read blocks non-participants (404)');

      const senderGetRes = await fetch(`${baseUrl}/api/notifications/${reminderId}`, {
        headers: senderHeaders,
      });
      const senderView = (await senderGetRes.json()) as any;
      assert(
        senderGetRes.status === 200 && senderView.is_read === 1,
        'Sender sees the read state of a sent reminder'
      );

      const unreadAgainRes = await fetch(
        `${baseUrl}/api/notifications?scope=received&unreadOnly=true`,
        { headers: recipientHeaders }
      );
      const unreadAgain = (await unreadAgainRes.json()) as any[];
      assert(
        !unreadAgain.some((n) => n.id === reminderId),
        'Read notification disappears from unreadOnly results'
      );
    }

    // -----------------------------------------------------------------------
    // 6. Update permissions (sender edits, recipient only toggles read)
    // -----------------------------------------------------------------------
    {
      const senderUpdateRes = await fetch(`${baseUrl}/api/notifications/${reminderId}`, {
        method: 'PUT',
        headers: { ...senderHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Revisión de expediente (actualizada)',
          lead_days: 5,
          remind_at: isoInDays(3),
        }),
      });
      const senderUpdated = (await senderUpdateRes.json()) as any;

      assert(
        senderUpdateRes.status === 200 &&
          senderUpdated.title === 'Revisión de expediente (actualizada)' &&
          senderUpdated.lead_days === 5,
        'PUT allows the sender to update reminder content'
      );

      const recipientContentRes = await fetch(`${baseUrl}/api/notifications/${reminderId}`, {
        method: 'PUT',
        headers: { ...recipientHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Intento no autorizado' }),
      });
      assert(
        recipientContentRes.status === 403,
        'PUT blocks the recipient from editing reminder content (403)'
      );

      const recipientReadRes = await fetch(`${baseUrl}/api/notifications/${reminderId}`, {
        method: 'PUT',
        headers: { ...recipientHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_read: false }),
      });
      const recipientReadData = (await recipientReadRes.json()) as any;
      assert(
        recipientReadRes.status === 200 &&
          recipientReadData.is_read === 0 &&
          recipientReadData.read_at === null,
        'PUT allows the recipient to toggle the read flag'
      );

      const outsiderUpdateRes = await fetch(`${baseUrl}/api/notifications/${reminderId}`, {
        method: 'PUT',
        headers: { ...outsiderHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Ajeno' }),
      });
      assert(outsiderUpdateRes.status === 404, 'PUT blocks non-participants (404)');

      const invalidUpdateRes = await fetch(`${baseUrl}/api/notifications/${reminderId}`, {
        method: 'PUT',
        headers: { ...senderHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ remind_at: 'fecha-invalida' }),
      });
      assert(invalidUpdateRes.status === 400, 'PUT rejects invalid remind_at (400)');
    }

    // -----------------------------------------------------------------------
    // 7. Deletion permissions and isolation
    // -----------------------------------------------------------------------
    {
      const outsiderDeleteRes = await fetch(`${baseUrl}/api/notifications/${reminderId}`, {
        method: 'DELETE',
        headers: outsiderHeaders,
      });
      assert(outsiderDeleteRes.status === 404, 'DELETE blocks non-participants (404)');

      const recipientDeleteRes = await fetch(`${baseUrl}/api/notifications/${reminderId}`, {
        method: 'DELETE',
        headers: recipientHeaders,
      });
      assert(recipientDeleteRes.status === 200, 'DELETE allows the recipient to delete (200)');

      const afterDeleteRes = await fetch(`${baseUrl}/api/notifications/${reminderId}`, {
        headers: senderHeaders,
      });
      assert(afterDeleteRes.status === 404, 'Deleted notification is no longer retrievable (404)');

      const missingDeleteRes = await fetch(`${baseUrl}/api/notifications/${reminderId}`, {
        method: 'DELETE',
        headers: senderHeaders,
      });
      assert(missingDeleteRes.status === 404, 'DELETE of missing notification returns 404');
    }
  } catch (err) {
    console.error('Notification tests encountered error:', err);
    failed++;
  } finally {
    for (const nid of createdNotificationIds) {
      try {
        db.prepare('DELETE FROM notifications WHERE id = ?').run(nid);
      } catch (_) {}
    }

    for (const uid of createdUserIds) {
      try {
        db.prepare('DELETE FROM notifications WHERE sender_id = ? OR recipient_id = ?').run(uid, uid);
      } catch (_) {}
      try {
        db.prepare('DELETE FROM users WHERE id = ?').run(uid);
      } catch (_) {}
    }

    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  console.log(`\n=== NOTIFICATION TEST RESULTS: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL NOTIFICATION TESTS PASSED!\n');
    process.exit(0);
  }
}

runNotificationTests().catch((err) => {
  console.error('Fatal error during notification tests:', err);
  process.exit(1);
});
