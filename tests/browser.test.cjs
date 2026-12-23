// Draai met:  node --test "tests/*.test.cjs"   (heeft Playwright met Chromium nodig)
const { test, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const serve = require('./server.cjs');

let server, browser, context, page, errors;
before(async () => { server = await serve(); browser = await chromium.launch(); });
after(async () => { await browser.close(); server.close(); });
beforeEach(async () => {
    context = await browser.newContext({ locale: 'nl-NL', permissions: ['clipboard-read', 'clipboard-write'] });
    page = await context.newPage();
    errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(server.url);
});
afterEach(async () => { await context.close(); assert.deepEqual(errors, []); });

const drop = (name, text) => page.evaluate(([n, x]) => handleFile(new File([x], n)), [name, text]);
const editor = () => page.locator('#markdown-editor');

test('waarschuwt pas als er iets is gewijzigd', async () => {
    await drop('a.md', 'regel 1\r\nregel 2');
    await page.waitForFunction(() => markdownEditor.value.includes('regel 2'));
    assert.equal(await page.locator('#unsaved').isVisible(), false);
    await editor().fill('iets anders');
    assert.equal(await page.locator('#unsaved').isVisible(), true);

    await page.click('#new-file');
    assert.equal(await page.locator('#discard-dialog').isVisible(), true);
    await page.click('#discard-cancel');
    assert.equal(await editor().inputValue(), 'iets anders');

    await page.click('#new-file');
    await page.click('#discard-ok');
    await page.waitForFunction(() => markdownEditor.value.startsWith('# Nieuw'));
    assert.equal(await page.locator('#unsaved').isVisible(), false);
});

test('de browser vraagt het bij sluiten, en na opslaan niet meer', async () => {
    await page.click('#new-file');
    await editor().fill('werk');
    const vraag = page.waitForEvent('dialog');
    page.close({ runBeforeUnload: true });
    const dialog = await vraag;
    assert.equal(dialog.type(), 'beforeunload');
    await dialog.dismiss();

    const download = page.waitForEvent('download');
    await page.click('#save-file');
    await download;
    assert.equal(await page.evaluate(() => hasUnsavedWork()), false);
});

test('opslaan na het openen van een ander bestand schrijft niet over het vorige heen', async () => {
    await page.evaluate(() => { currentFileHandle = { createWritable() { throw new Error('mag niet'); } }; });
    await drop('b.md', 'tekst b');
    await page.waitForFunction(() => markdownEditor.value === 'tekst b');
    assert.equal(await page.evaluate(() => currentFileHandle), null);
});

test('anonimiseren: nakijken, zelf toevoegen, kopiëren', async () => {
    const bron = 'Contactpersoon: Sanne Bakker (s.bakker@voorbeeld.nl)\n\nOver project Zon. Bakker belt.';
    await drop('verslag.md', bron);
    await page.waitForFunction(() => markdownEditor.value.includes('Zon'));
    await page.click('#anonymize');
    await page.fill('#anon-term', 'Zon');
    await page.click('#anon-add button');
    await page.click('#anon-copy');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()),
        'Contactpersoon: [PERSOON 1] ([E-MAIL 1])\n\nOver project [WEGGELATEN 1]. [PERSOON 1] belt.');
    assert.equal(await editor().inputValue(), bron);
});

test('anonimiseren: uitvinken en openen als kopie', async () => {
    await drop('verslag.md', 'Jan Smit, jan@voorbeeld.nl');
    await page.waitForFunction(() => markdownEditor.value.includes('Smit'));
    await page.click('#anonymize');
    await page.locator('.anon-row input').first().uncheck();
    await page.click('#anon-open');
    assert.equal(await editor().inputValue(), 'Jan Smit, [E-MAIL 1]');
    assert.equal(await page.locator('#file-name').textContent(), 'verslag - anoniem.md');
    assert.equal(await page.locator('#unsaved').isVisible(), true);
});

test('gewoon kopiëren wijst op mogelijke persoonsgegevens', async () => {
    await drop('verslag.md', 'Bel 06-12345678');
    await page.waitForFunction(() => markdownEditor.value.includes('06'));
    await page.click('#copy-markdown');
    await page.waitForFunction(() => /persoonsgegevens/.test(document.getElementById('toast').textContent));
});

test('koppeling: terugzetten telt als opgeslagen', async () => {
    await page.evaluate(() => {
        window.uitkomst = new Promise((klaar) => {
            window.addEventListener('message', (ev) => {
                if (ev.data.type === 'mdstudio:klaar') {
                    const bytes = new TextEncoder().encode('tekst').buffer;
                    ev.source.postMessage({ type: 'im:open', versie: 1, sessie: 's', modus: 'bewerk', bestanden: [{ naam: 'n.md', bytes }] }, location.origin);
                } else if (ev.data.type === 'mdstudio:resultaat') {
                    klaar(new TextDecoder().decode(ev.data.bytes));
                    ev.source.postMessage({ type: 'im:ontvangen', versie: 1, sessie: 's', ok: true, vervangen: true }, location.origin);
                }
            });
        });
    });
    const [tab] = await Promise.all([context.waitForEvent('page'), page.evaluate(() => { window.open('./#koppeling'); })]);
    await tab.waitForLoadState();
    await tab.waitForFunction(() => markdownEditor.value === 'tekst');
    await tab.fill('#markdown-editor', 'tekst aangepast');
    const dicht = tab.waitForEvent('close');
    await tab.click('#return-back');
    assert.equal(await page.evaluate(() => window.uitkomst), 'tekst aangepast');
    await dicht;
});
