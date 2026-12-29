/*
 * Vertalingen (Nederlands / English).
 *
 * In de HTML:  data-i18n="sleutel"             -> textContent
 *              data-i18n-html="sleutel"        -> innerHTML (alleen voor eigen teksten met <br>)
 *              data-i18n-title="sleutel"       -> title-attribuut
 *              data-i18n-placeholder="sleutel" -> placeholder
 *              data-i18n-label="sleutel"       -> aria-label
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
            'toolbar.returnBackTitle': 'Zet deze Markdown terug als nieuwe bijlage in de Informatiemanagement-app',
            'link.sending': 'Bezig…',
            'toolbar.saveBack': 'Opslaan en terug',
            'toolbar.saveBackTitle': 'Schrijf de wijzigingen terug naar hetzelfde bestand in de Informatiemanagement-app en ga terug (Cmd/Ctrl+S)',
            'link.saved': 'Opgeslagen in de Informatiemanagement-app: {name}',
            'link.done': 'Teruggezet als bijlage: {name}',
            'link.error': 'Terugzetten is niet gelukt: {error}',
            'link.noReply': 'De Informatiemanagement-app reageert niet. Is het tabblad waar je vandaan kwam nog open?',
            'link.waiting': 'Wachten op het document uit de Informatiemanagement-app…',

            'toolbar.unsaved': 'Niet opgeslagen',
            'toolbar.saveAs': 'Opslaan als…',
            'toolbar.saveAsTitle': 'Opslaan als nieuw bestand (Cmd/Ctrl+Shift+S)',
            'saveAs.md': 'Markdown-bestand',
            'saveAs.word': 'Word-document',
            'saveAs.print': 'Afdrukken of PDF',
            'saveAs.done': 'Opgeslagen als {name}. Je werkt verder in het Markdown-bestand.',
            'saveAs.wordFailed': 'Het Word-document kon niet worden gemaakt.',
            'save.downloaded': '"{name}" staat bij je downloads.',
            'saveFailed.title': 'Opslaan is niet gelukt',
            'saveFailed.text': '"{name}" kan niet worden bijgewerkt. Misschien heb je geen toestemming gegeven, of is het bestand alleen-lezen. Je wijzigingen staan nog in dit venster. Sla ze op als nieuw bestand.',
            'changed.title': 'Het bestand is intussen gewijzigd',
            'changed.text': '"{name}" is na het openen door iemand anders of een ander programma gewijzigd. Overschrijf je het, dan gaan die wijzigingen verloren.',
            'changed.go': 'Overschrijven',

            'remote.text': 'Er staan afbeeldingen van internet in. Haal je ze op, dan kan die website dat zien.',
            'remote.show': 'Afbeeldingen ophalen',

            'recent.denied': 'Zonder toestemming kan "{name}" niet worden geopend.',
            'recent.missing': '"{name}" is niet meer gevonden. Misschien is het verplaatst of verwijderd.',

            'dialog.cancel': 'Annuleren',
            'discard.title': 'Wijzigingen niet opgeslagen',
            'discard.text': '"{name}" is nog niet opgeslagen. Ga je door, dan ben je de wijzigingen kwijt.',
            'discard.stay': 'Terug naar het document',
            'discard.go': 'Doorgaan zonder opslaan',

            'anon.button': 'Anonimiseren',
            'anon.buttonTitle': 'Zoek persoonsgegevens en vervang ze, bijvoorbeeld vóór je de tekst in een AI-chat plakt',
            'anon.title': 'Anonimiseren',
            'anon.intro': 'De gemarkeerde gegevens worden vervangen. Kijk de tekst zelf na: automatisch herkennen mist altijd iets, vooral namen. Selecteer een gemist woord in de tekst om het toe te voegen.',
            'anon.addPlaceholder': 'Zelf een woord of naam toevoegen',
            'anon.add': 'Toevoegen',
            'anon.previewLabel': 'Tekst met de gevonden gegevens gemarkeerd',
            'anon.empty': 'Niets gevonden. Kijk de tekst toch even na en voeg zelf toe wat eruit moet.',
            'anon.count': '{on} van {all} gegevens worden vervangen',
            'anon.also': 'ook: {variants}',
            'anon.times': '{n}×',
            'anon.remove': 'Verwijder uit de lijst',
            'anon.termMissing': '"{term}" staat niet in de tekst.',
            'anon.termTaken': '"{term}" staat al in de lijst.',
            'anon.copy': 'Kopieer geanonimiseerd',
            'anon.copied': 'Geanonimiseerde tekst gekopieerd. Je document is niet veranderd.',
            'anon.open': 'Open als kopie',
            'anon.openTitle': 'Open de geanonimiseerde tekst als nieuw document. Het origineel blijft zoals het is.',
            'anon.opened': 'Dit is een geanonimiseerde kopie, zonder afbeeldingen. Het origineel is niet veranderd.',
            'anon.suffix': 'anoniem',
            'anon.copyHint': 'Gekopieerd. Let op: er staan mogelijk persoonsgegevens in ({n}). Haal ze weg met Anonimiseren.',
            'anon.type.person': 'Namen', 'anon.type.email': 'E-mailadressen', 'anon.type.phone': 'Telefoonnummers',
            'anon.type.bsn': 'Burgerservicenummers', 'anon.type.iban': 'Rekeningnummers', 'anon.type.address': 'Adressen',
            'anon.type.birthdate': 'Geboortedatums', 'anon.type.custom': 'Zelf toegevoegd',
            'anon.ph.person': 'PERSOON', 'anon.ph.email': 'E-MAIL', 'anon.ph.phone': 'TELEFOON', 'anon.ph.bsn': 'BSN',
            'anon.ph.iban': 'REKENING', 'anon.ph.address': 'ADRES', 'anon.ph.birthdate': 'GEBOORTEDATUM', 'anon.ph.custom': 'WEGGELATEN',

            'drop.title': 'Sleep een .md-, Word- of PDF-bestand hierheen',
            'drop.text': 'Word-documenten (.docx) en PDF\'s worden omgezet naar Markdown, zodat AI ze makkelijk kan lezen.<br>Dat gebeurt in je eigen browser: het document wordt nergens naartoe gestuurd.',
            'editor.placeholder': 'Begin met typen... Gebruik Markdown-syntax voor opmaak.',
            'file.untitled': 'Naamloos.md',
            'picker.markdown': 'Markdown-bestanden',
            'picker.documents': 'Word-documenten en PDF\'s',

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
            'pdf.error.noText': 'Deze PDF bevat geen tekst, alleen afbeeldingen (waarschijnlijk een scan). Open de PDF eerst in PDF & Beeld Studio en klik op Herken tekst.',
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
            'toolbar.returnBackTitle': 'Send this Markdown back as a new attachment in the Informatiemanagement app',
            'link.sending': 'Working…',
            'toolbar.saveBack': 'Save and return',
            'toolbar.saveBackTitle': 'Write the changes back to the same file in the Informatiemanagement app and return (Cmd/Ctrl+S)',
            'link.saved': 'Saved in the Informatiemanagement app: {name}',
            'link.done': 'Sent back as attachment: {name}',
            'link.error': 'Sending back failed: {error}',
            'link.noReply': 'The Informatiemanagement app is not responding. Is the tab you came from still open?',
            'link.waiting': 'Waiting for the document from the Informatiemanagement app…',

            'toolbar.unsaved': 'Not saved',
            'toolbar.saveAs': 'Save as…',
            'toolbar.saveAsTitle': 'Save as a new file (Cmd/Ctrl+Shift+S)',
            'saveAs.md': 'Markdown file',
            'saveAs.word': 'Word document',
            'saveAs.print': 'Print or PDF',
            'saveAs.done': 'Saved as {name}. You keep working in the Markdown file.',
            'saveAs.wordFailed': 'The Word document could not be created.',
            'save.downloaded': '"{name}" is in your downloads.',
            'saveFailed.title': 'Saving failed',
            'saveFailed.text': '"{name}" could not be updated. Permission may have been refused, or the file is read-only. Your changes are still in this window. Save them as a new file.',
            'changed.title': 'The file has changed in the meantime',
            'changed.text': '"{name}" was changed by someone else or another program after you opened it. If you overwrite it, those changes are lost.',
            'changed.go': 'Overwrite',

            'remote.text': 'This contains images from the internet. If you load them, that website can see it.',
            'remote.show': 'Load images',

            'recent.denied': 'Without permission "{name}" cannot be opened.',
            'recent.missing': '"{name}" could not be found. It may have been moved or deleted.',

            'dialog.cancel': 'Cancel',
            'discard.title': 'Changes not saved',
            'discard.text': '"{name}" has not been saved yet. If you continue, you lose the changes.',
            'discard.stay': 'Back to the document',
            'discard.go': 'Continue without saving',

            'anon.button': 'Anonymise',
            'anon.buttonTitle': 'Find personal data and replace it, for example before you paste the text into an AI chat',
            'anon.title': 'Anonymise',
            'anon.intro': 'The highlighted data will be replaced. Check the text yourself: automatic detection always misses something, names in particular. Select a missed word in the text to add it.',
            'anon.addPlaceholder': 'Add a word or name yourself',
            'anon.add': 'Add',
            'anon.previewLabel': 'Text with the detected data highlighted',
            'anon.empty': 'Nothing found. Please check the text anyway and add what needs to go.',
            'anon.count': '{on} of {all} items will be replaced',
            'anon.also': 'also: {variants}',
            'anon.times': '{n}×',
            'anon.remove': 'Remove from the list',
            'anon.termMissing': '"{term}" is not in the text.',
            'anon.termTaken': '"{term}" is already in the list.',
            'anon.copy': 'Copy anonymised',
            'anon.copied': 'Anonymised text copied. Your document has not changed.',
            'anon.open': 'Open as copy',
            'anon.openTitle': 'Open the anonymised text as a new document. The original stays as it is.',
            'anon.opened': 'This is an anonymised copy, without images. The original has not changed.',
            'anon.suffix': 'anonymous',
            'anon.copyHint': 'Copied. Note: it may contain personal data ({n}). Remove it with Anonymise.',
            'anon.type.person': 'Names', 'anon.type.email': 'Email addresses', 'anon.type.phone': 'Phone numbers',
            'anon.type.bsn': 'Citizen service numbers (BSN)', 'anon.type.iban': 'Bank accounts', 'anon.type.address': 'Addresses',
            'anon.type.birthdate': 'Dates of birth', 'anon.type.custom': 'Added by you',
            'anon.ph.person': 'PERSON', 'anon.ph.email': 'EMAIL', 'anon.ph.phone': 'PHONE', 'anon.ph.bsn': 'BSN',
            'anon.ph.iban': 'ACCOUNT', 'anon.ph.address': 'ADDRESS', 'anon.ph.birthdate': 'DATE OF BIRTH', 'anon.ph.custom': 'REMOVED',

            'drop.title': 'Drop a .md, Word or PDF file here',
            'drop.text': 'Word documents (.docx) and PDFs are converted to Markdown, so AI can read them easily.<br>This happens in your own browser: the document is never sent anywhere.',
            'editor.placeholder': 'Start typing... Use Markdown syntax for formatting.',
            'file.untitled': 'Untitled.md',
            'picker.markdown': 'Markdown files',
            'picker.documents': 'Word documents and PDFs',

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
            'pdf.error.noText': 'This PDF contains no text, only images (probably a scan). Open the PDF in PDF & Beeld Studio first and click Herken tekst.',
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
        root.querySelectorAll('[data-i18n-label]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });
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
