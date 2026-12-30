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
    // Zonder bewaarvenster wordt het bestand gedownload; dat is hier te testen.
    await context.addInitScript(() => { delete window.showSaveFilePicker; });
    page = await context.newPage();
    errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(server.url);
});
afterEach(async () => { await context.close(); assert.deepEqual(errors, []); });

const drop = (name, text) => page.evaluate(([n, x]) => handleFile(new File([x], n)), [name, text]);
const editor = () => page.locator('#markdown-editor');
// Tekst invoeren in de Markdown-weergave
const fill = async (text) => { await page.evaluate(() => { Ribbon.openTab('start'); setViewMode('markdown'); }); await editor().fill(text); };
const menu = () => page.click('#tab-file');

test('waarschuwt pas als er iets is gewijzigd', async () => {
    await drop('a.md', 'regel 1\r\nregel 2');
    await page.waitForFunction(() => markdownEditor.value.includes('regel 2'));
    assert.equal(await page.locator('#unsaved').isVisible(), false);
    await fill('iets anders');
    assert.equal(await page.locator('#unsaved').isVisible(), true);

    await menu();
    await page.click('#new-file');
    assert.equal(await page.locator('#discard-dialog').isVisible(), true);
    await page.click('#discard-cancel');
    assert.equal(await editor().inputValue(), 'iets anders');

    await page.click('#new-file');
    await page.click('#discard-ok');
    await page.waitForFunction(() => markdownEditor.value === '' && currentFileName === 'Naamloos.md');
    assert.equal(await page.locator('#unsaved').isVisible(), false);
});

test('de browser vraagt het bij sluiten, en na opslaan niet meer', async () => {
    await page.click('#new-file');
    await fill('werk');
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
    await tab.click('#visual-editor');
    await tab.keyboard.press('End');
    await tab.keyboard.type(' aangepast');
    const dicht = tab.waitForEvent('close');
    await tab.click('#return-back');
    assert.equal(await page.evaluate(() => window.uitkomst), 'tekst aangepast');
    await dicht;
});

test('koppeling zonder window.opener, zoals in de geïnstalleerde app', async () => {
    const id = 'a'.repeat(32);
    await page.evaluate((kenmerk) => {
        const naam = 'im-koppeling-' + kenmerk;
        const kanaal = new BroadcastChannel(naam);
        navigator.locks.request(naam, () => new Promise((los) => { window.laatLos = los; }));
        window.uitkomst = new Promise((klaar) => {
            kanaal.onmessage = ({ data }) => {
                if (data.type === 'mdstudio:klaar') {
                    kanaal.postMessage({ type: 'im:open', versie: 1, sessie: 's', modus: 'bewerk', bestanden: [{ naam: 'n.md', bytes: new TextEncoder().encode('tekst').buffer }] });
                } else if (data.type === 'mdstudio:resultaat') {
                    klaar(new TextDecoder().decode(data.bytes));
                    kanaal.postMessage({ type: 'im:ontvangen', versie: 1, sessie: 's', ok: true, vervangen: true });
                }
            };
        });
    }, id);
    const [tab] = await Promise.all([context.waitForEvent('page'), page.evaluate((k) => { window.open('./#koppeling=' + k, '_blank', 'noopener'); }, id)]);
    await tab.waitForFunction(() => typeof markdownEditor !== 'undefined' && markdownEditor.value === 'tekst');
    assert.equal(await tab.evaluate(() => window.opener), null);
    // Is de Informatiemanagement-app dicht, dan gaat er niets weg en blijft het document staan
    await page.evaluate(() => window.laatLos());
    await tab.click('#return-back');
    await tab.waitForFunction(() => /reageert niet/.test(document.getElementById('toast').textContent));
    assert.equal(await tab.isEnabled('#return-back'), true);
    await page.evaluate((k) => { navigator.locks.request('im-koppeling-' + k, () => new Promise(() => {})); }, id);
    const dicht = tab.waitForEvent('close');
    await tab.click('#return-back');
    assert.equal(await page.evaluate(() => window.uitkomst), 'tekst');
    await dicht;
});

// Een echt schrijfbaar bestand, in de opslag van de browser
const diskFile = (name, text) => page.evaluateHandle(async ([n, x]) => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle(n, { create: true });
    const w = await h.createWritable(); await w.write(x); await w.close();
    return h;
}, [name, text]);
const read = (handle) => handle.evaluate(async (h) => (await h.getFile()).text());
const openHandle = (handle) => handle.evaluate(async (h) => handleFile(await h.getFile(), h));

test('opslaan mislukt: het document blijft niet-opgeslagen en er wordt niets stil gedownload', async () => {
    const h = await diskFile('vast.md', '# Oud');
    await openHandle(h);
    await fill('# Nieuw');
    await page.evaluate(() => { currentFileHandle = { getFile: (f => () => f.getFile())(currentFileHandle), createWritable: async () => { throw new DOMException('nee', 'NotAllowedError'); } }; });
    let downloads = 0; page.on('download', () => { downloads++; });
    await page.click('#save-file');
    await page.waitForSelector('#discard-dialog[open]');
    assert.match(await page.textContent('#discard-title'), /niet gelukt/);
    await page.click('#discard-cancel');
    assert.equal(await page.locator('#unsaved').isVisible(), true);
    assert.equal(downloads, 0);
    assert.equal(await read(h), '# Oud');
    // En met "Opslaan als…" kom je er wel uit
    await page.click('#save-file');
    const download = page.waitForEvent('download');
    await page.click('#discard-ok');
    await download;
    assert.equal(await page.locator('#unsaved').isVisible(), false);
});

