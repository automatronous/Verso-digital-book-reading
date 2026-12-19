import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const assets = readdirSync("dist/assets");
for (const engine of ["fixed-layout", "paginator"]) {
  const files = assets.filter(
    (s) => s.startsWith(engine + "-") && s.endsWith(".js"),
  );
  assert.equal(files.length, 1, "Check renderer splitting for " + engine);
  const code = readFileSync("dist/assets/" + files[0], "utf8");
  assert.doesNotMatch(code, /allow-scripts/);
  assert.equal(
    (code.match(/\.setAttribute\(.sandbox.,.allow-same-origin.\)/g) || [])
      .length,
    1,
    "Unverified final sandbox in " + engine,
  );
}
const policy = readFileSync("dist/_headers", "utf8");
for (const restriction of [
  "default-src 'none'",
  "frame-src blob:",
  "X-Frame-Options: DENY",
  "connect-src 'self' blob:",
  "object-src 'none'",
])
  assert(policy.includes(restriction), restriction);
assert.doesNotMatch(policy, /script-src[^;]*'(unsafe-inline|unsafe-eval)'/);
console.log("Verified production renderer sandboxes and headers");
