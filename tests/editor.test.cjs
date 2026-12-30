// Draai met:  node --test "tests/*.test.cjs"   (heeft Playwright met Chromium nodig)
// De opgemaakte weergave: wat je ziet is opgemaakt, wat wordt bewaard is Markdown.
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
    context = await browser.newContext({ locale: 'nl-NL', permissions: ['clipboard-read', 'clipboard-write'] });
    await context.addInitScript(() => { delete window.showSaveFilePicker; });
    page = await context.newPage();
    errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(server.url);
});
afterEach(async () => { await context.close(); assert.deepEqual(errors, []); });

const load = (text) => page.evaluate((x) => showEditor(x, 'a.md'), text);
const md = () => page.evaluate(() => markdownEditor.value);
const cmd = (name) => page.evaluate((n) => document.querySelector(`[data-cmd="${n}"]`).click(), name);
const V = '#visual-editor';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
// Zet de cursor in (of selecteer) een stuk tekst
const select = (text, { end = false } = {}) => page.evaluate(([x, e]) => {
    const { view } = VisualEditor;
    let at = -1;
    view.state.doc.descendants((n, pos) => { if (at < 0 && n.isText && n.text.includes(x)) at = pos + n.text.indexOf(x); });
    if (at < 0) throw new Error(`niet gevonden: ${x}`);
    view.dispatch(view.state.tr.setSelection(PM.TextSelection.create(view.state.doc, e ? at + x.length : at, at + x.length)));
    view.focus();
}, [text, end]).then(() => page.waitForTimeout(100)); // de editor negeert vlak hierna de selectie van de browser

const LASTIG = `---
titel: Test
---

Titel met streep
================

* ster een
* ster *twee*


+ plus

Regel een  
regel twee
regel drie\\
regel vier

1) een
2) twee

\tingesprongen code
\tmet tab

| a | b |
|:--|--:|
| x \\| y | \`p\\|q\` |

<div class="x">html</div>

Snake_case_naam, 3 * 4 = 12 en [PERSOON 1] &amp; meer &nbsp; <u>onder</u>
[link][ref] en ![plaatje][img-1][^1]

[ref]: https://voorbeeld.nl "Titel"

~~~js
let a = \`x\`;
~~~

[^1]: Uitleg
[^2]: Nog een

<!-- Afbeeldingen (ingebed) -->
[img-1]: data:image/png;base64,${PNG}
`;

test('openen verandert niets, en een wijziging raakt alleen het blok waarin je typt', async () => {
    await load(LASTIG);
    assert.equal(await page.isVisible(V), true);
    assert.equal(await page.isVisible('#markdown-editor'), false);
    assert.equal(await md(), LASTIG);
    assert.equal(await page.isVisible('#unsaved'), false);
    await select('twee', { end: true });
    await page.keyboard.type('!');
    assert.equal(await md(), LASTIG.replace('*twee*', '*twee!*'));
    assert.equal(await page.isVisible('#unsaved'), true);
    await page.keyboard.press('Control+z');
    assert.equal(await md(), LASTIG);
    assert.equal(await page.isVisible('#unsaved'), false);
});

test('tekst met verwijzing en ingebedde afbeelding wijzigen houdt de verwijzing', async () => {
    await load(LASTIG);
    await select('Snake_case_naam', { end: true });
    await page.keyboard.type('x');
    const out = await md();
    assert.match(out, /Snake_case_naamx, 3 \* 4 = 12 en \[PERSOON 1\] & meer/); // geen overbodige backslashes
    assert.match(out, /\[link\]\[ref\] en !\[plaatje\]\[img-1\]\[\^1\]/);
    assert.match(out, /<u>onder<\/u>/);
    assert.equal(out.split('base64').length, 2);
});

