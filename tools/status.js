// Writes site/status.json, the small file the Sokeri Labs hub reads for the
// version chip on this tool's card.
//
// The manifests are the source of truth for the version: libre/ is the primary
// edition and dexcom/ carries the same number, so a release cannot publish two
// different versions. Generating the file here means a version bump cannot
// leave the published chip behind.
//
// Usage: node tools/status.js
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));

const libre = readJson("libre/manifest.json");
const dexcom = readJson("dexcom/manifest.json");

if (libre.version !== dexcom.version) {
  console.error(
    `Manifest versions differ: libre ${libre.version}, dexcom ${dexcom.version}.`
  );
  process.exit(1);
}

const status = {
  name: "SokeriExtension",
  title: "Sokeri",
  url: "https://erdalbirinci.github.io/SokeriExtension/",
  version: libre.version,
};

fs.writeFileSync(
  path.join(root, "site/status.json"),
  JSON.stringify(status, null, 2) + "\n"
);

console.log(`Wrote site/status.json (${status.version}).`);
