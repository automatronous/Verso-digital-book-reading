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
// Byte-level gate so a change outside the patched string still requires review.
import { createHash } from "node:crypto";
for (const [file, hash] of Object.entries({
  paginator: "25beb8f4350f7873d34c317f46b0ff8435bd370eeb448bb3a4b8b54ca3068cc6",
  "fixed-layout":
    "34c16d836457b0bf93a4451a80920cd1a870eb85aa218d650cc5df0544b7ecb5",
})) {
  assert.equal(
    createHash("sha256")
      .update(readFileSync("node_modules/foliate-js/" + file + ".js"))
      .digest("hex"),
    hash,
    "Review upstream iframe code before accepting new renderer sources",
  );
}
