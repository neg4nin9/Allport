process.env.NODE_ENV = 'test';

import http from 'http';
import dotenv from 'dotenv';
import app from '../index';
import { verifyToken, checkRole } from '../middlewares/auth.middleware';

dotenv.config();

// Define temporary RBAC test endpoints on app to verify checkRole middleware
app.get('/api/test/admin-role', verifyToken, checkRole('admin'), (_req, res) => {
  res.json({ success: true, message: 'Welcome Admin' });
});

app.get('/api/test/therapist-role', verifyToken, checkRole(['therapist']), (_req, res) => {
  res.json({ success: true, message: 'Welcome Therapist' });
});

async function runAuthTests() {
  console.log('=== RUNNING AUTHENTICATION & RBAC TEST SUITE ===\n');

  // Start test server on ephemeral port
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to obtain server address');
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

  try {
    const adminEmail = process.env.DEFAULT_ADMIN_EMAIL || 'admin@allport.com';
    const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin123!*';

    // TEST 1: Missing credentials on login
    {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json() as any;
      assert(res.status === 400, 'POST /api/auth/login rejects empty credentials with 400', `Got ${res.status}: ${JSON.stringify(data)}`);
    }

    // TEST 2: Invalid password
    {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: 'WrongPassword123!' }),
      });
      const data = await res.json() as any;
      assert(res.status === 401, 'POST /api/auth/login rejects wrong password with 401', `Got ${res.status}: ${JSON.stringify(data)}`);
    }

    // TEST 3: Successful login with valid admin credentials
    let authToken = '';
    let authCookie = '';
    {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      });
      const data = await res.json() as any;
      const setCookieHeader = res.headers.get('set-cookie') || '';

      assert(res.status === 200, 'POST /api/auth/login succeeds with 200 on valid credentials');
      assert(data.user && data.user.email === adminEmail, 'Response contains sanitized user object');
      assert(data.user && !('password_hash' in data.user), 'Response does NOT leak password_hash');
      assert(typeof data.token === 'string' && data.token.length > 20, 'Response includes valid signed JWT token');
      assert(setCookieHeader.toLowerCase().includes('httponly'), 'Set-Cookie header includes HttpOnly flag');
      assert(setCookieHeader.toLowerCase().includes('allport_token='), 'Set-Cookie header includes allport_token cookie');

      authToken = data.token;
      // Extract cookie for subsequent tests
      const cookieMatch = setCookieHeader.match(/allport_token=[^;]+/);
      if (cookieMatch) {
        authCookie = cookieMatch[0];
      }
    }

    // TEST 4: GET /api/auth/me without token (Unauthorized)
    {
      const res = await fetch(`${baseUrl}/api/auth/me`);
      assert(res.status === 401, 'GET /api/auth/me rejects unauthenticated request with 401');
    }

    // TEST 5: GET /api/auth/me with invalid token
    {
      const res = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: 'Bearer this-is-an-invalid-fake-token' },
      });
      assert(res.status === 401, 'GET /api/auth/me rejects invalid token with 401');
    }

    // TEST 6: GET /api/auth/me with Bearer Authorization Header
    {
      const res = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json() as any;
      assert(res.status === 200, 'GET /api/auth/me succeeds with Bearer token');
      assert(data.user && data.user.email === adminEmail, 'Profile email matches authenticated user');
    }

    // TEST 7: GET /api/auth/me with HttpOnly Cookie
    {
      const res = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: authCookie },
      });
      const data = await res.json() as any;
      assert(res.status === 200, 'GET /api/auth/me succeeds with HttpOnly cookie');
      assert(data.user && data.user.role === 'admin', 'Profile role correctly reflects user role');
    }

    // TEST 8: RBAC checkRole - Admin accessing admin-only endpoint (Authorized)
    {
      const res = await fetch(`${baseUrl}/api/test/admin-role`, {
        headers: { Cookie: authCookie },
      });
      const data = await res.json() as any;
      assert(res.status === 200, 'checkRole allows admin user into admin-only endpoint (200)');
      assert(data.success === true, 'Admin endpoint returned expected response');
    }

    // TEST 9: RBAC checkRole - Admin accessing therapist-only endpoint (Forbidden)
    {
      const res = await fetch(`${baseUrl}/api/test/therapist-role`, {
        headers: { Cookie: authCookie },
      });
      const data = await res.json() as any;
      assert(res.status === 403, 'checkRole denies admin access to therapist-only endpoint with 403 Forbidden');
      assert(data.error === 'Forbidden', 'Error response indicates Forbidden access');
    }

    // TEST 10: POST /api/auth/logout
    {
      const res = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
      });
      const data = await res.json() as any;
      const setCookieHeader = res.headers.get('set-cookie') || '';

      assert(res.status === 200, 'POST /api/auth/logout returns 200 OK');
      assert(data.message === 'Logout successful', 'Logout returns success message');
      assert(
        setCookieHeader.toLowerCase().includes('allport_token=;') ||
        setCookieHeader.toLowerCase().includes('expires=thu, 01 jan 1970') ||
        setCookieHeader.toLowerCase().includes('max-age=0'),
        'Logout Set-Cookie clears the authentication cookie'
      );
    }
  } catch (err) {
    console.error('Test execution failed with error:', err);
    failed++;
  } finally {
    server.close();
  }

  console.log(`\n=== RESULTS: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL AUTH TESTS PASSED!\n');
    process.exit(0);
  }
}

runAuthTests();
