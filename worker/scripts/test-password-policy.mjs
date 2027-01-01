import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");

assert.match(html, /async function checkPasswordAgainstBreaches\(password\)/);
assert.match(html, /crypto\.subtle\.digest\("SHA-1", bytes\)/);
assert.match(html, /const prefix = hash\.slice\(0, 5\)/);
assert.match(html, /const suffix = hash\.slice\(5\)/);
assert.match(html, /api\.pwnedpasswords\.com\/range\//);
assert.match(html, /"Add-Padding": "true"/);
assert.match(html, /credentials: "omit"/);
assert.match(html, /referrerPolicy: "no-referrer"/);
assert.match(html, /if \(!response\.ok\) throw new Error/);
assert.match(html, /async function validateNewPassword\(password\)/);
assert.match(html, /password\.length < 12/);
assert.match(html, /await validateNewPassword\(password\)/);
assert.match(html, /if \(await checkPasswordAgainstBreaches\(password\)\)/);
console.log("Signup password strength and HIBP k-anonymity guard checks passed");
