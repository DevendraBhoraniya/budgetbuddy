/// <reference path="../pb_data/types.d.ts" />
// Missing categories from imported backups are cleared, so categoryId must accept ''.
migrate((app) => {
  const collection = app.findCollectionByNameOrId('transactions');
  const field = collection.fields.getByName('categoryId');
  if (field && field.required) {
    field.required = false;
    app.save(collection);
  }
}, (app) => {
  // No rollback: setting required again would break already-imported uncategorized rows.
});