test('typen als in Word, met het lint', async () => {
    await page.click('#new-file');
    await page.click('#tab-start');
    await page.keyboard.type('Verslag');
    await page.click('[data-cmd=h1]');
    assert.equal(await page.getAttribute('[data-cmd=h1]', 'aria-pressed'), 'true');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Dit is ');
    await page.click('[data-cmd=bold]');
    await page.keyboard.type('belangrijk');
    await page.click('[data-cmd=bold]');
    await page.keyboard.type(' nieuws.');
    await page.keyboard.press('Enter');
    await page.click('[data-cmd=bullet]');
    await page.keyboard.type('een');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.type('onder een');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.type('twee');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.click('[data-cmd=task]');
    await page.keyboard.type('Bellen');
    assert.equal(await md(), '# Verslag\n\nDit is **belangrijk** nieuws.\n\n- een\n  - onder een\n- twee\n\n* [ ] Bellen');
    await page.click(`${V} input[type=checkbox]`);
    assert.match(await md(), /\* \[x\] Bellen$/);
    await page.click('[data-cmd=ordered]');
    assert.match(await md(), /1\. Bellen$/);
    await page.click('[data-cmd=ordered]');
    assert.match(await md(), /twee\n\nBellen$/);
});

test('typen als in Markdown wordt meteen opgemaakt', async () => {
    await page.click('#new-file');
    await page.keyboard.type('## Kop\nTekst met **vet**, *schuin*, `code` en ~~weg~~.\n- [ ] taak\n\n\n> citaat');
    assert.equal(await page.locator(`${V} h2`).textContent(), 'Kop');
    assert.equal(await page.locator(`${V} strong`).textContent(), 'vet');
    assert.equal(await md(), '## Kop\n\nTekst met **vet**, *schuin*, `code` en ~~weg~~.\n\n- [ ] taak\n\n> citaat');
});

test('tekst die op Markdown lijkt, blijft gewone tekst', async () => {
    for (const s of ['# geen kop', '1. geen lijst', '- geen lijst', '> geen citaat', 'a *b* c', '**x', '[a](b)', '`c`', '<b>x</b>', '&amp;', '---', '| a |', 'c:\\map\\*', '~~d~~', '_e_', '[ ] x', '+ y', '===', '```', '[^1]', '![x](y)', '    vier']) {
        await load('');
        await page.evaluate((x) => { const { view } = VisualEditor; view.dispatch(view.state.tr.insertText(x, 1)); }, s);
        const text = await md();
        await load(text);
        assert.equal((await page.locator(V).textContent()).trim(), s.trim(), `${s} -> ${text}`);
        assert.equal(await page.locator(`${V} > p`).count(), 1, `${s} -> ${text}`);
    }
});

test('tabel: invoegen, rijen, kolommen, uitlijnen en Tab', async () => {
    await page.click('#new-file');
    await page.keyboard.type('Vooraf');
    await page.click('#tab-insert');
    await page.click('#table-button');
    await page.click('#table-grid [data-r="2"][data-c="2"]');
    await page.keyboard.type('Naam');
    await page.keyboard.press('Tab');
    await page.keyboard.type('Bedrag | €');
    await page.keyboard.press('Tab');
    await page.keyboard.type('regel 1');
    await page.keyboard.press('Enter');
    await page.keyboard.type('regel 2');
    await page.keyboard.press('Tab');
    await page.click('#tab-table');
    await page.click('[data-cmd=alignRight]');
    await page.keyboard.type('10');
    await page.keyboard.press('Tab'); // laatste cel: nieuwe rij
    await page.keyboard.type('Nieuw');
    assert.equal(await md(), 'Vooraf\n\n| Naam | Bedrag \\| € |\n| --- | ---: |\n| regel 1<br>regel 2 | 10 |\n| Nieuw |  |');
    await page.click('[data-cmd=colAfter]');
    await page.click('[data-cmd=rowDelete]');
    assert.match(await md(), /\| Naam \| {2}\| Bedrag \\\| € \|\n\| --- \| --- \| ---: \|\n\| regel 1<br>regel 2 \| {2}\| 10 \|$/);
    await page.click('[data-cmd=tableDelete]');
    assert.equal(await md(), 'Vooraf');
    assert.equal(await page.isVisible('#tab-table'), false);
    assert.equal(await page.getAttribute('#tab-start', 'aria-selected'), 'true');
});

