import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync("worker/src/index.js", "utf8");

assert.equal(
  source.split("const isBiomedicalQuery =").length - 1,
  1,
  "The biomedical query predicate must have exactly one definition."
);

assert.ok(
  source.includes("if (!isBiomedicalQuery(searchQuery)) return [];"),
  "Europe PMC must use the shared biomedical query predicate."
);

const europePmcBlock = source.slice(source.indexOf("// EUROPE PMC"));
assert.ok(europePmcBlock.includes("if (!isBiomedicalQuery(searchQuery)) return [];"));
assert.ok(
  !europePmcBlock.includes("if (!/"),
  "Europe PMC must not keep a second inline biomedical keyword filter."
);

console.log("Europe PMC shared query guard: 4 assertions passed.");
