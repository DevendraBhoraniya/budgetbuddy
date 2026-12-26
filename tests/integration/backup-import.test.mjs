// Integration test for atomic server-side backup import.
// Run with: node tests/integration/backup-import.test.mjs
// Requires the pinned PocketBase binary (PB_BIN override) and starts a disposable instance.
import { spawn } from 'node:child_process';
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

const dataDir = mkdtempSync(path.join(tmpdir(), 'bb-import-it-'));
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

const list = async (collection, token) => {
  const result = await request('GET', `/api/collections/${collection}/records?perPage=200`, undefined, token);
  assert.equal(result.status, 200, `list ${collection}: ${JSON.stringify(result.data)}`);
  return result.data.items;
};

const createUser = async (email) => {
  const password = 'password12345';
  const signup = await request('POST', '/api/collections/users/records', {
    email, password, passwordConfirm: password, name: email.split('@')[0],
  });
  assert.equal(signup.status, 200, `signup: ${JSON.stringify(signup.data)}`);
  const auth = await request('POST', '/api/collections/users/auth-with-password', { identity: email, password });
  assert.equal(auth.status, 200, `auth: ${JSON.stringify(auth.data)}`);
  return { id: auth.data.record.id, token: auth.data.token };
};

const tx = (id, userId, overrides = {}) => ({
  id, userId, type: 'expense', amount: 10, currency: 'INR', categoryId: '', categoryName: 'Uncategorized',
  paymentMethod: 'cash', note: '', date: '2026-12-24', recurrencePattern: 'none', ...overrides,
});

const budget = (id, userId, month, limit) => ({
  id, userId, month, totalLimit: limit, currency: 'INR', categoryId: '', categoryLimit: 0, alertThreshold: 0.8,
});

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

  const alice = await createUser(`alice-${Date.now()}@test.local`);
  const bob = await createUser(`bob-${Date.now()}@test.local`);

  const aliceCategories = await list('categories', alice.token);
  assert.ok(aliceCategories.length > 0);

  // Seed Alice with an existing same-month budget and transaction.
  const oldBudget = await request('POST', '/api/collections/budgets/records', {
    ...budget('', alice.id, '2026-12', 500), categoryId: aliceCategories[0].id,
  }, alice.token);
  assert.equal(oldBudget.status, 200, JSON.stringify(oldBudget.data));
  const oldTx = await request('POST', '/api/collections/transactions/records', tx('', alice.id, {
    categoryId: aliceCategories[0].id, categoryName: aliceCategories[0].name,
  }), alice.token);
  assert.equal(oldTx.status, 200, JSON.stringify(oldTx.data));
  const bobTx = await request('POST', '/api/collections/transactions/records', tx('', bob.id, { amount: 99 }), bob.token);
  assert.equal(bobTx.status, 200, JSON.stringify(bobTx.data));

  const payload = {
    collections: {
      categories: [{ id: 'newcat000000001', userId: 'attacker', name: 'Imported', type: 'expense', color: '#123456', isCustom: true }],
      transactions: [
        tx('newtx0000000001', 'attacker', { categoryId: 'newcat000000001', categoryName: 'Imported', amount: 42 }),
        tx('newtx0000000002', 'attacker', { amount: 7 }),
      ],
      budgets: [budget('newbudget000001', 'attacker', '2026-12', 9999)],
      savings_goals: [],
      bill_reminders: [],
    },
  };

  await run('requires authentication', async () => {
    const result = await request('POST', '/api/budgetbuddy/import', payload);
    assert.ok(result.status === 401 || result.status === 403, `status ${result.status}`);
  });

  await run('restores onto an account that already has a same-month budget', async () => {
    const result = await request('POST', '/api/budgetbuddy/import', payload, alice.token);
    assert.equal(result.status, 200, JSON.stringify(result.data));
    assert.equal(result.data.imported, 4);

    const budgets = await list('budgets', alice.token);
    assert.equal(budgets.length, 1);
    assert.equal(budgets[0].id, 'newbudget000001');
    assert.equal(budgets[0].month, '2026-12');
    assert.equal(budgets[0].totalLimit, 9999);
    assert.equal(budgets[0].userId, alice.id);

    const transactions = await list('transactions', alice.token);
    assert.deepEqual(transactions.map((r) => r.id).sort(), ['newtx0000000001', 'newtx0000000002']);
    const blankCategory = transactions.find((r) => r.id === 'newtx0000000002');
    assert.equal(blankCategory.categoryId, '');
    assert.equal(blankCategory.categoryName, 'Uncategorized');
    assert.ok(transactions.every((r) => r.userId === alice.id));

    const categories = await list('categories', alice.token);
    assert.deepEqual(categories.map((r) => r.id), ['newcat000000001']);
    assert.equal(categories[0].userId, alice.id);

    const bobRecords = await list('transactions', bob.token);
    assert.deepEqual(bobRecords.map((r) => r.id), [bobTx.data.id]);
  });

  await run('failed import midway leaves previous data intact', async () => {
    const beforeBudgets = await list('budgets', alice.token);
    const beforeTransactions = await list('transactions', alice.token);
    const beforeCategories = await list('categories', alice.token);

    const broken = {
      collections: {
        categories: [{ id: 'broken000000001', userId: 'attacker', name: 'Broken', type: 'expense', color: '#111111', isCustom: true }],
        transactions: [
          tx('broken000000002', 'attacker', { amount: 1 }),
          { ...tx('broken000000003', 'attacker'), paymentMethod: 'not-a-payment-method' },
        ],
        budgets: [],
        savings_goals: [],
        bill_reminders: [],
      },
    };
    const result = await request('POST', '/api/budgetbuddy/import', broken, alice.token);
    assert.ok(result.status >= 400, `expected failure, got ${result.status}`);

    assert.deepEqual((await list('budgets', alice.token)).map((r) => r.id), beforeBudgets.map((r) => r.id));
    assert.deepEqual((await list('transactions', alice.token)).map((r) => r.id).sort(), beforeTransactions.map((r) => r.id).sort());
    assert.deepEqual((await list('categories', alice.token)).map((r) => r.id), beforeCategories.map((r) => r.id));
  });

  await run('rejects malformed payloads without touching data', async () => {
    const before = await list('transactions', alice.token);
    const result = await request('POST', '/api/budgetbuddy/import', { collections: { categories: 'bad' } }, alice.token);
    assert.equal(result.status, 400);
    const after = await list('transactions', alice.token);
    assert.deepEqual(after.map((r) => r.id), before.map((r) => r.id));
  });
} finally {
  pb.kill();
  await new Promise((resolve) => setTimeout(resolve, 300));
  try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* cleanup */ }
}

if (failures > 0) process.exit(1);
