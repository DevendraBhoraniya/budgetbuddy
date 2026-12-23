/// <reference path="../pb_data/types.d.ts" />
// One budget per user per month: remove legacy duplicates (keeping the most recently
// updated row) before adding the unique index so existing databases can migrate.
migrate((app) => {
  const groups = new Map();
  for (const budget of app.findAllRecords('budgets')) {
    const key = budget.getString('userId') + '|' + budget.getString('month');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(budget);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => String(a.getString('updated')).localeCompare(String(b.getString('updated'))));
    for (let i = 0; i < group.length - 1; i++) app.delete(group[i]);
  }

  const collection = app.findCollectionByNameOrId('budgets');
  collection.indexes = (collection.indexes || []).filter((index) => !index.includes('idx_budgets_user_month')).concat(
    "CREATE UNIQUE INDEX `idx_budgets_user_month` ON `budgets` (`userId`, `month`)"
  );
  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('budgets');
  collection.indexes = (collection.indexes || []).filter(
    (index) => !index.includes('idx_budgets_user_month')
  );
  app.save(collection);
});
