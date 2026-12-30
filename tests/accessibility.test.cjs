// Draai met:  node --test "tests/*.test.cjs"   (heeft Playwright met Chromium nodig)
// Digitoegankelijkheid checken: wat de app vindt, wat hij met rust laat en wat de knoppen doen.
const { test, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const serve = require('./server.cjs');

let server, browser, context, page, errors;
before(async () => { server = await serve(); browser = await chromium.launch(); });
after(async () => { await browser.close(); server.close(); });
beforeEach(async () => {
    context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1280, height: 800 } });
    page = await context.newPage();
    errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(server.url);
});
afterEach(async () => { await context.close(); assert.deepEqual(errors, []); });

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const load = (text, name = 'Beleidsnota.md') => page.evaluate(([x, n]) => showEditor(x, n), [text, name]);
const md = () => page.evaluate(() => markdownEditor.value);
const rules = async (text, name) => { await load(text, name); return page.evaluate(() => Accessibility.check(VisualEditor.state.doc, { fileName: currentFileName, untitled: t('file.untitled'), appLang: I18n.lang }).map((f) => `${f.level}:${f.rule}`)); };
const open = () => page.click('#a11y-check');
const card = (title) => page.locator('.a11y-card', { hasText: title }).first();
const NL = 'De gemeente wil dat iedereen de tekst kan lezen en dat het document ook met een voorleesprogramma goed te volgen is. Daarom is er voor dit stuk een vaste opbouw met koppen en lijsten gekozen, die bij alle stukken wordt gebruikt.';
const EN = 'The report is written for all of the people who have to work with this system and it is not finished yet.';

test('alle 55 criteria van niveau A en AA staan erin, zonder dubbele', async () => {
    const list = await page.evaluate(() => Accessibility.CRITERIA);
    assert.equal(new Set(list.map((c) => c.id)).size, 55);
    assert.equal(list.filter((c) => c.level === 'A').length, 31);
    assert.equal(list.filter((c) => c.level === 'AA').length, 24);
});

test('elke melding heeft een tekst in beide talen', async () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'accessibility.js'), 'utf8');
    const used = [...source.matchAll(/(?:add\('(?:error|check)'|match\([^,]+), '(\w+)'/g)].map((m) => m[1]);
    assert.ok(used.length > 20);
    for (const lang of ['nl', 'en']) {
        const gaps = await page.evaluate(([l, names]) => { I18n.setLanguage(l); return names.flatMap((n) => [`a11y.${n}`, `a11y.${n}.help`]).filter((k) => t(k) === k); }, [lang, used]);
        assert.deepEqual(gaps, [], lang);
        assert.deepEqual(await page.evaluate(() => Accessibility.CRITERIA.filter((c) => c.kind === 'self' || c.kind === 'site').map((c) => `a11y.how.${c.id}`).filter((k) => t(k) === k)), [], lang);
    }
});

test('een net document geeft geen meldingen', async () => {
    assert.deepEqual(await rules(`# Beleidsnota\n\n${NL}\n\n**Let op:** dit is vet, maar geen kop.\n\n## Planning\n\n- een\n- twee\n\n|  | Kosten |\n|---|---|\n| Jaar 1 | 10 |\n\n![Inwoners aan de balie van het gemeentehuis](${PNG})\n\nLees de [planning voor 2027](https://voorbeeld.nl/planning) en zie de links onderaan de rechten van inwoners.\n\n\`\`\`\nklik hier rechts, rode tekst\n\`\`\`\n`), []);
});

test('afbeeldingen: geen beschrijving, nietszeggend, HTML en weggelaten', async () => {
    assert.deepEqual(await rules(`# A\n\n![](${PNG})\n\n![foto1.png](${PNG})\n\n![Afbeelding 3](${PNG})\n\n<img src="x.png">\n\n*[afbeelding]*\n\n*[afbeelding: het gemeentehuis]*\n`),
        ['error:noAlt', 'error:badAlt', 'error:badAlt', 'error:htmlImage', 'check:lostImage']);
});

