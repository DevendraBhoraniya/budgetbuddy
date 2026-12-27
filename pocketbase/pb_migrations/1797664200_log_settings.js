/// <reference path="../pb_data/types.d.ts" />
// Data minimisation: keep request logs for 7 days and stop recording the
// requester's IP address and auth id (the app never uses them).
migrate((app) => {
  const settings = app.settings();
  settings.logs.maxDays = 7;
  settings.logs.logIP = false;
  settings.logs.logAuthId = false;
  app.save(settings);
}, (app) => {
  // No rollback: restoring earlier settings would re-enable IP logging.
});