test('schakelen naar Markdown en terug: dezelfde plek, en ongedaan maken blijft werken', async () => {
    const lang = Array.from({ length: 80 }, (_, i) => `## Kop ${i}\n\nTekst ${i}`).join('\n\n');
    await load(lang);
    await select('Tekst 60', { end: true });
    await page.keyboard.press('Control+e');
    assert.equal(await page.isVisible('#markdown-editor'), true);
    assert.equal(await page.isVisible('#content'), false);
    assert.equal(await page.evaluate(() => markdownEditor.value.slice(markdownEditor.selectionStart).split('\n')[0]), 'Tekst 60');
    assert.ok(await page.evaluate(() => markdownEditor.scrollTop) > 500);
    await page.keyboard.type('**Nieuw** ');
    await page.click('#view-switch [data-view=visual]');
    assert.equal(await page.locator(`${V} strong`).textContent(), 'Nieuw');
    assert.equal(await page.evaluate(() => VisualEditor.state.selection.$from.parent.textContent), 'Nieuw Tekst 60');
    assert.equal(await md(), lang.replace('Tekst 60', '**Nieuw** Tekst 60'));
    await page.keyboard.press('Control+z');
    assert.equal(await md(), lang);
    await page.click('#tab-view');
    await page.click('#view-split');
    assert.equal(await page.isVisible('#content h2 >> nth=0'), true);
    await page.fill('#markdown-editor', '# Alleen dit');
    assert.equal(await page.locator('#content h1').textContent(), 'Alleen dit');
    await page.click('#view-visual');
    assert.equal(await page.locator(`${V} h1`).textContent(), 'Alleen dit');
});

test('het lint werkt ook in de Markdown-weergave', async () => {
    await load('een twee');
    await page.keyboard.press('Control+e');
    await page.evaluate(() => markdownEditor.setSelectionRange(4, 8));
    await cmd('bold');
    assert.equal(await md(), 'een **twee**');
    await cmd('bold');
    assert.equal(await md(), 'een twee');
    await cmd('h2');
    assert.equal(await md(), '## een twee');
    await cmd('paragraph');
    await cmd('task');
    assert.equal(await md(), '- [ ] een twee');
    await cmd('ordered');
    assert.equal(await md(), '1. een twee');
    await cmd('ordered');
    await cmd('rule');
    assert.equal(await md(), 'een twee\n\n---\n');
    await page.keyboard.press('Control+z');
    assert.equal(await md(), 'een twee');
});

