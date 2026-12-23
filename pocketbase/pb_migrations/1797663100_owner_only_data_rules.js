/// <reference path="../pb_data/types.d.ts" />
// Financial data stays private to its owner: the admin role manages user accounts
// but cannot list, view, update or delete another user's records.
migrate((app) => {
  const setRules = (name) => {
    const collection = app.findCollectionByNameOrId(name);
    collection.listRule = 'userId = @request.auth.id';
    collection.viewRule = 'userId = @request.auth.id';
    collection.updateRule = 'userId = @request.auth.id';
    collection.deleteRule = 'userId = @request.auth.id';
    app.save(collection);
  };

  for (const name of ['categories', 'transactions', 'budgets', 'savings_goals', 'bill_reminders']) {
    setRules(name);
  }
}, (app) => {
  const ownerOrAdmin = "userId = @request.auth.id || @request.auth.role = 'admin'";
  for (const name of ['categories', 'transactions', 'budgets', 'savings_goals', 'bill_reminders']) {
    const collection = app.findCollectionByNameOrId(name);
    collection.listRule = ownerOrAdmin;
    collection.viewRule = ownerOrAdmin;
    collection.updateRule = ownerOrAdmin;
    collection.deleteRule = ownerOrAdmin;
    app.save(collection);
  }
});