test('koppen, nagemaakte koppen en nagemaakte lijsten', async () => {
    assert.deepEqual(await rules('## Begin\n\n#### Diep\n\ntekst\n\n#### Diep\n\n**Planning**\n\ntekst\n\n• een\n• twee\n\na) eerste\nb) tweede\n\n• alleen\n\n#\n\nslot\n'),
        ['error:emptyHeading', 'check:firstHeading', 'check:headingSkip', 'check:sameHeading', 'check:fakeHeading', 'check:fakeList', 'check:fakeList']);
    assert.deepEqual(await rules('# A\n\n## B\n\n### Doel\n\nx\n\n## C\n\n### Doel\n\nx\n\n# D\n'), ['check:secondTitle']);
    assert.deepEqual(await rules(`${NL} `.repeat(9)), ['check:noHeadings']);
});

test('links en video', async () => {
    assert.deepEqual(await rules('# A\n\nKlik [hier](https://a.nl/1) of [lees meer…](https://a.nl/2).\n\nZie https://www.voorbeeld.nl/een/pagina en [www.voorbeeld.nl](https://www.voorbeeld.nl).\n\n[Nota](https://a.nl/1), [nota](https://a.nl/1/) en [nota](https://a.nl/9)\n\n[Uitleg over DigiD](https://www.youtube.com/watch?v=1)\n'),
        ['check:vagueLink', 'check:vagueLink', 'check:urlLink', 'check:sameLink', 'check:media']);
});

test('tabellen, kleur, plek, taal en naam', async () => {
    assert.deepEqual(await rules('# A\n\n|  |  |\n|---|---|\n| a | b |\n\n| Naam |  |\n|---|---|\n| a | b |\n'), ['error:tableHeader', 'check:tableHeaderPart']);
    assert.deepEqual(await rules('# A\n\nDe rood gemarkeerde regels zijn nieuw.\n\nKlik op de knop rechtsboven.\n\nZie de links naar andere sites. Hij heeft rechten.\n'), ['check:colour', 'check:sensory']);
    assert.deepEqual(await rules(`# A\n\n${NL} ${NL}\n\n${EN}\n`), ['check:languagePart']);
    assert.deepEqual(await rules(`# A\n\n${EN} ${EN}\n`), ['check:language']);
    assert.deepEqual(await rules('# A\n\ntekst\n', 'Naamloos.md'), ['check:title']);
    assert.deepEqual(await rules('', 'Naamloos.md'), []);
});

test('het paneel loopt mee, en Klopt zo haalt een melding weg', async () => {
    await load(`# Nota\n\nKlik [hier](https://a.nl).\n\n![](${PNG})\n`);
    await open();
    assert.equal(await page.textContent('#a11y-summary'), '1 aanpassen, 1 nakijken');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'a11y-title');
    await card('linktekst').getByText('Klopt zo').click();
    assert.equal(await page.textContent('#a11y-summary'), '1 aanpassen, 0 nakijken');
    await card('zonder beschrijving').getByText('Is versiering').click();
    assert.match(await page.textContent('#a11y-summary'), /geen problemen/);
    await page.getByText('Toon de 2 meldingen').click();
    assert.equal(await page.locator('.a11y-card').count(), 2);
    await page.click('[data-view="markdown"]');
    await page.fill('#markdown-editor', '# Nota\n\n### Te diep\n');
    await page.waitForFunction(() => document.getElementById('a11y-summary').textContent === '0 aanpassen, 1 nakijken');
    assert.equal(await md(), '# Nota\n\n### Te diep\n');
    await page.focus('#a11y-close');
    await page.keyboard.press('Escape');
    assert.equal(await page.isVisible('#a11y-panel'), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'a11y-check');
});