test('koppeling, afbeelding en voetnoot', async () => {
    await load('Zie de site.');
    await select('site');
    await page.keyboard.press('Control+k');
    await page.fill('#link-href', 'javascript:alert(1)');
    await page.keyboard.press('Enter');
    assert.equal(await page.isVisible('#link-dialog'), true);
    await page.fill('#link-href', 'www.voorbeeld.nl');
    await page.keyboard.press('Enter');
    assert.equal(await md(), 'Zie de [site](https://www.voorbeeld.nl).');
    await select('site', { end: true });
    await page.keyboard.press('Control+k');
    assert.equal(await page.inputValue('#link-text'), 'site');
    await page.click('#link-remove');
    assert.equal(await md(), 'Zie de site.');
    await page.keyboard.press('End');
    await page.waitForTimeout(150);
    await cmd('footnote');
    await page.keyboard.type('De uitleg');
    assert.equal(await md(), 'Zie de site.[^1]\n\n[^1]: De uitleg');
    await select('Zie');
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(150);
    await cmd('image');
    await page.setInputFiles('#image-input', { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
    await page.waitForFunction(() => document.getElementById('image-name').textContent === 'logo.png');
    await page.fill('#image-alt', 'Ons logo');
    await page.click('#image-form [type=submit]');
    assert.equal(await md(), `![Ons logo][img-1]Zie de site.[^1]\n\n[^1]: De uitleg\n\n[img-1]: data:image/png;base64,${PNG}\n`);
    await page.keyboard.press('Control+z');
    assert.doesNotMatch(await md(), /base64/);
});

const paste = (data) => page.evaluate((d) => {
    const dt = new DataTransfer();
    for (const [type, text] of Object.entries(d)) dt.setData(type, text);
    VisualEditor.view.dom.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
}, data);

test('plakken: Markdown, webtekst, Word-lijst en gevaarlijke inhoud', async () => {
    await page.click('#new-file');
    await paste({ 'text/plain': '# Kop\n\n- een\n- twee' });
    assert.equal(await md(), '# Kop\n\n- een\n- twee');
    await load('');
    await paste({ 'text/html': '<h2>Titel</h2><p style="color:red">Rood <b>vet</b> <span style="font-weight:700">ook</span><script>alert(1)</script></p><p><a href="javascript:alert(1)">x</a><img src="x" onerror="alert(1)"></p>' });
    assert.match(await md(), /^## Titel\n\nRood \*\*vet\*\* \*\*ook\*\*\n\nx/);
    assert.equal(await page.locator(`${V} [onerror], ${V} script, ${V} a`).count(), 0);
    await load('');
    const p = (n, mark, text) => `<p class=MsoListParagraph style='mso-list:l0 level${n} lfo1'><span style='mso-list:Ignore'>${mark}<span>&nbsp;&nbsp;</span></span>${text}</p>`;
    await paste({ 'text/html': `<p>Vooraf</p>${p(1, '·', 'een')}${p(2, 'o', 'onder')}${p(1, '·', 'twee')}<p>Tussen</p>${p(1, '1.', 'eerst')}${p(1, '2.', 'dan')}` });
    assert.equal(await md(), 'Vooraf\n\n- een\n  - onder\n- twee\n\nTussen\n\n1. eerst\n2. dan');
});

test('werkinstructie uit de Informatiemanagement-app: kenmerken van stappen blijven bij de stap', async () => {
    const bron = '# Inkoop\n\n[//]: # (proces:p1 stand:abc)\n\nInleiding\n\n## 1. Aanvraag\n[//]: # (stap:s1)\n- **Fase:** Start\n- **Rol:** Inkoper\n\nVul het *formulier* in.\n\n## 2. Controle\n[//]: # (stap:s2)\n- **Fase:** Midden\n\nKijk na.\n';
    await load(bron);
    assert.equal(await md(), bron);
    await select('Controle', { end: true });
    await page.keyboard.type(' vooraf');
    await select('Midden', { end: true });
    await page.keyboard.type(' 2');
    await select('Kijk na', { end: true });
    await page.keyboard.type(' en teken');
    assert.equal(await md(), bron.replace('Controle', 'Controle vooraf').replace('Midden', 'Midden 2').replace('Kijk na', 'Kijk na en teken').replace('(stap:s2)\n- **', '(stap:s2)\n\n- **'));
});

test('groot document: typen blijft vlot', async () => {
    const tekst = Array.from({ length: 1500 }, (_, i) => `## Kop ${i}\n\nEen alinea met **vet** en [een link](https://voorbeeld.nl/${i}).\n\n- een\n- twee`).join('\n\n');
    await load(`${tekst}\n\n![x][img-1]\n\n[img-1]: data:image/png;base64,${PNG}`);
    const ms = await page.evaluate(() => {
        const { view } = VisualEditor;
        view.dispatch(view.state.tr.insertText('a', 3));
        const start = performance.now();
        for (let i = 0; i < 10; i++) view.dispatch(view.state.tr.insertText('a', 3));
        return (performance.now() - start) / 10;
    });
    assert.ok(ms < 100, `${Math.round(ms)} ms per toets`);
    if (process.env.TOON) console.log(`${ms} ms per toets`);
});

test('kopiëren uit het document geeft Markdown als platte tekst', async () => {
    await load('# Kop\n\nMet **vet**.');
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Control+c');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '# Kop\n\nMet **vet**.');
});

test('menu Bestand: heen en terug, tabbladen met het toetsenbord', async () => {
    assert.equal(await page.isDisabled('#tab-start'), true);
    await page.click('#new-file');
    assert.equal(await page.isVisible('#ribbon'), true);
    await page.click('#tab-file');
    assert.equal(await page.isVisible('#backstage'), true);
    assert.equal(await page.isVisible('#workspace'), false);
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'tab-start');
    await page.click('#tab-file');
    await page.keyboard.press('Escape');
    assert.equal(await page.isVisible(V), true);
    await page.click('#lang-toggle');
    assert.equal(await page.textContent('#tab-insert'), 'Insert');
});

test('[^9] typen in de tekst van een koppeling wordt geen voetnoot', async () => {
    await load('Zie [het document](https://voorbeeld.nl).');
    const zichtbaar = await page.evaluate(() => {
        const { view } = VisualEditor;
        view.dispatch(view.state.tr.insertText('[^9]', 8));
        const voor = view.state.doc.textContent;
        showEditor(markdownEditor.value, 'x.md');
        return [voor, VisualEditor.state.doc.textContent];
    });
    assert.match(zichtbaar[0], /\[\^9\]/);
    assert.equal(zichtbaar[1], zichtbaar[0]);
});

test('willekeurig bewerken: wat je ziet komt na opslaan en openen precies terug', async () => {
    const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
    const problems = await page.evaluate(([bron, bron2]) => {
        let seed = 7;
        const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
        // Wat zichtbaar is, zonder lege alinea's en losse spaties
        const zie = () => {
            const uit = [];
            VisualEditor.state.doc.descendants((n, pos, ouder) => {
                if (!n.isTextblock) { if (!n.isInline && n.type.name !== 'list_item') uit.push(n.type.name); return true; }
                let s = '';
                n.forEach((c) => { s += c.isText ? c.text : c.type.name === 'hard_break' ? '\n' : `<${c.type.name}>`; });
                s = s.replace(/\s+/g, ' ').trim();
                if (s || ouder.type.name.startsWith('table')) uit.push(`${n.type.name}${n.attrs.level || ''}:${s}`);
                return false;
            });
            return uit.join('\n');
        };
        const doen = ['bold', 'italic', 'strike', 'code', 'h1', 'h3', 'paragraph', 'bullet', 'ordered', 'task', 'indent', 'outdent', 'quote', 'codeblock', 'rowAfter', 'colAfter', 'rowDelete', 'clear', 'undo'];
        const tekst = ['*', '_', '# ', '- ', '1. ', 'woord', ' ', '|', '`', '[x](y)', '<b>', '\\', '&amp;', '~~', '>', 'https://a.nl/b_c_d', '[^9]', '![', '---', '+', '==='];
        const fouten = [];
        for (let ronde = 0; ronde < 150; ronde++) {
            showEditor(ronde % 2 ? bron : bron2, 'x.md');
            const gedaan = [];
            for (let i = 0; i < 6; i++) {
                const { view } = VisualEditor;
                const max = view.state.doc.content.size;
                const a = rnd(max);
                const b = Math.min(max, a + (rnd(3) ? 0 : rnd(60)));
                view.dispatch(view.state.tr.setSelection(PM.TextSelection.between(view.state.doc.resolve(a), view.state.doc.resolve(b))));
                if (rnd(2)) { const c = doen[rnd(doen.length)]; gedaan.push(c); VisualEditor.run(c); } else if (rnd(5)) { const s = tekst[rnd(tekst.length)]; gedaan.push(JSON.stringify(s)); view.dispatch(view.state.tr.insertText(s)); } else { gedaan.push('weg'); view.dispatch(view.state.tr.deleteSelection()); }
                view.state.doc.check();
            }
            const voor = zie();
            const text = markdownEditor.value;
            showEditor(text, 'x.md');
            const na = zie();
            if (voor !== na) {
                const [x, y] = [voor.split('\n'), na.split('\n')];
                const k = x.findIndex((r, j) => r !== y[j]);
                fouten.push({ ronde, gedaan: gedaan.join(' '), voor: x.slice(k, k + 3), na: y.slice(k, k + 3) });
            }
        }
        return fouten;
    }, [LASTIG, readme]);
    assert.deepEqual(problems, []);
});