test('bestand intussen elders gewijzigd: eerst vragen', async () => {
    const h = await diskFile('gedeeld.md', '# Oud');
    await openHandle(h);
    await fill('# Van mij');
    await page.waitForTimeout(30);
    await diskFile('gedeeld.md', '# Van een collega');
    await page.click('#save-file');
    await page.waitForSelector('#discard-dialog[open]');
    await page.click('#discard-cancel');
    assert.equal(await read(h), '# Van een collega');
    await page.click('#save-file');
    await page.click('#discard-ok');
    await page.waitForFunction(() => !hasUnsavedWork());
    assert.equal(await read(h), '# Van mij');
    // Daarna is het weer gewoon jouw bestand
    await fill('# Nog eens');
    await page.click('#save-file');
    await page.waitForFunction(() => !hasUnsavedWork());
    assert.equal(await page.locator('#discard-dialog').isVisible(), false);
});

test('nieuw bestand: map en naam kiezen, daarna in hetzelfde bestand', async () => {
    await page.evaluate(() => {
        window.gevraagd = [];
        window.showSaveFilePicker = async (o) => { gevraagd.push(o.suggestedName); return (await navigator.storage.getDirectory()).getFileHandle('gekozen.md', { create: true }); };
    });
    await page.click('#new-file');
    await fill('# Een');
    await page.click('#save-file');
    await page.waitForFunction(() => document.getElementById('file-name').textContent === 'gekozen.md' && !hasUnsavedWork());
    await fill('# Twee');
    await page.keyboard.press('Control+s');
    await page.waitForFunction(() => !hasUnsavedWork());
    assert.deepEqual(await page.evaluate(() => gevraagd), ['Naamloos.md']);
    assert.equal(await page.evaluate(async () => (await currentFileHandle.getFile()).text()), '# Twee');
    // Annuleren laat het document zoals het is
    await fill('# Drie');
    await page.evaluate(() => { window.showSaveFilePicker = async () => { throw new DOMException('', 'AbortError'); }; });
    await page.keyboard.press('Control+Shift+S');
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#unsaved').isVisible(), true);
});

test('recent geopend: één klik opent het bestand weer, ook na herladen', async () => {
    await openHandle(await diskFile('a.md', '# A'));
    await openHandle(await diskFile('b.md', '# B'));
    await openHandle(await diskFile('a.md', '# A2'));
    await page.waitForFunction(() => document.querySelectorAll('.recent-file-item').length === 2);
    await page.reload();
    await page.waitForFunction(() => document.querySelectorAll('.recent-file-item').length === 2);
    assert.deepEqual(await page.locator('.recent-file-item .file-name').allTextContents(), ['a.md', 'b.md']);
    await page.click('.recent-file-item >> text=b.md');
    await page.waitForFunction(() => markdownEditor.value === '# B');
    await fill('# B2');
    await page.click('#save-file');
    await page.waitForFunction(() => !hasUnsavedWork());
    // Weg van de schijf: duidelijke melding, en uit de lijst
    await page.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry('a.md'));
    await menu();
    await page.click('.recent-file-item >> text=a.md');
    await page.waitForFunction(() => document.querySelectorAll('.recent-file-item').length === 1);
    assert.match(await page.textContent('#toast'), /niet meer gevonden/);
});

test('links openen apart en afbeeldingen van internet pas na een klik', async () => {
    const extern = [];
    await page.route((u) => u.hostname !== '127.0.0.1', (r) => { extern.push(r.request().url()); return r.abort(); });
    await drop('l.md', '[a](https://example.com) [b](#kop)\n\n![Foto](https://voorbeeld.test/x.png)\n\n![Twee](//voorbeeld.test/y.png)\n\n![Data](data:image/png;base64,iVBORw0KGgo=)');
    await page.waitForSelector('.remote-image');
    assert.equal(await page.locator('.remote-image').count(), 2);
    await page.click('#tab-view');
    await page.click('#view-split');
    assert.equal(await page.getAttribute('#content a >> nth=0', 'target'), '_blank');
    assert.equal(await page.getAttribute('#content a >> nth=1', 'target'), null);
    assert.equal(await page.locator('#content .remote-image').count(), 2);
    await page.waitForTimeout(150);
    assert.deepEqual(extern, []);
    await page.click('#remote-show');
    await page.waitForTimeout(150);
    assert.ok(extern.length >= 1);
    // Geldt niet voor het volgende document
    await drop('m.md', '![Foto](https://voorbeeld.test/x.png)');
    await page.waitForFunction(() => currentFileName === 'm.md');
    assert.equal(await page.locator('.remote-image').count(), 1);
});

test('weergave volgt de computer, tot je zelf kiest', async () => {
    const is = (donker) => page.waitForFunction((d) => document.body.classList.contains('dark-mode') === d, donker, { timeout: 3000 });
    await is(false);
    await page.emulateMedia({ colorScheme: 'dark' });
    await is(true);
    await page.click('#theme-toggle');
    await is(false);
    await page.reload();
    await is(false);
    await page.click('#theme-toggle');
    await page.emulateMedia({ colorScheme: 'light' });
    await is(false);
});
