import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isAdminOwner } from "../assets/admin-entitlements.mjs";

assert.equal(isAdminOwner({email:"aslanoglu83@gmail.com"}),true);
assert.equal(isAdminOwner({email:"ASLANOGLU83@GMAIL.COM"}),true);
assert.equal(isAdminOwner({app_metadata:{role:"admin"},email:"someone@example.com"}),true);
assert.equal(isAdminOwner({email:"member@example.com"}),false);
assert.equal(isAdminOwner(null),false);

const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
assert.match(html,/await import\("\.\/assets\/admin-entitlements\.mjs"\)/);
assert.match(html,/!isAdminOwner\(currentUser\) && file\.size > 12 \* 1024 \* 1024/);
assert.match(html,/bitmap\.width \* bitmap\.height > 50000000/);
assert.match(html,/dataUrl\.length > 1400000/);

console.log("ADMIN_UPLOAD_ENTITLEMENTS_PASSED: owner bypasses the per-photo raw byte cap; non-admin and decoded-pixel/request safety guards remain.");
