// End-to-end smoke test: launches the built game, drags elements together,
// checks discoveries persist across a reload, and captures screenshots.
// Usage: npm run build && npx vite preview --port 4173 & node e2e/smoke.cjs [outDir]
const { chromium } = require('playwright');
const path = require('node:path');

const URL = process.env.URL || 'http://localhost:4173/?debug';
const out = process.argv[2] || path.join(__dirname, 'screenshots');

async function items(page) {
  return page.evaluate(() => window.__alchemania.workspace.list());
}

async function canvasBox(page) {
  return page.locator('[aria-roledescription="crafting canvas"]').boundingBox();
}

async function dragItem(page, from, to) {
  const box = await canvasBox(page);
  await page.mouse.move(box.x + from.x, box.y + from.y);
  await page.mouse.down();
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(box.x + from.x + ((to.x - from.x) * i) / steps, box.y + from.y + ((to.y - from.y) * i) / steps);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await page.waitForTimeout(400);
}

async function combineByDrag(page, a, b) {
  const list = await items(page);
  const ia = list.find((i) => i.elementId === a);
  let ib = list.find((i) => i.elementId === b && i.uid !== ia?.uid);
  if (!ia || !ib) throw new Error(`missing ${a} or ${b} on workspace`);
  await dragItem(page, ia, ib);
}

