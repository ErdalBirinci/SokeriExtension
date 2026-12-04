/**
 * Landing page validation.
 *
 * Checks:
 *  1. Do all local resources (href/src) in index.html exist?
 *  2. main.js / styles.css syntax (node --check is run separately).
 *  3. No external requests: only the SVG namespace and the permission text may
 *     look like URLs.
 *  4. The downloadable ZIP exists and is > 0 bytes.
 *  5. Do internal links (#id) target an existing element?
 *  6. Do the version spans and the README badge match the manifests?
 */
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, "index.html"), "utf8");
const js = readFileSync(join(root, "main.js"), "utf8");
const css = readFileSync(join(root, "styles.css"), "utf8");

let failures = 0;
const ok = (msg) => console.log("  OK   " + msg);
const fail = (msg) => {
  failures++;
  console.log("  FAIL " + msg);
};

console.log("[1] local resources");
const refs = new Set();
for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) refs.add(m[1]);
for (const m of js.matchAll(/from\s+"(assets\/[^"]+)"/g)) refs.add(m[1]);
const localRefs = [...refs].filter(
  (r) => !r.startsWith("#") && !r.startsWith("http")
);
for (const r of localRefs) {
  const p = join(root, r.split("#")[0].split("?")[0]);
  if (existsSync(p)) ok(`exists: ${r}`);
  else fail(`missing: ${r}`);
}

console.log("[2] downloadable packages");
for (const name of ["sokeri-chrome-extension.zip", "sokeri-dexcom-extension.zip"]) {
  const zip = join(root, name);
  if (existsSync(zip) && statSync(zip).size > 0) {
    ok(`ZIP present: ${name} (${statSync(zip).size} bytes)`);
  } else {
    fail(`ZIP missing or empty: ${name}`);
  }
}

console.log("[3] external resources");
const externals = new Set();
for (const src of [html, js, css]) {
  for (const m of src.matchAll(/https?:\/\/[^\s"')<>]+/g)) {
    externals.add(m[0].replace(/[.,]$/, ""));
  }
}
const allowed = [
  /^https?:\/\/www\.w3\.org\//, // SVG namespace, not a request
  /^https:\/\/\*\.libreview\.io\//, // permission description text, not a request
  /^https:\/\/share(ous1|2)?\.dexcom\.com\//, // Dexcom edition permission text
  /^https:\/\/share\.dexcom\.jp\//, // Dexcom edition permission text
  /^https:\/\/github\.com\/ErdalBirinci\/Sokeri(?:Extension)?\/?$/, // public repo links
  /^https:\/\/wise\.com\/pay\/me\/erdalb143\/?$/, // donation link
  /^https:\/\/erdalbirinci\.github\.io\/SokeriExtension\/[^\s]*$/, // this page's own og:url and og:image
  /^https:\/\/erdalbirinci\.github\.io\/SokeriLabs(?:\/|\/disclaimer\.html)$/, // the hub and the shared disclaimer
];
for (const url of externals) {
  if (allowed.some((re) => re.test(url))) ok(`allowed: ${url}`);
  else fail(`unexpected external URL: ${url}`);
}

console.log("[4] anchor targets");
const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
for (const m of html.matchAll(/href="#([^"]+)"/g)) {
  if (ids.has(m[1])) ok(`anchor: #${m[1]}`);
  else fail(`anchor without target: #${m[1]}`);
}

console.log("[5] DOM id references in JS");
for (const m of js.matchAll(/getElementById\("([^"]+)"\)/g)) {
  if (ids.has(m[1])) ok(`id: ${m[1]}`);
  else fail(`not found in index.html: ${m[1]}`);
}

console.log("[6] basic a11y markers");
if (/<html lang="en">/.test(html)) ok("lang=en");
else fail("html lang is not en");
if (html.includes('class="skip"')) ok("skip link");
else fail("no skip link");
const imgs = [...html.matchAll(/<img[^>]*>/g)].map((m) => m[0]);
const missingAlt = imgs.filter((t) => !/\balt="/.test(t));
if (missingAlt.length === 0) ok(`all ${imgs.length} images have alt`);
else fail(`${missingAlt.length} images have no alt`);
if (css.includes(":focus-visible")) ok("focus-visible styles");
else fail("no focus-visible styles");
if (css.includes("prefers-reduced-motion")) ok("reduced-motion support");
else fail("no reduced-motion support");

console.log("[7] no Turkish copy left in the page");
const TURKISH = /[\u011F\u00FC\u015F\u00F6\u00E7\u0131\u0130\u011E\u015E\u00D6\u00C7]/;
for (const [file, text] of [
  ["index.html", html],
  ["main.js", js],
  ["styles.css", css],
]) {
  const hit = text.split("\n").findIndex((line) => TURKISH.test(line));
  if (hit === -1) ok(`${file}: no Turkish characters`);
  else fail(`${file}: Turkish characters on line ${hit + 1}`);
}

console.log("[8] status.json for the hub");
try {
  const status = JSON.parse(readFileSync(join(root, "status.json"), "utf8"));
  // The manifests live at the repository root, one directory above the site.
  const versions = ["libre/manifest.json", "dexcom/manifest.json"].map(
    (p) => JSON.parse(readFileSync(join(root, "..", p), "utf8")).version
  );
  if (!versions.every((v) => v === status.version)) {
    fail(
      `status.json version ${status.version} does not match the manifests (${versions.join(", ")})`
    );
  } else {
    ok(`status.json matches the manifests (${status.version})`);
  }
} catch (error) {
  fail(`status.json: ${error.message}`);
}

console.log("[9] the landing page shows the manifest version");
try {
  const manifest = JSON.parse(readFileSync(join(root, "..", "libre/manifest.json"), "utf8")).version;
  // The downloads and the "current" heading sit between <!--version--> markers.
  // pages-sync stamps the published copy from the same manifests, so this check
  // is what keeps the committed page honest after a bump.
  const spans = [...html.matchAll(/<!--version-->([^<]*)<!--\/version-->/g)].map((m) => m[1]);
  if (!spans.length) {
    fail("index.html has no <!--version--> spans, so a bump cannot reach the download buttons");
  } else if (spans.some((v) => v !== manifest)) {
    const shown = [...new Set(spans)].join(", ");
    fail(
      `index.html shows ${shown} while the manifests say ${manifest}: run node tools/stamp-version.js site`
    );
  } else {
    ok(`${spans.length} version spans match the manifests (${manifest})`);
  }
} catch (error) {
  fail(`version spans: ${error.message}`);
}

console.log("[10] the README badge shows the manifest version");
try {
  const manifest = JSON.parse(readFileSync(join(root, "..", "libre/manifest.json"), "utf8")).version;
  const badge = /!\[version\]\(https:\/\/img\.shields\.io\/badge\/version-([0-9]+\.[0-9]+\.[0-9]+)-green\)/.exec(
    readFileSync(join(root, "..", "README.md"), "utf8")
  );
  if (!badge) {
    fail("README.md has no version badge");
  } else if (badge[1] !== manifest) {
    fail(`README.md shows ${badge[1]} while the manifests say ${manifest}`);
  } else {
    ok(`README badge matches the manifests (${badge[1]})`);
  }
} catch (error) {
  fail(`README badge: ${error.message}`);
}

console.log("");
if (failures === 0) console.log("ALL CHECKS PASSED");
else {
  console.log(`${failures} CHECK(S) FAILED`);
  process.exitCode = 1;
}
