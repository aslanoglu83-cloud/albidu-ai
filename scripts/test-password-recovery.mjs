import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.match(html, /id="forgotPasswordBtn"[^>]*>Şifremi unuttum</, "Login must expose forgot-password action");
assert.match(html, /id="passwordRecoveryPanel"/, "Recovery panel must exist");
assert.match(html, /value="email"[^>]*> E-posta/, "Email recovery option must exist");
assert.match(html, /value="phone"[^>]*> Telefon \(SMS\)/, "Phone SMS recovery option must exist");
assert.match(html, /auth\.resetPasswordForEmail\(email,\s*\{[\s\S]*?redirectTo:/, "Email recovery must use Supabase password reset");
assert.match(html, /auth\.signInWithOtp\(\{\s*phone,\s*options:\s*\{\s*shouldCreateUser:\s*false/, "Phone recovery must not create accounts");
assert.match(html, /auth\.verifyOtp\(\{phone:recoveryPhonePending,token,type:"sms"\}/, "Phone recovery must verify SMS OTP");
assert.match(html, /auth\.updateUser\(\{password\}\)/, "New password must be saved through Supabase Auth");
assert.match(html, /event === "PASSWORD_RECOVERY"/, "Email recovery callback must open the new-password view");
assert.match(html, /normalizeRecoveryPhone/, "Phone numbers must be normalized before OTP request");
assert.match(html, /validateNewPassword\(password\)/, "New passwords must use the existing password security policy");
assert.match(html, /id="authCaptcha"/, "Recovery must retain the shared CAPTCHA widget");
assert.match(html, /recoveryBackBtn/, "Recovery view must provide a return path");

assert.match(html, /Unable to get SMS provider/, "SMS provider failures must be recognized");
assert.match(html, /SMS sağlayıcısı Supabase projesinde yapılandırılmamış/, "Missing SMS provider must show actionable Turkish guidance");
assert.match(html, /e-posta ile şifre kurtarmayı kullanabilirsiniz/, "Email recovery must be offered as fallback when SMS is unavailable");
assert.match(html, /phoneRecovery\?getPhoneVerificationErrorMessage\(e\)/, "Password recovery SMS provider failures must use actionable Turkish guidance instead of raw provider text");

console.log("Password recovery regression tests passed.");
console.log("Covered: recovery UI, email reset link, phone OTP, account-creation prevention, password policy, callback and CAPTCHA.");
