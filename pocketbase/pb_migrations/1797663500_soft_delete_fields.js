/// <reference path="../pb_data/types.d.ts" />
// Deletes are soft (deletedAt set) so the UI can undo them for one minute;
// the purge job in pb_hooks/main.pb.js hard-deletes them after the grace period.
migrate((app) => {
  for (const name of ['categories', 'budgets', 'bill_reminders', 'savings_goals']) {
    const collection = app.findCollectionByNameOrId(name);
    if (collection.fields.getByName('deletedAt')) continue;
    collection.fields.add(new Field({ name: 'deletedAt', type: 'date' }));
    app.save(collection);
  }
}, (app) => {
  // No rollback: dropping deletedAt would resurrect soft-deleted records.
});
