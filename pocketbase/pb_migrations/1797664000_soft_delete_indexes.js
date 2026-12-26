/// <reference path="../pb_data/types.d.ts" />
// The purge cron filters every soft-deletable collection by deletedAt once a minute.
migrate((app) => {
  for (const name of ['categories', 'transactions', 'budgets', 'savings_goals', 'bill_reminders']) {
    const collection = app.findCollectionByNameOrId(name);
    const index = `idx_${name}_deleted_at`;
    collection.indexes = (collection.indexes || []).filter((item) => !item.includes(index)).concat(
      `CREATE INDEX \`${index}\` ON \`${name}\` (\`deletedAt\`) WHERE \`deletedAt\` != ''`
    );
    app.save(collection);
  }
}, (app) => {
  for (const name of ['categories', 'transactions', 'budgets', 'savings_goals', 'bill_reminders']) {
    const collection = app.findCollectionByNameOrId(name);
    const index = `idx_${name}_deleted_at`;
    collection.indexes = (collection.indexes || []).filter((item) => !item.includes(index));
    app.save(collection);
  }
});
