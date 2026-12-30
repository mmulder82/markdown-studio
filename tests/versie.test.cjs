// Draai met:  node --test "tests/*.test.cjs"   (heeft Playwright met Chromium nodig)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('./server.cjs');

let server, browser;
before(async () => { server = await serve(); browser = await chromium.launch(); });
after(async () => { await browser.close(); server.close(); });

test('versienummer: overal gelijk, oplopend, en te lezen in twee talen', async () => {
    const page = await (await browser.newContext({ locale: 'nl-NL' })).newPage();
    await page.goto(server.url);
    const log = await page.evaluate(() => CHANGELOG);
    const version = log[0].version;

    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const used = [...html.matchAll(/(?:src|href)="[^"/:]+\.(?:js|css)(?:\?v=([^"]*))?"/g)].map((m) => m[1]);
    assert.ok(used.length > 5);
    assert.deepEqual([...new Set(used)], [version]);

    const number = (v) => v.split('.').reduce((n, part) => n * 1000 + Number(part), 0);
    log.forEach((v, i) => {
        assert.match(v.version, /^\d+\.\d+\.\d+$/);
        assert.equal(v.nl.length, v.en.length, v.version);
        if (i) assert.ok(number(v.version) < number(log[i - 1].version) && v.datum <= log[i - 1].datum, v.version);
    });

    const inMenu = page.locator('.backstage-nav .version-button');
    assert.equal(await inMenu.textContent(), `v${version}`);
    await inMenu.click();
    assert.match(await page.textContent('#version-list h3 >> nth=0'), /^v[\d.]+ \d+ \p{L}+ \d{4}$/u);
    await page.keyboard.press('Escape');
    assert.equal(await page.isVisible('#version-dialog'), false);

    await page.click('#lang-toggle');
    await page.click('#new-file');
    await page.click('.status .version-button');
    assert.equal(await page.textContent('#version-heading'), 'What’s new');
    assert.ok((await page.textContent('#version-list')).includes(log[0].en[0]));
    await page.click('#version-close');
    await page.context().close();
});
