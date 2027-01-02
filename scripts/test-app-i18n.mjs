import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../assets/app-i18n.js", import.meta.url), "utf8");
for (const [name, pattern] of [
  ["Turkish locale", /\btr:\s*\{/],
  ["English locale", /\ben:\s*\{/],
  ["persistent language preference", /localStorage\.setItem\(KEY/],
  ["browser language suggestion", /navigator\.language/],
  ["document language metadata", /document\.documentElement\.lang\s*=\s*lang/],
  ["password recovery localization", /recoveryTitle:/],
  ["navigation localization", /newChat:/]
]) {
  assert.match(source, pattern, name + " must be present");
}
assert.doesNotMatch(source, /https?:\/\//, "Localization must not call an external translation service");
console.log("Core Turkish/English localization contract checks passed.");
