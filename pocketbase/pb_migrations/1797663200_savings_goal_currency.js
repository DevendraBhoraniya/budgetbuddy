/// <reference path="../pb_data/types.d.ts" />
// Savings goals remember the currency their amounts were entered in, so changing
// the preferred currency later does not reinterpret existing goals.
migrate((app) => {
  const collection = app.findCollectionByNameOrId('savings_goals');
  if (!collection.fields.getByName('currency')) {
    collection.fields.add(new Field({
      name: 'currency',
      type: 'select',
      values: ['USD', 'INR', 'EUR', 'GBP'],
      maxSelect: 1,
      required: true,
    }));
    app.save(collection);
  }

  for (const goal of app.findAllRecords('savings_goals')) {
    if (goal.getString('currency')) continue;
    let currency = 'USD';
    try {
      currency = app.findRecordById('users', goal.getString('userId')).getString('currency') || 'USD';
    } catch (err) {}
    goal.set('currency', currency);
    app.save(goal);
  }
}, (app) => {
  const collection = app.findCollectionByNameOrId('savings_goals');
  const field = collection.fields.getByName('currency');
  if (field) {
    collection.fields.removeById(field.id);
    app.save(collection);
  }
});
