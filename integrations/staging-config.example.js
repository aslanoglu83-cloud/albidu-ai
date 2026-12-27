// Copy this file to staging-config.js for a local-only staging frontend.
// Never put service-role keys, OAuth client secrets or encryption keys here.
// staging-config.js is git-ignored and must contain only the staging anon key.
window.ALBIDU_CONFIG = Object.freeze({
  SUPABASE_URL: "https://YOUR-STAGING-PROJECT.supabase.co",
  SUPABASE_KEY: "YOUR-STAGING-PUBLISHABLE-OR-ANON-KEY",
  API_URL: "https://YOUR-STAGING-WORKER.workers.dev"
});
