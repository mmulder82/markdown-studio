// Draai met:  node --test "tests/*.test.cjs"   (heeft Playwright met Chromium nodig)
// Exporteren naar Word en afdrukken. Het Word-bestand lezen we terug met de import van de app zelf.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const serve = require('./server.cjs');

let server, browser;
before(async () => { server = await serve(); browser = await chromium.launch(); });
after(async () => { await browser.close(); server.close(); });

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const MD = `# Voortgang & plan

Tekst met **vet**, *schuin*, \`a < b && c\` en [een link](https://example.org/a?b=1&c=2).[^1]

## Acties

1. Eerste
2. Tweede
   - Onder tweede

Tussentekst

1. Opnieuw één

- [x] Klaar
- [ ] Nog doen

| Naam | Bedrag |
| --- | ---: |
| Zaaksysteem | € 10 |

> Een citaat

\`\`\`
regel 1 &amp;
  regel 2
\`\`\`

![Logo](data:image/png;base64,${PNG})
![Buiten](https://example.org/x.png)

[^1]: De voetnoot.
`;

async function open(options = {}) {
  const page = await (await browser.newContext({ locale: 'nl-NL', ...options })).newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) page.errors.push(m.text()); });
  page.on('request', (r) => { if (/example\.org/.test(r.url())) page.errors.push(`verzoek naar ${r.url()}`); });
  page.on('response', (r) => { if (r.status() >= 400 && !/afbeelding-url/.test(r.url())) page.errors.push(r.url()); });
  await page.addInitScript(() => { delete window.showSaveFilePicker; });
  await page.goto(server.url);
  return page;
}

async function exportWord(page, md) {
  await page.fill('#markdown-editor', md);
  await page.click('#save-as');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save-as-word')]);
  return { name: download.suggestedFilename(), bytes: fs.readFileSync(await download.path()) };
}

test('naar Word: alles uit de Markdown komt terug bij het inlezen', async () => {
  const page = await open();
  await page.click('#new-file');
  const { name, bytes } = await exportWord(page, MD);
  assert.match(name, /\.docx$/);
  // Het document zelf blijft Markdown en blijft als niet opgeslagen gemarkeerd
  assert.equal(await page.isVisible('#unsaved'), true);
  await page.context().close();

  const p2 = await open();
  await p2.setInputFiles('#file-input', { name, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: bytes });
  await p2.waitForFunction(() => /Voortgang/.test(document.getElementById('markdown-editor').value));
  const back = await p2.inputValue('#markdown-editor');
  if (process.env.TOON) { console.log(back); fs.writeFileSync('/tmp/w/uit.docx', bytes); }
  for (const re of [/^# Voortgang & plan$/m, /\*\*vet\*\*/, /[*_]schuin[*_]/, /a < b && c/, /\[een link\]\(https:\/\/example\.org\/a\?b=1&c=2\)/,
    /^## Acties$/m, /^1\.\s+Eerste$/m, /^2\.\s+Tweede$/m, /^\s+[-*]\s+Onder tweede$/m, /^1\.\s+Opnieuw één$/m, /☑ Klaar/, /☐ Nog doen/,
    /\| Naam \| Bedrag \|/, /\| Zaaksysteem \| € 10 \|/, /Een citaat/, /regel 1 &amp;/, /De voetnoot/, /\[afbeelding: Buiten\]/]) assert.match(back, re);
  assert.deepEqual(p2.errors, []);
  await p2.context().close();
});

test('naar Word: leeg document en vreemde tekens geven geen kapot bestand', async () => {
  const page = await open();
  await page.click('#new-file');
  const { bytes } = await exportWord(page, 'a\u0001b\u000bc [x](javascript:alert(1)) <b>html</b>');
  assert.equal(bytes.subarray(0, 2).toString(), 'PK');
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test('menu Opslaan als: met het toetsenbord te bedienen', async () => {
  const page = await open();
  await page.click('#new-file');
  await page.focus('#save-as');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'save-as-md');
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'save-as-print');
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#save-menu'), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'save-as');
  await page.context().close();
});

test('afdrukken: alleen het document, ook lang en in donker', async () => {
  const page = await open({ colorScheme: 'dark' });
  await page.click('#new-file');
  await page.fill('#markdown-editor', `# Titel\n\n${'Een alinea met tekst.\n\n'.repeat(120)}Slot`);
  const pdf = await page.pdf({ preferCSSPageSize: true });
  if (process.env.TOON) fs.writeFileSync('/tmp/w/print.pdf', pdf);
  assert.ok((pdf.toString('latin1').match(/\/Type \/Page\b/g) || []).length >= 3, 'loopt door over meer pagina\'s');
  await page.emulateMedia({ media: 'print' });
  for (const s of ['.toolbar', '.sidebar', '#markdown-editor']) assert.equal(await page.isVisible(s), false, s);
  assert.equal(await page.isVisible('.markdown-content h1'), true);
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(255, 255, 255)');
  await page.context().close();
});

test('regeleinde in een tabelcel en opmerkingen: goed in het voorbeeld en in Word', async () => {
  const page = await open();
  await page.click('#new-file');
  const md = `| Risico | Maatregel |\n| --- | --- |\n| **Datalekken**<br>*Het lekken* | **a)** Eén<br/>Twee<BR> **b)** Drie |\n\nTekst <!-- stil --> verder <b onclick="x()">vet</b>\n\n<!-- Afbeeldingen (ingebed) -->\n[img1]: data:image/png;base64,${PNG}\n`;
  await page.fill('#markdown-editor', md);
  await page.waitForSelector('.markdown-content td br', { state: 'attached' });
  const text = await page.innerText('.markdown-content');
  assert.equal(await page.locator('.markdown-content td br').count(), 3);
  assert.doesNotMatch(text, /<br|<!--|ingebed|stil/i);
  assert.match(text, /Datalekken\nHet lekken/);
  // Andere HTML blijft gewone tekst
  assert.match(text, /<b onclick="x\(\)">vet<\/b>/);
  assert.equal(await page.locator('.markdown-content b').count(), 0);

  const { bytes } = await exportWord(page, md);
  await page.context().close();
  const p2 = await open();
  await p2.setInputFiles('#file-input', { name: 'x.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: bytes });
  await p2.waitForFunction(() => /Datalekken/.test(document.getElementById('markdown-editor').value));
  const back = await p2.inputValue('#markdown-editor');
  assert.match(back, /\*\*Datalekken\*\*<br>\*Het lekken\*/);
  assert.match(back, /Eén<br>Twee<br> ?\*\*b\)\*\* Drie/);
  assert.doesNotMatch(back, /ingebed|stil/);
  await p2.context().close();
});
