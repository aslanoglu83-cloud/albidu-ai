import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hasPrimeEntitlement} from "../src/prime-entitlements.mjs";

const now = Date.UTC(2027, 0, 1);
const active = {app_metadata:{plan:"prime",subscription_status:"active",current_period_end:"2027-02-01T00:00:00.000Z"}};
assert.equal(hasPrimeEntitlement(active,now),true);
assert.equal(hasPrimeEntitlement({app_metadata:{...active.app_metadata,current_period_end:"2026-12-31T23:59:59.000Z"}},now),false);
assert.equal(hasPrimeEntitlement({app_metadata:{...active.app_metadata,subscription_status:"past_due"}},now),false);
assert.equal(hasPrimeEntitlement({app_metadata:{...active.app_metadata,plan:"free"}},now),false);
assert.equal(hasPrimeEntitlement({user_metadata:active.app_metadata},now),false);
assert.equal(hasPrimeEntitlement({app_metadata:{plan:"prime",subscription_status:"active"}},now),false);
assert.equal(hasPrimeEntitlement(null,now),false);

const worker=readFileSync(new URL("../src/index.js",import.meta.url),"utf8");
assert.match(worker,/hasPrimeEntitlement\(authenticatedUser\)/);
assert.doesNotMatch(worker,/PRIME_REQUIRED/);
assert.doesNotMatch(worker,/if \(isCodeTask && !hasPrime\)/);
const html=readFileSync(new URL("../../index.html",import.meta.url),"utf8");
assert.match(html,/AlBiDu Code · Web Studio/);
assert.match(html,/window\.albiduPendingCodeTask/);
console.log("Prime image entitlement and Free Code access: assertions passed.");
