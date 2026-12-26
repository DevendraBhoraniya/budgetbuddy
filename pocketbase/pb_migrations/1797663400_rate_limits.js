/// <reference path="../pb_data/types.d.ts" />
// Rate limiting for PocketBase free tier.
// Enforces rate limits on auth endpoints and global requests to prevent abuse.
migrate((app) => {
  const settings = app.settings();
  const defaults = settings.rateLimits.rules || [];
  settings.rateLimits.enabled = true;
  settings.rateLimits.rules = [
    ...defaults.filter((rule) => rule.label !== '*:auth' && rule.label !== '/api/'),
    { label: '*:auth', audience: '', duration: 60, maxRequests: 10 },
    { label: '/api/', audience: '', duration: 60, maxRequests: 100 },
  ];
  app.save(settings);
}, (app) => {
  const settings = app.settings();
  settings.rateLimits.enabled = false;
  app.save(settings);
});
