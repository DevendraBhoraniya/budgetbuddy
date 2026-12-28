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

// Hard-delete the authenticated user's account and every record they own,
// including soft-deleted leftovers. The last admin cannot delete themselves.
routerAdd('POST', '/api/budgetbuddy/delete-account', (e) => {
  const userId = e.requestInfo().auth.id;
  $app.runInTransaction((txApp) => {
    const user = txApp.findRecordById('users', userId);
    if (user.getString('role') === 'admin') {
      let admins = 0;
      for (const _ of txApp.findAllRecords('users', $dbx.hashExp({ role: 'admin' }))) admins++;
      if (admins <= 1) throw new BadRequestError('The last admin account cannot be deleted. Make another user an admin first.');
    }
    // Children before parents: budgets reference categories via a relation.
    for (const name of ['transactions', 'budgets', 'savings_goals', 'bill_reminders', 'categories']) {
      for (const record of txApp.findAllRecords(name, $dbx.hashExp({ userId }))) txApp.delete(record);
    }
    txApp.delete(user);
  });
  return e.json(200, { deleted: true });
}, $apis.requireAuth());

// #2: replace only the authenticated owner's rows in a single transaction so a
// failed import leaves the previous data untouched.
routerAdd('POST', '/api/budgetbuddy/import', (e) => {
  const auth = e.requestInfo().auth;
  const body = e.requestInfo().body || {};
  const collections = body.collections;
  const names = ['categories', 'transactions', 'budgets', 'savings_goals', 'bill_reminders'];
  // Validate the whole payload before opening the transaction.
  if (!collections || typeof collections !== 'object') throw new BadRequestError('Invalid import payload.');
  for (const name of names) {
    if (!Array.isArray(collections[name])) throw new BadRequestError('Invalid import payload.');
    for (const data of collections[name]) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new BadRequestError('Invalid import payload.');
      if (typeof data.id !== 'string' || !/^[a-z0-9]{15}$/.test(data.id)) throw new BadRequestError('Invalid import record id.');
    }
  }
  const userId = auth.id;
  let imported = 0;
  let failedRecord = '';
  try {
    $app.runInTransaction((txApp) => {
      for (const name of names.slice().reverse()) {
        const oldRecords = txApp.findAllRecords(name, $dbx.hashExp({ userId }));
        for (const record of oldRecords) txApp.delete(record);
      }
      for (const name of names) {
        const collection = txApp.findCollectionByNameOrId(name);
        for (const data of collections[name]) {
          const record = new Record(collection);
          for (const key in data) {
            if (key === 'id' || key === 'userId' || key === 'created' || key === 'updated' || key === 'collectionId' || key === 'collectionName' || key === 'expand') continue;
            record.set(key, data[key]);
          }
          // Server-side normalization: old backups can predate required fields.
          // This works even when the client is an older cached frontend build.
          if (name === 'budgets' && typeof data.alertThreshold !== 'number') {
            record.set('alertThreshold', 0.8);
          }
          if (name === 'transactions') {
            if (typeof data.isRecurring !== 'boolean') record.set('isRecurring', false);
            if (typeof data.recurrencePattern !== 'string' || !data.recurrencePattern) record.set('recurrencePattern', 'none');
          }
          record.set('id', data.id);
          record.set('userId', userId);
          try {
            txApp.save(record);
          } catch (err) {
            // Rethrow so the whole import rolls back, then report details below:
            // PocketBase replaces errors thrown inside a transaction with a
            // generic "Something went wrong" message.
            failedRecord = name + ' record "' + data.id + '": ' + (err && err.message ? err.message : String(err));
            throw err;
          }
          imported++;
        }
      }
    });
  } catch (err) {
    if (failedRecord) throw new BadRequestError(failedRecord);
    throw err;
  }
  return e.json(200, { imported });
}, $apis.requireAuth());
