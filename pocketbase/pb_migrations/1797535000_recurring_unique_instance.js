/// <reference path="../pb_data/types.d.ts" />
// Item 10: a recurring template can generate at most one instance per date.
migrate((app) => {
  const collection = app.findCollectionByNameOrId('transactions');
  const existing = collection.indexes || [];
  collection.indexes = existing.filter((index) => !index.includes('idx_transactions_parent_date')).concat(
    "CREATE UNIQUE INDEX `idx_transactions_parent_date` ON `transactions` (`parentTransactionId`, `date`) WHERE `parentTransactionId` != ''"
  );
  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('transactions');
  collection.indexes = (collection.indexes || []).filter(
    (index) => !index.includes('idx_transactions_parent_date')
  );
  app.save(collection);
});