test('de knoppen lossen de melding op en laten de rest van het bestand staan', async () => {
    await load(`# Nota\n\n* ster blijft\n\n**Planning**\n\ntekst\n\n**Kosten**\n\ntekst\n\n• een\n• **twee** en meer\n\nKlik [hier](https://a.nl).\n\n![](${PNG})\n`);
    await open();
    await card('Vette tekst').getByText('Maak er Kop 2 van').click();
    await card('Vette tekst').getByText('Maak er Kop 2 van').click();
    await card('losse tekens').getByText('Maak er een lijst van').click();
    await card('linktekst').getByText('Linktekst aanpassen').click();
    await page.fill('#link-text', 'planning voor 2027');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.body.textContent.includes('Klik hier'));
    await card('zonder beschrijving').getByText('Beschrijving invullen').click();
    await page.fill('#image-alt', 'Het gemeentehuis');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => /geen problemen/.test(document.getElementById('a11y-summary').textContent));
    assert.equal(await md(), `# Nota\n\n* ster blijft\n\n## Planning\n\ntekst\n\n## Kosten\n\ntekst\n\n- een\n- **twee** en meer\n\nKlik [planning voor 2027](https://a.nl).\n\n![Het gemeentehuis][img-1]\n\n[img-1]: ${PNG}\n`);
});

test('Toon selecteert de plek, ook in de Markdown', async () => {
    await load(`# Nota\n\n${'tekst\n\n'.repeat(80)}Eerst [hier](https://a.nl/1), dan [hier](https://a.nl/2) kijken.\n`);
    await open();
    await page.locator('.a11y-card').nth(1).getByText('Toon').click();
    await page.waitForTimeout(100);
    const at = await page.evaluate(() => { const { from, to } = VisualEditor.state.selection; return [VisualEditor.state.doc.textBetween(from, to), VisualEditor.currentLink().href]; });
    assert.deepEqual(at, ['hier', 'https://a.nl/2']);
    assert.ok(await page.evaluate(() => { const r = getSelection().getRangeAt(0).getBoundingClientRect(); return r.top > 100 && r.bottom < innerHeight; }));
    await page.click('[data-view="markdown"]');
    await page.waitForTimeout(600);
    await page.locator('.a11y-card').nth(1).getByText('Toon').click();
    const [text, before] = await page.evaluate(() => [markdownEditor.value.slice(markdownEditor.selectionStart, markdownEditor.selectionEnd), markdownEditor.value.slice(0, markdownEditor.selectionStart)]);
    assert.equal(text, 'hier');
    assert.ok(before.endsWith('dan ['));
});

test('een ander document begint zonder afgevinkte meldingen, en het paneel wordt niet afgedrukt', async () => {
    await load('# Nota\n\nKlik [hier](https://a.nl).\n');
    await open();
    await page.getByText('Klopt zo').click();
    await load('# Nota 2\n\nKlik [hier](https://a.nl).\n');
    await page.waitForFunction(() => document.querySelectorAll('.a11y-card').length === 1);
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.isVisible('#a11y-panel'), false);
});

test('knoppen en links halen contrast 4,5 op 1, licht en donker', async () => {
    await load('# Nota\n\nLees de [planning voor 2027](https://a.nl).\n');
    for (const theme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: theme });
        await page.waitForTimeout(400); // de overgang van kleuren
        const ratios = await page.evaluate(() => {
            const rgb = (s) => s.match(/[\d.]+/g).map(Number);
            const lum = (c) => { const [r, g, b] = rgb(c).map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
            const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
            const save = getComputedStyle(document.getElementById('save-file'));
            const link = getComputedStyle(document.querySelector('#visual-editor a'));
            return [ratio(save.color, save.backgroundColor), ratio(link.color, getComputedStyle(document.getElementById('visual-editor')).backgroundColor)];
        });
        assert.ok(ratios.every((r) => r >= 4.5), `${theme}: ${ratios}`);
    }
});
