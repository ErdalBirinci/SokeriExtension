/* Render the landing's social card to og.png.

   Playwright is deliberately not a dependency of this repository: no check here
   needs a browser. Regenerate the card from a checkout that has it, e.g. the
   SokeriReport repository:

     node <this file>            (from that checkout, with paths adjusted)
     or, without node: npx playwright screenshot --viewport-size=1200,630 \
       tools/og-card.html ../og.png

   The card is real HTML that Chromium screenshots at 1200×630, because text
   rendered by an image model is unreliable. */
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const card = pathToFileURL(resolve(import.meta.dirname, 'og-card.html')).href;
const out = resolve(import.meta.dirname, '..', 'og.png');

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(card);
  await page.screenshot({ path: out });
} finally {
  await browser.close();
}

console.log(`wrote ${out}`);
