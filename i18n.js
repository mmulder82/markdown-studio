/*
 * Vertalingen (Nederlands / English).
 *
 * In de HTML:  data-i18n="sleutel"             -> textContent
 *              data-i18n-html="sleutel"        -> innerHTML (alleen voor eigen teksten met <br>)
 *              data-i18n-title="sleutel"       -> title-attribuut
 *              data-i18n-placeholder="sleutel" -> placeholder
 * In JS:       t('sleutel', { variabele: waarde })
 */
(function (global) {
    'use strict';

    const APP_NAME = 'Markdown Studio';

    const STRINGS = {
        nl: {
            'app.name': APP_NAME,
            'lang.switch': 'EN',
            'lang.switchTitle': 'Switch to English',
            'theme.toggle': 'Donkere modus aan/uit',

            'sidebar.new': 'Nieuw bestand',
            'sidebar.open': 'Open MD-bestand',
            'sidebar.importWord': 'Word of PDF importeren',
            'sidebar.importWordTitle': 'Zet een Word-document (.docx) of een PDF om naar Markdown',
            'sidebar.includeImages': 'Afbeeldingen meenemen',
            'sidebar.includeImagesHint': 'Bewaart afbeeldingen uit Word in het .md-bestand (veel groter). Bij een PDF komt alleen de beschrijving mee. "Kopiëren" voor een AI-chat laat afbeeldingen altijd weg.',
            'sidebar.recent': 'Recent geopend',
            'sidebar.recentEmpty': 'Nog geen bestanden geopend',

            'toolbar.copy': 'Kopiëren',
            'toolbar.copyTitle': 'Kopieer de Markdown, bijvoorbeeld om in een AI-chat te plakken',
            'toolbar.copied': 'Gekopieerd!',
            'toolbar.viewTitle': 'Weergave wisselen (Cmd/Ctrl+E)',
            'toolbar.view.editor': 'Editor',
            'toolbar.view.preview': 'Voorbeeld',
            'toolbar.view.split': 'Naast elkaar',
            'toolbar.save': 'Opslaan',
            'toolbar.saveTitle': 'Opslaan (Cmd/Ctrl+S)',
            'toolbar.saved': 'Opgeslagen!',
            'toolbar.returnBack': 'Terugzetten',
            'toolbar.returnBackTitle': 'Zet deze Markdown terug als nieuwe bijlage in de Informatiemanagement-tool',
            'link.sending': 'Bezig…',
            'toolbar.saveBack': 'Opslaan en terug',
            'toolbar.saveBackTitle': 'Schrijf de wijzigingen terug naar hetzelfde bestand in de Informatiemanagement-tool en ga terug (Cmd/Ctrl+S)',
            'link.saved': 'Opgeslagen in de Informatiemanagement-tool: {name}',
            'link.done': 'Teruggezet als bijlage: {name}',
            'link.error': 'Terugzetten is niet gelukt: {error}',
            'link.noReply': 'De Informatiemanagement-tool reageert niet. Is het tabblad waar je vandaan kwam nog open?',
            'link.waiting': 'Wachten op het document uit de Informatiemanagement-tool…',

            'drop.title': 'Sleep een .md-, Word- of PDF-bestand hierheen',
            'drop.text': 'Word-documenten (.docx) en PDF\'s worden omgezet naar Markdown, zodat AI ze makkelijk kan lezen.<br>Dat gebeurt in je eigen browser: het document wordt nergens naartoe gestuurd.',
            'editor.placeholder': 'Begin met typen... Gebruik Markdown-syntax voor opmaak.',
            'file.untitled': 'Naamloos.md',
            'picker.markdown': 'Markdown-bestanden',

            'alert.recentReopen': 'Vanwege de beveiliging van je browser moet je het bestand opnieuw selecteren. Gebruik "Open MD-bestand" en ga naar: {path}',
            'alert.wrongType': 'Selecteer een .md-, .markdown-, Word- (.docx) of PDF-bestand.',
            'alert.readError': 'Fout bij het lezen van het bestand.',

            'word.converting': '"{name}" wordt omgezet…',
            'word.converted': 'Omgezet uit Word: {chars} tekens. Kopieer of sla op als .md.',
            'word.convertedImages': 'Omgezet uit Word: {chars} tekens tekst en {images} afbeelding(en), samen {size}.',
            'word.imageLabel': 'afbeelding',
            'word.imagesHeading': 'Afbeeldingen (ingebed)',
            'word.error.libs': 'De conversiebibliotheek kon niet worden geladen. Staat de map lib naast index.html?',
            'word.error.docFormat': 'Het oude .doc-formaat wordt niet ondersteund. Open het bestand in Word en sla het op als .docx.',
            'word.error.invalid': 'Dit bestand kon niet worden gelezen. Is het een geldig .docx-bestand zonder wachtwoord?',
            'word.error.generic': 'Omzetten mislukt.',
            'copy.withoutImages': 'Gekopieerd zonder afbeeldingen: een AI-chat kan ingebedde afbeeldingen niet lezen. Opslaan bewaart ze wel.',

            'pdf.progress': '"{name}" wordt omgezet… pagina {page} van {pages}',
            'pdf.converted': 'Omgezet uit PDF: {chars} tekens, {pages} pagina(\'s). Koppen, lijsten en tabellen zijn afgeleid uit de opmaak; kijk ze even na.',
            'pdf.convertedTagged': 'Omgezet uit PDF: {chars} tekens, {pages} pagina(\'s). Deze PDF is toegankelijk gemaakt, dus koppen, lijsten en tabellen komen uit het document zelf.',
            'pdf.emptyPages': '{n} pagina(\'s) zonder tekst (een scan?) overgeslagen.',
            'pdf.error.libs': 'De PDF-bibliotheek kon niet worden geladen. Staat de map lib naast index.html?',
            'pdf.error.password': 'Deze PDF is beveiligd met een wachtwoord. Bewaar hem zonder wachtwoord en probeer het opnieuw.',
            'pdf.error.invalid': 'Dit bestand kon niet worden gelezen. Is het een geldige PDF?',
            'pdf.error.noText': 'Deze PDF bevat geen tekst, alleen afbeeldingen (waarschijnlijk een scan). Omzetten kan alleen bij een PDF met echte tekst.',
            'pdf.error.generic': 'Omzetten mislukt.',

            'date.justNow': 'Zojuist',
            'date.minutes': '{n} min geleden',
            'date.hours': '{n} uur geleden',
            'date.days': '{n} dagen geleden',

            'newDoc': `# Nieuw document

Welkom! Begin hier met schrijven...

## Voorbeelden

### Opmaak
- **Vetgedrukte tekst**
- *Cursieve tekst*
- ~~Doorgestreepte tekst~~

### Code
Inline code: \`const x = 5;\`

Codeblok:
\`\`\`javascript
function hallo() {
    console.log("Hallo!");
}
\`\`\`

### Links
[Klik hier](https://example.com)

### Afbeeldingen
![Alt-tekst](afbeelding-url.jpg)
`,
        },

        en: {
            'app.name': APP_NAME,
            'lang.switch': 'NL',
            'lang.switchTitle': 'Schakel naar Nederlands',
            'theme.toggle': 'Toggle dark mode',

            'sidebar.new': 'New file',
            'sidebar.open': 'Open MD file',
            'sidebar.importWord': 'Import Word or PDF',
            'sidebar.importWordTitle': 'Convert a Word document (.docx) or a PDF to Markdown',
            'sidebar.includeImages': 'Include images',
            'sidebar.includeImagesHint': 'Keeps images from Word in the .md file (much larger). For a PDF only the description is kept. "Copy" for an AI chat always leaves images out.',
            'sidebar.recent': 'Recently opened',
            'sidebar.recentEmpty': 'No files opened yet',

            'toolbar.copy': 'Copy',
            'toolbar.copyTitle': 'Copy the Markdown, for example to paste into an AI chat',
            'toolbar.copied': 'Copied!',
            'toolbar.viewTitle': 'Toggle view (Cmd/Ctrl+E)',
            'toolbar.view.editor': 'Editor',
            'toolbar.view.preview': 'Preview',
            'toolbar.view.split': 'Split',
            'toolbar.save': 'Save',
            'toolbar.saveTitle': 'Save (Cmd/Ctrl+S)',
            'toolbar.saved': 'Saved!',
            'toolbar.returnBack': 'Send back',
            'toolbar.returnBackTitle': 'Send this Markdown back as a new attachment in the Informatiemanagement tool',
            'link.sending': 'Working…',
            'toolbar.saveBack': 'Save and return',
            'toolbar.saveBackTitle': 'Write the changes back to the same file in the Informatiemanagement tool and return (Cmd/Ctrl+S)',
            'link.saved': 'Saved in the Informatiemanagement tool: {name}',
            'link.done': 'Sent back as attachment: {name}',
            'link.error': 'Sending back failed: {error}',
            'link.noReply': 'The Informatiemanagement tool is not responding. Is the tab you came from still open?',
            'link.waiting': 'Waiting for the document from the Informatiemanagement tool…',

            'drop.title': 'Drop a .md, Word or PDF file here',
            'drop.text': 'Word documents (.docx) and PDFs are converted to Markdown, so AI can read them easily.<br>This happens in your own browser: the document is never sent anywhere.',
            'editor.placeholder': 'Start typing... Use Markdown syntax for formatting.',
            'file.untitled': 'Untitled.md',
            'picker.markdown': 'Markdown files',

            'alert.recentReopen': 'For browser security reasons you need to select the file again. Use "Open MD file" and go to: {path}',
            'alert.wrongType': 'Please select a .md, .markdown, Word (.docx) or PDF file.',
            'alert.readError': 'Error reading the file.',

            'word.converting': 'Converting "{name}"…',
            'word.converted': 'Converted from Word: {chars} characters. Copy it or save as .md.',
            'word.convertedImages': 'Converted from Word: {chars} characters of text and {images} image(s), {size} in total.',
            'word.imageLabel': 'image',
            'word.imagesHeading': 'Embedded images',
            'word.error.libs': 'The conversion library could not be loaded. Is the lib folder next to index.html?',
            'word.error.docFormat': 'The old .doc format is not supported. Open the file in Word and save it as .docx.',
            'word.error.invalid': 'This file could not be read. Is it a valid .docx file without a password?',
            'word.error.generic': 'Conversion failed.',
            'copy.withoutImages': 'Copied without images: an AI chat cannot read embedded images. Saving keeps them.',

            'pdf.progress': 'Converting "{name}"… page {page} of {pages}',
            'pdf.converted': 'Converted from PDF: {chars} characters, {pages} page(s). Headings, lists and tables were derived from the layout; please check them.',
            'pdf.convertedTagged': 'Converted from PDF: {chars} characters, {pages} page(s). This PDF is accessible (tagged), so headings, lists and tables come from the document itself.',
            'pdf.emptyPages': '{n} page(s) without text (scanned?) skipped.',
            'pdf.error.libs': 'The PDF library could not be loaded. Is the lib folder next to index.html?',
            'pdf.error.password': 'This PDF is protected with a password. Save it without a password and try again.',
            'pdf.error.invalid': 'This file could not be read. Is it a valid PDF?',
            'pdf.error.noText': 'This PDF contains no text, only images (probably a scan). Only PDFs with real text can be converted.',
            'pdf.error.generic': 'Conversion failed.',

            'date.justNow': 'Just now',
            'date.minutes': '{n} min ago',
            'date.hours': '{n} hours ago',
            'date.days': '{n} days ago',

            'newDoc': `# New document

Welcome! Start writing here...

## Examples

### Formatting
- **Bold text**
- *Italic text*
- ~~Strikethrough text~~

### Code
Inline code: \`const x = 5;\`

Code block:
\`\`\`javascript
function hello() {
    console.log("Hello!");
}
\`\`\`

### Links
[Click here](https://example.com)

### Images
![Alt text](image-url.jpg)
`,
        },
    };

    const LOCALES = { nl: 'nl-NL', en: 'en-GB' };

    function detectLanguage() {
        let saved = null;
        try { saved = localStorage.getItem('lang'); } catch (e) { /* geen opslag beschikbaar */ }
        if (saved && STRINGS[saved]) return saved;
        const langs = navigator.languages || [navigator.language || 'en'];
        return langs.some((l) => /^nl\b/i.test(l)) ? 'nl' : 'en';
    }

    let lang = detectLanguage();

    function t(key, vars) {
        let s = (STRINGS[lang] && STRINGS[lang][key]) ?? STRINGS.en[key] ?? key;
        if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
        return s;
    }

    function applyTranslations(root = document) {
        document.documentElement.lang = lang;
        root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
        root.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
        root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
        root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    }

    function setLanguage(newLang) {
        if (!STRINGS[newLang]) return;
        lang = newLang;
        try { localStorage.setItem('lang', lang); } catch (e) { /* geen opslag beschikbaar */ }
        applyTranslations();
        document.dispatchEvent(new CustomEvent('languagechange', { detail: { lang } }));
    }

    global.I18n = {
        t,
        applyTranslations,
        setLanguage,
        get lang() { return lang; },
        get locale() { return LOCALES[lang]; },
        languages: Object.keys(STRINGS),
    };
    global.t = t;
})(window);
