/// <reference path="../pb_data/types.d.ts" />
// Item 2: give every existing user the default categories (when they have none) and
// remap legacy name-based transaction categoryIds to the matching category record.
migrate((app) => {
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
  const categoriesCollection = app.findCollectionByNameOrId('categories');

  for (const user of app.findAllRecords('users')) {
    const filter = "userId = '" + user.id + "'";
    let categories = app.findRecordsByFilter('categories', filter, '', 0, 0);
    if (!categories.length) {
      for (const category of defaults) {
        const record = new Record(categoriesCollection);
        record.set('userId', user.id);
        record.set('name', category.name);
        record.set('type', category.type);
        record.set('color', category.color);
        record.set('isCustom', false);
        app.save(record);
      }
      categories = app.findRecordsByFilter('categories', filter, '', 0, 0);
    }

    const byId = new Set(categories.map((c) => c.id));
    const byNameAndType = new Map(categories.map((c) => [c.getString('type') + '|' + c.getString('name'), c]));

    for (const txn of app.findRecordsByFilter('transactions', filter, '', 0, 0)) {
      const categoryId = txn.getString('categoryId');
      if (byId.has(categoryId)) continue;
      const match = byNameAndType.get(txn.getString('type') + '|' + txn.getString('categoryName'));
      if (!match) continue;
      txn.set('categoryId', match.id);
      txn.set('categoryName', match.getString('name'));
      app.save(txn);
    }
  }
}, (app) => {
  // No rollback: seeded categories and repaired links are data-preserving.
});