(async () => {
  const fs = require('node:fs');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(URL);
  await page.waitForFunction(() => window.__alchemania && !document.querySelector('[role="status"] h1'), null, { timeout: 15000 });
  await page.waitForTimeout(800);
  const start = await items(page);
  console.log('starting workspace:', start.map((i) => i.elementId).join(', '));
  await page.screenshot({ path: `${out}/01-start.png` });

  await combineByDrag(page, 'fire', 'earth');
  let snap = await page.evaluate(() => window.__alchemania.getSnapshot().discovered);
  console.log('after fire+earth:', snap.join(', '));
  if (!snap.includes('ash')) throw new Error('Fire + Earth did not produce Ash');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/02-discovery.png` });

  // Drag an element from the sidebar onto the canvas.
  const tile = page.getByRole('button', { name: 'Add Water to the workspace' }).first();
  const tb = await tile.boundingBox();
  const cb = await canvasBox(page);
  await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(tb.x + ((cb.x + 500 - tb.x) * i) / 10, tb.y + ((cb.y + 200 - tb.y) * i) / 10);
  await page.mouse.up();
  await page.waitForTimeout(300);
  const afterDrop = await items(page);
  if (!afterDrop.some((i) => i.elementId === 'water' && Math.abs(i.x - 500) < 5)) throw new Error('Sidebar drag did not place Water');
  console.log('sidebar drag ok');

  // Tap-to-combine: click water then air.
  await page.getByRole('button', { name: 'Add Air to the workspace' }).first().click();
  await page.waitForTimeout(300);
  const l2 = await items(page);
  const water = l2.find((i) => i.elementId === 'water' && Math.abs(i.x - 500) < 5);
  const airs = l2.filter((i) => i.elementId === 'air');
  const air = airs[airs.length - 1];
  await page.mouse.click(cb.x + water.x, cb.y + water.y);
  await page.waitForTimeout(400);
  await page.mouse.click(cb.x + air.x, cb.y + air.y);
  await page.waitForTimeout(500);
  const failed = await page.evaluate(() => window.__alchemania.getSnapshot().stats.failed);
  console.log('tap water+air -> failed attempts:', failed);

  // Fast-forward through the game logic to reach an entity summoning.
  await page.evaluate(() => {
    const g = window.__alchemania;
    const chain = [['fire','fire'],['ash','air'],['light','darkness'],['earth','air'],['star','dust'],['fire','air'],['energy','stardust'],['magic','air'],['spell','fire'],['earth','earth'],['darkness','air'],['night','stone'],['moon','light']];
    for (const [a, b] of chain) {
      const x = g.spawn(a, 200, 200); const y = g.spawn(b, 700, 500);
      g.combine(x.uid, y.uid);
    }
    g.tidy();
  });
  await page.waitForTimeout(600);
  console.log('pre-summon items:', JSON.stringify((await items(page)).filter(i => ['moonlight','ritual'].includes(i.elementId))));
  await page.screenshot({ path: `${out}/02b-tidy.png` });
  await combineByDrag(page, 'moonlight', 'ritual');
  console.log('discovered:', (await page.evaluate(() => window.__alchemania.getSnapshot().discovered)).join(','));
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${out}/03-summon.png` });
  const dialog = await page.getByRole('dialog').getAttribute('aria-label');
  console.log('summon dialog:', dialog);
  await page.getByRole('button', { name: 'Bind to the Grimoire' }).click();

  // Undo, hint, grimoire.
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('after undo has spirit on canvas:', (await items(page)).some((i) => i.elementId === 'spirit'));
  await page.getByRole('button', { name: /Get a hint/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/04-hint.png` });

  await page.getByRole('button', { name: 'Grimoire' }).first().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/05-grimoire.png` });
  await page.getByRole('tab', { name: /Entities/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Spirit/ }).first().click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/06-grimoire-entities.png` });
  await page.keyboard.press('Escape');

  // Persistence across reload.
  const before = await page.evaluate(() => window.__alchemania.getSnapshot().discovered.length);
  await page.evaluate(() => window.__alchemania.flush());
  await page.reload();
  await page.waitForFunction(() => window.__alchemania && !document.querySelector('[role="status"] h1'), null, { timeout: 15000 });
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => window.__alchemania.getSnapshot().discovered.length);
  console.log(`persistence: ${before} discovered before reload, ${after} after; workspace items ${(await items(page)).length}`);
  if (before !== after) throw new Error('Progress did not survive reload');
  await page.screenshot({ path: `${out}/07-after-reload.png` });

  // Mobile layout.
  const mctx = await browser.newContext({ ...require('playwright').devices['iPhone 13'] });
  const mp = await mctx.newPage();
  mp.on('pageerror', (e) => errors.push('mobile: ' + e.message));
  await mp.goto(URL);
  await mp.waitForFunction(() => window.__alchemania && !document.querySelector('[role="status"] h1'), null, { timeout: 15000 });
  await mp.waitForTimeout(800);
  await mp.screenshot({ path: `${out}/08-mobile.png` });
  await mp.getByRole('button', { name: 'Open full collection' }).click();
  await mp.waitForTimeout(500);
  await mp.screenshot({ path: `${out}/09-mobile-drawer.png` });
  await mp.getByRole('button', { name: 'Add Fire to the workspace' }).first().tap();
  await mp.waitForTimeout(400);
  // Tap-to-combine on touch: tap Fire, then Earth.
  const mbox = await mp.locator('[aria-roledescription="crafting canvas"]').boundingBox();
  const ml = await mp.evaluate(() => window.__alchemania.workspace.list());
  const mf = ml.find((i) => i.elementId === 'fire');
  const me = ml.find((i) => i.elementId === 'earth');
  await mp.touchscreen.tap(mbox.x + mf.x, mbox.y + mf.y);
  await mp.waitForTimeout(450);
  await mp.touchscreen.tap(mbox.x + me.x, mbox.y + me.y);
  await mp.waitForTimeout(700);
  const mobileFound = await mp.evaluate(() => window.__alchemania.getSnapshot().discoveredSet.has('ash'));
  console.log('mobile tap-to-combine produced ash:', mobileFound);
  if (!mobileFound) throw new Error('Mobile tap-to-combine failed');
  await mp.screenshot({ path: `${out}/10-mobile-discovery.png` });

  // Keyboard-only play on desktop: focus the canvas and combine with Enter.
  const kctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const kp = await kctx.newPage();
  kp.on('pageerror', (e) => errors.push('keyboard: ' + e.message));
  await kp.goto(URL);
  await kp.waitForFunction(() => window.__alchemania && !document.querySelector('[role="status"] h1'), null, { timeout: 15000 });
  await kp.waitForTimeout(600);
  await kp.locator('[aria-roledescription="crafting canvas"]').focus();
  // Order is top-to-bottom: fire, air, water, earth.
  await kp.keyboard.press('ArrowRight'); // -> fire (focus was set on focus)
  const order = await kp.evaluate(() => document.querySelector('.sr-only[role=status]')?.textContent);
  console.log('keyboard focus announcement:', order);
  await kp.keyboard.press('Enter');
  await kp.keyboard.press('ArrowRight');
  await kp.keyboard.press('Enter');
  await kp.waitForTimeout(500);
  const kDisc = await kp.evaluate(() => window.__alchemania.getSnapshot().discovered.length);
  console.log('keyboard combine -> discovered count:', kDisc);
  if (kDisc < 5) throw new Error('Keyboard combination failed');

  // Offline: once loaded, the app reloads and plays without a network.
  await kp.evaluate(() => navigator.serviceWorker.ready);
  await kp.waitForTimeout(500);
  await kctx.setOffline(true);
  await kp.reload();
  await kp.waitForFunction(() => window.__alchemania && !document.querySelector('[role="status"] h1'), null, { timeout: 15000 });
  console.log('offline reload ok, discovered:', await kp.evaluate(() => window.__alchemania.getSnapshot().discovered.length));

  await browser.close();
  if (errors.length) {
    console.log('ERRORS:\n' + errors.join('\n'));
    process.exit(1);
  }
  console.log('smoke test passed');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
