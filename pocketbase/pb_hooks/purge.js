// Soft-deleted records stay restorable for one minute, then get hard-deleted.
module.exports = function purgeExpiredSoftDeleted() {
  const cutOff = Date.now() - 60 * 1000;
  const isExpired = (record) => {
    const raw = record.getString('deletedAt');
    if (!raw) return false;
    const time = Date.parse(raw.replace(' ', 'T'));
    return !Number.isNaN(time) && time <= cutOff;
  };

  for (const name of ['categories', 'budgets', 'bill_reminders', 'savings_goals']) {
    for (const record of $app.findRecordsByFilter(name, "deletedAt != ''", '', 0, 0)) {
      if (isExpired(record)) $app.delete(record);
    }
  }

  const expired = $app.findRecordsByFilter('transactions', "deletedAt != ''", '', 0, 0)
    .filter(isExpired);
  for (const record of expired) {
    if (!record.getString('parentTransactionId')) $app.delete(record);
  }
  // Recurring instances stay as tombstones while their template exists so generation
  // does not recreate a deleted occurrence; they go once the template is gone.
  for (const record of expired) {
    const parentId = record.getString('parentTransactionId');
    if (!parentId) continue;
    try {
      $app.findRecordById('transactions', parentId);
    } catch (error) {
      $app.delete(record);
    }
  }
};
