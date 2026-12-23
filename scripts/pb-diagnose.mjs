const PB_URL = process.env.VITE_POCKETBASE_URL;
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

if (!PB_URL) {
  throw new Error('Missing VITE_POCKETBASE_URL. Run with: node --env-file=.env scripts/pb-diagnose.mjs');
}

if (!email || !password) {
  throw new Error('Missing E2E_EMAIL/E2E_PASSWORD. Run with: node --env-file=.env scripts/pb-diagnose.mjs');
}

async function request(path, options = {}) {
  const res = await fetch(`${PB_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  return { status: res.status, ok: res.ok, data };
}

async function main() {
  const login = await request('/api/collections/users/auth-with-password', {
    method: 'POST',
    body: { identity: email, password },
  });
  console.log('login', login.status, login.data?.record?.email ?? login.data?.message);
  if (!login.ok) return;
  const token = login.data.token;
  const userId = login.data.record.id;
  const stamp = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const created = [];

  async function create(collection, body, filter) {
    const res = await request(`/api/collections/${collection}/records`, { method: 'POST', token, body });
    console.log(`create ${collection}`, res.status, res.ok ? res.data.id : JSON.stringify(res.data));
    if (res.ok) created.push({ collection, id: res.data.id });
    if (filter) {
      const list = await request(`/api/collections/${collection}/records?perPage=100&filter=${encodeURIComponent(filter)}`, { token });
      console.log(` list ${collection}`, list.status, `count=${list.data.totalItems ?? list.data.items?.length}`);
    }
    return res;
  }

  await create('categories', { userId, name: `Diag ${stamp}`, type: 'expense', color: '#ef4444', isCustom: true }, `userId = '${userId}'`);
  const txn = await create('transactions', {
    userId, type: 'expense', amount: 12.34, currency: 'INR', categoryId: 'Food', categoryName: 'Food',
    paymentMethod: 'cash', note: `diag ${stamp}`, date: today, isRecurring: false, recurrencePattern: 'none',
  }, `userId = '${userId}' && deletedAt = ''`);
  await create('budgets', { userId, month: today.slice(0, 7), totalLimit: 12345, currency: 'INR', alertThreshold: 0.8 }, `userId = '${userId}'`);
  await create('savings_goals', { userId, name: `Diag goal ${stamp}`, targetAmount: 9999, currentAmount: 0, targetDate: today }, `userId = '${userId}'`);
  await create('bill_reminders', { userId, name: `Diag bill ${stamp}`, amount: 555, currency: 'INR', dueDate: today, isPaid: false, repeatMonthly: false }, `userId = '${userId}'`);

  // Recurring template + one generated instance, mirroring recurring.service.ts
  const template = await create('transactions', {
    userId, type: 'expense', amount: 77, currency: 'INR', categoryId: 'Utilities', categoryName: 'Utilities',
    paymentMethod: 'bank', note: `diag recurring ${stamp}`, date: today, isRecurring: true,
    recurrencePattern: 'monthly', recurrenceEndDate: today,
  });
  if (template.ok) {
    await create('transactions', {
      userId, type: 'expense', amount: 77, currency: 'INR', categoryId: 'Utilities', categoryName: 'Utilities',
      paymentMethod: 'bank', note: `diag recurring ${stamp}`, date: today, isRecurring: false,
      recurrencePattern: 'none', parentTransactionId: template.data.id,
    });
  }

  console.log('txn id:', txn.data?.id);
  for (const item of created.reverse()) {
    const del = await request(`/api/collections/${item.collection}/records/${item.id}`, { method: 'DELETE', token });
    console.log('cleanup', item.collection, item.id, del.status);
  }
}

main().catch((err) => { console.error(err); process.exit(1); });