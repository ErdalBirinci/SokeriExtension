// Stamps the version spans in the landing page from the extension manifests, so
// a version bump reaches the download buttons and the "current" heading without
// a hand edit. The spans are marked in site/index.html as
// <!--version-->1.2.3<!--/version-->; everything else in the page is left alone.
//
// The published copy is stamped by pages-sync.yml; Checks still compares the
// committed page against the manifests, so a bump that forgets to re-stamp fails
// loudly instead of shipping one number and linking another.
//
// Usage: node tools/stamp-version.js [dir]   (defaults to site)
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dir = path.resolve(root, process.argv[2] ?? "site");
const readManifest = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));

const libre = readManifest("libre/manifest.json").version;
const dexcom = readManifest("dexcom/manifest.json").version;
if (libre !== dexcom) {
  console.error(`Manifest versions differ: libre ${libre}, dexcom ${dexcom}.`);
  process.exit(1);
}

const SPAN = /<!--version-->[^<]*<!--\/version-->/g;
const stamped = (version) => `<!--version-->${version}<!--/version-->`;
let files = 0;
let spans = 0;

for (const name of fs.readdirSync(dir).sort()) {
  if (!name.endsWith(".html")) continue;
  const file = path.join(dir, name);
  const before = fs.readFileSync(file, "utf8");
  const found = before.match(SPAN)?.length ?? 0;
  if (!found) continue;
  fs.writeFileSync(file, before.replace(SPAN, stamped(libre)));
  files += 1;
  spans += found;
}

if (!spans) {
  console.error(
    `No <!--version--> spans under ${path.relative(root, dir) || "."}: the page would keep showing an old version.`
  );
  process.exit(1);
}

console.log(`Stamped ${spans} version span(s) in ${files} file(s) with ${libre}.`);
