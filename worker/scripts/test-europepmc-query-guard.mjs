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

const biomedicalPredicate = source.split("\n").find(line => line.includes("cancer|tumou?r")) || "";
const slash = String.fromCharCode(92);
assert.ok(
  biomedicalPredicate.includes("/" + slash + "b(cancer|tumou?r|"),
  "Biomedical keyword matching must use real RegExp word boundaries."
);
assert.ok(
  !biomedicalPredicate.includes("/" + slash + slash + "b(cancer|tumou?r)"),
  "Biomedical keyword matching must not search for a literal backslash-b sequence."
);

const europePmcStart = source.indexOf("// EUROPE PMC");
const europePmcEnd = source.indexOf("\n        })());", europePmcStart);
assert.ok(europePmcStart >= 0 && europePmcEnd > europePmcStart, "Europe PMC task block must be locatable.");
const europePmcBlock = source.slice(europePmcStart, europePmcEnd);
assert.ok(europePmcBlock.includes("if (!isBiomedicalQuery(searchQuery)) return [];"));
assert.ok(
  !europePmcBlock.includes("if (!/"),
  "Europe PMC must not keep a second inline biomedical keyword filter."
);

console.log("Europe PMC shared query guard: 4 assertions passed.");
