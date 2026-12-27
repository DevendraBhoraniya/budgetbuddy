// Integration test for hard account deletion (step 3).
// Run with: node tests/integration/delete-account.test.mjs
// Requires the pinned PocketBase binary (PB_BIN override) and starts a disposable instance.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..', '..');
const binary = process.env.PB_BIN || (process.platform === 'win32' ? path.join(root, 'pocketbase', 'pocketbase.exe') : path.join(root, 'pocketbase', 'pocketbase'));
if (!existsSync(binary)) {
  console.log(`SKIP: PocketBase binary not found at ${binary}`);
  process.exit(0);
}

const port = await new Promise((resolve, reject) => {
  const server = createServer();
  server.listen(0, '127.0.0.1', () => {
    const address = server.address();
    server.close(() => resolve(address.port));
  });
  server.on('error', reject);
});

const dataDir = mkdtempSync(path.join(tmpdir(), 'bb-delete-it-'));
const SUPER_EMAIL = 'it-super@test.local';
const SUPER_PASSWORD = 'password12345';

// Create the superuser before the server starts so the test can verify that
// records (including soft-deleted leftovers) are really gone.
const su = spawnSync(binary, ['superuser', 'upsert', SUPER_EMAIL, SUPER_PASSWORD, `--dir=${dataDir}`], { cwd: root, encoding: 'utf8' });
if (su.status !== 0) {
  console.error(`superuser upsert failed:\n${su.stdout}\n${su.stderr}`);
  process.exit(1);
}

