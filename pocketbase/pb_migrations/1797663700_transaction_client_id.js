/// <reference path="../pb_data/types.d.ts" />
// Offline create idempotency: each outbox create carries its own clientId, so a
// retried create after a lost response reuses the record instead of duplicating it.
migrate((app) => {
  const collection = app.findCollectionByNameOrId('transactions');
  if (!collection.fields.getByName('clientId')) {
    collection.fields.add(new Field({ name: 'clientId', type: 'text', max: 64 }));
  }
  collection.indexes = (collection.indexes || []).filter(
    (index) => !index.includes('idx_transactions_client_id')
  ).concat(
    "CREATE UNIQUE INDEX `idx_transactions_client_id` ON `transactions` (`clientId`) WHERE `clientId` != ''"
  );
  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('transactions');
  collection.indexes = (collection.indexes || []).filter(
    (index) => !index.includes('idx_transactions_client_id')
  );
  collection.fields.removeByName('clientId');
  app.save(collection);
});
