/// <reference path="../pb_data/types.d.ts" />
// The transaction form labels Note as optional and the services default it to ''.
// PocketBase rejects blank text when a text field is required, so make note optional.
migrate((app) => {
  const collection = app.findCollectionByNameOrId('transactions');
  const note = collection.fields.getByName('note');
  note.required = false;
  app.save(collection);
}, (app) => {
  // No rollback: re-requiring note would reject existing transactions saved without one.
});