const pb = spawn(binary, [
  'serve',
  `--http=127.0.0.1:${port}`,
  `--dir=${dataDir}`,
  '--migrationsDir=pocketbase/pb_migrations',
  '--hooksDir=pocketbase/pb_hooks',
], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
let pbLog = '';
pb.stdout.on('data', (chunk) => { pbLog += chunk; });
pb.stderr.on('data', (chunk) => { pbLog += chunk; });

const base = `http://127.0.0.1:${port}`;
const request = async (method, route, body, token) => {
  const response = await fetch(base + route, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: response.status, data };
};

const waitForHealth = async () => {
  for (let i = 0; i < 80; i++) {
    if (pb.exitCode !== null) throw new Error(`PocketBase exited early:\n${pbLog}`);
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return;
    } catch { /* starting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`PocketBase did not start:\n${pbLog}`);
};

const list = async (collection, token, filter) => {
  const query = filter ? `&filter=${encodeURIComponent(filter)}` : '';
  const result = await request('GET', `/api/collections/${collection}/records?perPage=200${query}`, undefined, token);
  assert.equal(result.status, 200, `list ${collection}: ${JSON.stringify(result.data)}`);
  return result.data.items;
};

const createUser = async (email, role) => {
  const password = 'password12345';
  const body = { email, password, passwordConfirm: password, name: email.split('@')[0] };
  // Public signup cannot set role (hooks force role=user), so admins are
  // created through the superuser API like a real operator would.
  const signup = role
    ? await request('POST', '/api/collections/users/records', { ...body, role, isActive: true }, superToken)
    : await request('POST', '/api/collections/users/records', body);
  assert.equal(signup.status, 200, `signup: ${JSON.stringify(signup.data)}`);
  const auth = await request('POST', '/api/collections/users/auth-with-password', { identity: email, password });
  assert.equal(auth.status, 200, `auth: ${JSON.stringify(auth.data)}`);
  return { id: auth.data.record.id, token: auth.data.token, email };
};

let superToken = '';
let failures = 0;
const run = async (name, fn) => {
  try {
    await fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failures++;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
};

try {
  await waitForHealth();
  const superAuth = await request('POST', '/api/collections/_superusers/auth-with-password', { identity: SUPER_EMAIL, password: SUPER_PASSWORD });
  assert.equal(superAuth.status, 200, `superuser auth: ${JSON.stringify(superAuth.data)}`);
  superToken = superAuth.data.token;

  const alice = await createUser(`alice-${Date.now()}@test.local`);
  const bob = await createUser(`bob-${Date.now()}@test.local`);
  const aliceCategories = await list('categories', alice.token);
  assert.ok(aliceCategories.length > 0, 'default categories should exist for a new user');

  // Seed Alice with one record of every collection, including a soft-deleted leftover.
  const seedTx = async (token, userId, overrides = {}) => request('POST', '/api/collections/transactions/records', {
    userId, type: 'expense', amount: 10, currency: 'INR', categoryId: '', categoryName: 'Uncategorized',
    paymentMethod: 'cash', note: '', date: '2026-12-24', recurrencePattern: 'none', ...overrides,
  }, token);
  assert.equal((await seedTx(alice.token, alice.id)).status, 200);
  const softDeleted = await seedTx(alice.token, alice.id, { deletedAt: new Date().toISOString().replace('T', ' ').slice(0, 23) + 'Z' });
  assert.equal(softDeleted.status, 200, JSON.stringify(softDeleted.data));
  const budget = await request('POST', '/api/collections/budgets/records', {
    userId: alice.id, month: '2026-12', totalLimit: 500, currency: 'INR', categoryId: aliceCategories[0].id, alertThreshold: 0.8,
  }, alice.token);
  assert.equal(budget.status, 200, JSON.stringify(budget.data));
  const goal = await request('POST', '/api/collections/savings_goals/records', {
    userId: alice.id, name: 'Trip', targetAmount: 1000, currentAmount: 50, currency: 'INR', targetDate: '2027-06-01',
  }, alice.token);
  assert.equal(goal.status, 200, JSON.stringify(goal.data));
  const bill = await request('POST', '/api/collections/bill_reminders/records', {
    userId: alice.id, name: 'Rent', amount: 900, currency: 'INR', isPaid: false, repeatMonthly: true, dueDate: '2027-01-01',
  }, alice.token);
  assert.equal(bill.status, 200, JSON.stringify(bill.data));
  const bobTx = await seedTx(bob.token, bob.id, { amount: 99 });
  assert.equal(bobTx.status, 200);

  await run('requires authentication', async () => {
    const result = await request('POST', '/api/budgetbuddy/delete-account');
    assert.ok(result.status === 401 || result.status === 403, `status ${result.status}`);
  });

  await run('log settings are minimised (7-day retention, no IP/auth-id logging)', async () => {
    const settings = await request('GET', '/api/settings', undefined, superToken);
    assert.equal(settings.status, 200);
    assert.equal(settings.data.logs.maxDays, 7);
    assert.equal(settings.data.logs.logIP, false);
    assert.equal(settings.data.logs.logAuthId, false);
  });

  await run('deletes the account, all records including soft-deleted leftovers, and leaves other users untouched', async () => {
    const result = await request('POST', '/api/budgetbuddy/delete-account', {}, alice.token);
    assert.equal(result.status, 200, JSON.stringify(result.data));
    assert.equal(result.data.deleted, true);

    // The account can no longer authenticate.
    const reauth = await request('POST', '/api/collections/users/auth-with-password', { identity: alice.email, password: 'password12345' });
    assert.ok(reauth.status >= 400, `expected auth failure, got ${reauth.status}`);

    // Every collection Alice owned is empty, verified with the superuser token.
    for (const collection of ['transactions', 'budgets', 'savings_goals', 'bill_reminders', 'categories']) {
      const remaining = await list(collection, superToken, `userId='${alice.id}'`);
      assert.equal(remaining.length, 0, `${collection} still has ${remaining.length} records for the deleted user`);
    }
    const userRecord = await request('GET', `/api/collections/users/records/${alice.id}`, undefined, superToken);
    assert.ok(userRecord.status === 404, `user record still exists: ${userRecord.status}`);

    // Bob's data is untouched.
    const bobRecords = await list('transactions', bob.token);
    assert.deepEqual(bobRecords.map((r) => r.id), [bobTx.data.id]);
    const bobCategories = await list('categories', bob.token);
    assert.ok(bobCategories.length > 0);
  });

  await run('the last admin cannot delete themselves', async () => {
    const admin = await createUser(`admin-${Date.now()}@test.local`, 'admin');
    const result = await request('POST', '/api/budgetbuddy/delete-account', {}, admin.token);
    assert.equal(result.status, 400, `expected 400, got ${result.status}: ${JSON.stringify(result.data)}`);
    const stillThere = await request('GET', `/api/collections/users/records/${admin.id}`, undefined, superToken);
    assert.equal(stillThere.status, 200);

    // With a second admin in place, the first can delete themselves.
    await createUser(`admin2-${Date.now()}@test.local`, 'admin');
    const after = await request('POST', '/api/budgetbuddy/delete-account', {}, admin.token);
    assert.equal(after.status, 200, JSON.stringify(after.data));
  });
} finally {
  pb.kill();
  await new Promise((resolve) => setTimeout(resolve, 300));
  try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* cleanup */ }
}

if (failures > 0) process.exit(1);
