import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

assert.match(html, /id="authCaptcha"/, "CAPTCHA container must exist");
assert.match(html, /challenges\.cloudflare\.com\/turnstile\/v0\/api\.js\?render=explicit/, "Turnstile explicit script must load");
assert.match(html, /sitekey:\s*"0x4AAAAAAHNGzgRpf7AY8F5r"/, "Public Sitekey must be configured");
assert.match(html, /callback:\s*token\s*=>\s*\{[\s\S]*?authCaptchaToken\s*=\s*String\(token\s*\|\|\s*""\)/, "Successful challenge must store the token");
assert.match(html, /"expired-callback":\s*\(\)\s*=>\s*\{[\s\S]*?authCaptchaToken\s*=\s*""/, "Expired challenge must clear the token");
assert.match(html, /"error-callback":\s*\(\)\s*=>\s*\{[\s\S]*?authCaptchaToken\s*=\s*""/, "Failed challenge must clear the token");
assert.match(html, /function requireAuthCaptchaToken\(\)[\s\S]*?if \(!authCaptchaToken\)[\s\S]*?throw new Error/, "Auth must fail closed without a token");
assert.match(html, /auth\.signUp\(\{[\s\S]*?captchaToken/, "Signup must send the CAPTCHA token");
assert.match(html, /auth\.signInWithPassword\(\{[\s\S]*?captchaToken/, "Password login must send the CAPTCHA token");
assert.match(html, /finally \{\s*resetAuthCaptcha\(\)/, "Challenge must reset after each auth attempt");
assert.doesNotMatch(html, /0x4AAAAAA[A-Za-z0-9_-]{20,}/, "A Turnstile secret must never be embedded in the frontend");

console.log("Turnstile authentication regression tests passed.");
console.log("Covered: widget setup, token lifecycle, fail-closed login/signup, token forwarding, reset, and no embedded secret.");
