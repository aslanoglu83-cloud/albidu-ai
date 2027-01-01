import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
assert.match(html,/id="accountPhoneInput"/,"Account settings must let a signed-in user enter a phone");
assert.match(html,/id="accountPhoneOtp"/,"Phone verification must request an OTP");
assert.match(html,/auth\.updateUser\(\{phone\}\)/,"Phone must be added through authenticated Supabase updateUser");
assert.match(html,/auth\.verifyOtp\(\{phone,token,type:"phone_change"\}\)/,"Phone change OTP must use the phone_change verification type");
assert.match(html,/data\?\.user\?\.phone_change/,"UI must require a pending phone-change challenge before OTP verification");
assert.match(html,/!data\?\.user\?\.phone_confirmed_at\|\|data\.user\.phone!==phone/,"UI must confirm Supabase marks the exact number as verified");
assert.match(html,/renderAccountPhone\(currentUser\)/,"Settings must render the account phone verification state");
assert.match(html,/SMS doğrulaması etkinleştirilmeden telefon şifre kurtarma yöntemi olarak kabul edilmeyecek/,"Missing SMS confirmation must fail closed");
assert.match(html,/id="accountPhoneSendBtn"/,"Send-code action must exist");
assert.match(html,/id="accountPhoneVerifyBtn"/,"Verify-code action must exist");
console.log("Account phone verification regression tests passed.");
console.log("Covered: authenticated phone update, phone_change OTP, exact-number confirmation, fail-closed behavior and settings UI.");
