// Security guard (PocketBase 0.40):
// - role and isActive are superuser-managed (Admin UI) fields. Non-superuser API
//   writes can never change them, even if the request body includes them.
// - New non-superuser signups always get role=user and isActive=true.
onRecordCreateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    e.record.set('role', 'user');
    e.record.set('isActive', true);
  }
  e.next();
}, 'users');

onRecordUpdateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    const original = e.record.original();
    e.record.set('role', original.getString('role'));
    e.record.set('isActive', original.getBool('isActive'));
  }
  e.next();
}, 'users');

// Item 5: deactivated accounts cannot authenticate or refresh a session.
onRecordAuthRequest((e) => {
  if (e.record && !e.record.getBool('isActive')) {
    throw new ForbiddenError('Account is deactivated. Contact an administrator.');
  }
  e.next();
}, 'users');

cronAdd('purge-soft-deleted', '* * * * *', () => {
  try {
    require(`${__hooks}/purge.js`)();
  } catch (error) {
    console.log('purge failed: ' + error);
  }
});

// Deactivated accounts also lose access with any token issued before deactivation.
routerUse((e) => {
  try {
    require(`${__hooks}/purge.js`)();
  } catch (error) {
    console.log('purge failed: ' + error);
  }
  if (e.hasSuperuserAuth()) return e.next();
  const auth = e.requestInfo().auth;
  if (auth && !auth.getBool('isActive')) {
    throw new ForbiddenError('Account is deactivated. Contact an administrator.');
  }
  return e.next();
});

// Every new user starts with the standard categories so transactions can reference real category records.
onRecordAfterCreateSuccess((e) => {
  const defaults = [
    { name: 'Food', type: 'expense', color: '#ef4444' },
    { name: 'Transport', type: 'expense', color: '#f59e0b' },
    { name: 'Utilities', type: 'expense', color: '#8b5cf6' },
    { name: 'Entertainment', type: 'expense', color: '#ec4899' },
    { name: 'Salary', type: 'income', color: '#22c55e' },
    { name: 'Freelance', type: 'income', color: '#3b82f6' },
    { name: 'Investment', type: 'income', color: '#14b8a6' },
    { name: 'Other', type: 'expense', color: '#6b7280' },
  ];
  const collection = $app.findCollectionByNameOrId('categories');
  for (const category of defaults) {
    const record = new Record(collection);
    record.set('userId', e.record.id);
    record.set('name', category.name);
    record.set('type', category.type);
    record.set('color', category.color);
    record.set('isCustom', false);
    $app.save(record);
  }
  e.next();
}, 'users');

// Atomic updates so concurrent taps/clients cannot overwrite each other's changes.
routerAdd('POST', '/api/budgetbuddy/savings-goals/{id}/add', (e) => {
  const auth = e.requestInfo().auth;
  const amount = Number(e.requestInfo().body.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new BadRequestError('Amount must be greater than 0.');
  let updated;
  $app.runInTransaction((txApp) => {
    const record = txApp.findRecordById('savings_goals', e.request.pathValue('id'));
    if (record.getString('userId') !== auth.id) throw new ForbiddenError();
    record.set('currentAmount', record.getFloat('currentAmount') + amount);
    txApp.save(record);
    updated = record;
  });
  return e.json(200, updated);
}, $apis.requireAuth());

routerAdd('POST', '/api/budgetbuddy/bill-reminders/{id}/toggle-paid', (e) => {
  const auth = e.requestInfo().auth;
  let updated;
  $app.runInTransaction((txApp) => {
    const record = txApp.findRecordById('bill_reminders', e.request.pathValue('id'));
    if (record.getString('userId') !== auth.id) throw new ForbiddenError();
    if (!record.getBool('isPaid') && record.getBool('repeatMonthly')) {
      const pad2 = (value) => String(value).padStart(2, '0');
      const [year, month, day] = record.getString('dueDate').slice(0, 10).split('-').map(Number);
      const targetYear = month === 12 ? year + 1 : year;
      const targetMonth = month === 12 ? 0 : month;
      const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
      record.set('dueDate', `${targetYear}-${pad2(targetMonth + 1)}-${pad2(Math.min(day, lastDay))}`);
    } else {
      record.set('isPaid', !record.getBool('isPaid'));
    }
    txApp.save(record);
    updated = record;
  });
  return e.json(200, updated);
}, $apis.requireAuth());
