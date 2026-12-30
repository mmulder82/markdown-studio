// Draai met:  node --test "tests/*.test.cjs"   (heeft Playwright met Chromium nodig)
// De losse app: installeren, bestanden openen vanaf de computer en werken zonder internet.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('./server.cjs');

const ROOT = path.join(__dirname, '..');
let server, browser;
before(async () => { server = await serve(); browser = await chromium.launch(); });
after(async () => { await browser.close(); server.close(); });

// Alsof de computer een bestand met de app opent: een echte schrijfbare verwijzing (in de browseropslag).
const launchWith = (context, name, make) => context.addInitScript(`(() => {
  const queue = { setConsumer(fn) { (async () => {
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle(${JSON.stringify(name)}, { create: true });
    const w = await handle.createWritable(); await w.write(await (${make})()); await w.close();
    fn({ files: [handle] });
  })(); } };
  Object.defineProperty(window, 'launchQueue', { value: queue, configurable: true });
})()`);

test('installeerbaar, zonder fouten in het manifest', async () => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(server.url);
  const cdp = await page.context().newCDPSession(page);
  assert.deepEqual((await cdp.send('Page.getAppManifest')).errors, []);
  // Zonder eigen "id": anders krijgen alle apps op hetzelfde websiteadres hetzelfde kenmerk en overschrijven ze elkaar.
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.id, undefined);
  for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(ROOT, icon.src)), icon.src);
  await page.context().close();
});

test('alle bestanden van de app staan in sw.js', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const lijst = [...sw.matchAll(/^  '([^']+)',?$/gm)].map((m) => m[1]);
  for (const f of lijst) assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} bestaat niet`);
  const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const nodig = [...fs.readdirSync(ROOT).filter((f) => /\.(js|css)$/.test(f) && f !== 'sw.js'), ...walk('lib').filter((f) => !/LICENSE|\.md$/.test(f))];
  for (const f of nodig) assert.ok(lijst.includes(f.split(path.sep).join('/')), `${f} ontbreekt in sw.js`);
});

test('md-bestand vanaf de computer: openen en terug opslaan in hetzelfde bestand', async () => {
  const context = await browser.newContext({ locale: 'nl-NL' });
  await launchWith(context, 'notitie.md', "async () => '# Van schijf'");
  const page = await context.newPage();
  await page.goto(server.url);
  await page.waitForFunction(() => document.getElementById('markdown-editor').value === '# Van schijf');
  await page.click('[data-view=markdown]');
  await page.fill('#markdown-editor', '# Aangepast');
  await page.click('#save-file');
  await page.waitForFunction(() => document.getElementById('unsaved').hidden);
  const saved = await page.evaluate(async () => (await (await (await navigator.storage.getDirectory()).getFileHandle('notitie.md')).getFile()).text());
  assert.equal(saved, '# Aangepast');
  await context.close();
});

test('werkt zonder internet', async () => {
  const context = await browser.newContext({ locale: 'nl-NL' });
  const page = await context.newPage();
  await page.goto(server.url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.click('#new-file');
  await page.keyboard.type('# Kop');
  assert.equal(await page.textContent('#visual-editor h1'), 'Kop');
  await context.close();
});
