/// <reference path="../pb_data/types.d.ts" />
// Local browser tests run from loopback and would otherwise trip the auth rate limit.
migrate((app) => {
  const settings = app.settings();
  const excluded = settings.rateLimits.excludedIPs || [];
  for (const ip of ['127.0.0.1', '::1']) {
    if (!excluded.includes(ip)) excluded.push(ip);
  }
  settings.rateLimits.excludedIPs = excluded;
  app.save(settings);
}, (app) => {
  const settings = app.settings();
  settings.rateLimits.excludedIPs = (settings.rateLimits.excludedIPs || [])
    .filter((ip) => ip !== '127.0.0.1' && ip !== '::1');
  app.save(settings);
});
