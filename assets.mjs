import { cpSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const dir = "public/local/";
mkdirSync(dir, { recursive: true });
for (const name of ["standard_fonts", "cmaps"])
  cpSync("node_modules/pdfjs-dist/" + name, dir + name, { recursive: true });
const words = new Map();
for (const part of ["noun", "verb", "adj", "adv"]) {
  for (const line of readFileSync(
    "node_modules/wordnet-db/dict/data." + part,
    "utf8",
  ).split("\n")) {
    if (!/^\d/.test(line)) continue;
    const [data, def] = line.split("|"),
      pieces = data.split(" ");
    for (let i = 0; i < parseInt(pieces[3], 16); i++) {
      const w = pieces[4 + i * 2]
        .toLowerCase()
        .split("(")[0]
        .replaceAll("_", " ");
      const key = w.slice(0, 2).replace(/[^a-z]/g, "_");
      if (!words.has(key)) words.set(key, Object.create(null));
      const bucket = words.get(key);
      (bucket[w] ??= []).push(part + " · " + def.trim());
    }
  }
}
const chunks = [...words].map(([key, value]) => [
  key,
  gzipSync(JSON.stringify(value)),
]);
const index = Buffer.from(
  JSON.stringify(chunks.map(([key, bytes]) => [key, bytes.length])),
);
const length = Buffer.alloc(4);
length.writeUInt32BE(index.length);
writeFileSync(
  dir + "english.bin",
  Buffer.concat([length, index, ...chunks.map(([, bytes]) => bytes)]),
);
cpSync("node_modules/wordnet-db/LICENSE", dir + "wordnet.txt");
cpSync(
  "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  dir + "eng.traineddata.gz",
);
cpSync("node_modules/tesseract.js/dist/worker.min.js", dir + "ocr.js");
cpSync(
  "node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js",
  dir + "ocr-core.js",
);
// Preserve the notices shipped with runtime packages and copied data.
import { readdirSync, existsSync } from "node:fs";
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
let notices = "";
for (const [path, pkg] of Object.entries(lock.packages)) {
  if (
    !path ||
    !existsSync(path) ||
    (pkg.dev &&
      !["wordnet-db", "tailwindcss", "workbox-window"].includes(
        path.slice(13),
      ) &&
      !path.includes("workbox-"))
  )
    continue;
  const files = readdirSync(path).filter((name) =>
    /^(licen[sc]e|notice|copyright)(\.|$)/i.test(name),
  );
  notices +=
    "\n\n" +
    path.split("node_modules/").at(-1) +
    " " +
    pkg.version +
    " · " +
    pkg.license +
    "\n";
  for (const file of files)
    notices += readFileSync(path + "/" + file, "utf8") + "\n";
}
writeFileSync(dir + "notices.txt", notices);
cpSync("node_modules/pdfjs-dist/iccs", dir + "iccs", { recursive: true });
cpSync("node_modules/pdfjs-dist/wasm", dir + "wasm", {
  recursive: true,
  filter: (path) => !path.toLowerCase().includes("quickjs"),
});
