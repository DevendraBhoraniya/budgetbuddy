/// <reference path="../pb_data/types.d.ts" />
// Item 1: enforce owner/admin rules on every collection. Admin status is the
// server-stored users.role field (and role/isActive are guarded by pb_hooks).
migrate((app) => {
  const setRules = (name, rules) => {
    const collection = app.findCollectionByNameOrId(name);
    collection.listRule = rules.list;
    collection.viewRule = rules.view;
    collection.createRule = rules.create;
    collection.updateRule = rules.update;
    collection.deleteRule = rules.del;
    app.save(collection);
  };

  const ownerOrAdmin = "userId = @request.auth.id || @request.auth.role = 'admin'";
  setRules('users', {
    list: "id = @request.auth.id || @request.auth.role = 'admin'",
    view: "id = @request.auth.id || @request.auth.role = 'admin'",
    create: '',
    update: "id = @request.auth.id || @request.auth.role = 'admin'",
    del: "@request.auth.role = 'admin'",
  });

  for (const name of ['categories', 'transactions', 'budgets', 'savings_goals', 'bill_reminders']) {
    setRules(name, {
      list: ownerOrAdmin,
      view: ownerOrAdmin,
      create: 'userId = @request.auth.id',
      update: ownerOrAdmin,
      del: ownerOrAdmin,
    });
  }
}, (app) => {
  // Intentionally left without rollback: init migration defines the schema and prior rules.
});
