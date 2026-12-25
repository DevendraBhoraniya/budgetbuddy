/// <reference path="../pb_data/types.d.ts" />
// Rate limiting for PocketBase free tier.
// Enforces rate limits on auth endpoints and global requests to prevent abuse.
migrate((app) => {
  const settings = $app.settings();
  settings.rateLimit.enabled = true;
  settings.rateLimit.authAttempt = 10;      // max auth attempts per minute per IP
  settings.rateLimit.authInterval = 60;     // seconds
  settings.rateLimit.globalRequest = 100;   // max global requests per minute per IP
  settings.rateLimit.globalInterval = 60;   // seconds
  $app.save(settings);
}, (app) => {
  const settings = $app.settings();
  settings.rateLimit.enabled = false;
  $app.save(settings);
});
