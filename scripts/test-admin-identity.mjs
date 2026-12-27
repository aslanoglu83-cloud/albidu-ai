import assert from "node:assert/strict";
import { isConfiguredAdmin, getConfiguredAdminEmail } from "../worker/src/admin-identity.mjs";

assert.equal(getConfiguredAdminEmail({ ADMIN_EMAIL: "admin@example.com" }), "admin@example.com");
assert.equal(isConfiguredAdmin("admin@example.com", { ADMIN_EMAIL: "admin@example.com" }), true);
assert.equal(isConfiguredAdmin(" ADMIN@EXAMPLE.COM ", { ADMIN_EMAIL: "admin@example.com" }), true);

// The live Cloudflare Worker currently has this legacy Turkish variable name.
assert.equal(
  getConfiguredAdminEmail({ "YÖNETİCİ_E-POSTA": "admin@example.com" }),
  "admin@example.com"
);
assert.equal(
  isConfiguredAdmin("admin@example.com", { "YÖNETİCİ_E-POSTA": "admin@example.com" }),
  true
);
assert.equal(isConfiguredAdmin("other@example.com", { "YÖNETİCİ_E-POSTA": "admin@example.com" }), false);
assert.equal(isConfiguredAdmin("admin@example.com", {}), false);
console.log("ADMIN_IDENTITY_TESTS_PASSED");
