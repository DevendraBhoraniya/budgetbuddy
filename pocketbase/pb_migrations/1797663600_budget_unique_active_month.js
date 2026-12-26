/// <reference path="../pb_data/types.d.ts" />
// A soft-deleted budget keeps its row for a minute so Undo works; it must not block
// creating a new budget for the same month during that window.
migrate((app) => {
  const collection = app.findCollectionByNameOrId('budgets');
  collection.indexes = (collection.indexes || []).filter(
    (index) => !index.includes('idx_budgets_user_month')
  ).concat(
    "CREATE UNIQUE INDEX `idx_budgets_user_month` ON `budgets` (`userId`, `month`) WHERE `deletedAt` = ''"
  );
  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('budgets');
  collection.indexes = (collection.indexes || []).filter(
    (index) => !index.includes('idx_budgets_user_month')
  ).concat(
    "CREATE UNIQUE INDEX `idx_budgets_user_month` ON `budgets` (`userId`, `month`)"
  );
  app.save(collection);
});
