// De teksten van de help, in het Nederlands en Engels. Maak je een functie of wijzig je er een, werk dan
// hier de uitleg bij, in beide talen. De opmaak staat uitgelegd in help.js.
const HELP = {
    knop: 'toolbar-button',
    versieKnop: '.version-button',
    // Bij welk onderwerp de help opent, afhankelijk van wat je aan het doen bent
    onderwerpNu() {
        const shown = (id) => document.getElementById(id).getClientRects().length > 0;
        if (shown('anon-dialog')) return 'anonimiseren';
        if (shown('link-dialog') || shown('image-dialog')) return 'invoegen';
        if (!documentOpen) return 'start';
        if (Ribbon.tab === 'file') return 'opslaan';
        if (Ribbon.tab === 'table') return 'tabellen';
        if (shown('a11y-panel')) return 'toegankelijk';
        if (Ribbon.tab === 'insert') return 'invoegen';
        if (Ribbon.tab === 'view' || !shown('visual-pane')) return 'weergaven';
        return 'schrijven';
    },
    nl: {
        labels: {
            titel: 'Help', zoek: 'Zoek in de help', inhoud: 'Onderwerpen', nieuw: 'Wat is nieuw', sluiten: 'Sluiten',
            geen: 'Niets gevonden. Probeer een ander woord.', een: '1 onderwerp gevonden', meer: '{n} onderwerpen gevonden',
        },
        onderwerpen: [
            { id: 'start', groep: 'Aan de slag', titel: 'Beginnen', tekst: `
In Markdown Studio schrijf je zoals in Word. Wat je bewaart, is Markdown: gewone tekst met eenvoudige tekens voor de opmaak. AI leest dat makkelijk.

- **Nieuw bestand**: begin met een leeg document.
- **Open MD-bestand**: open een bestand dat je al hebt. Slepen kan ook.
- **Word of PDF importeren**: zet een document om naar Markdown. Zie **Een Word-document omzetten** en **Een PDF omzetten**.
- **Recent geopend**: klik op een bestand om verder te werken. Dit werkt in Edge en Chrome.

Met de knop **EN** rechtsboven zet je de app in het Engels. De knop ernaast wisselt tussen licht en donker.` },
            { id: 'privacy', groep: 'Aan de slag', titel: 'Privacy', tekst: `
Alles gebeurt in je eigen browser. Je documenten worden nergens naartoe gestuurd, ook niet bij het omzetten of anonimiseren.

Afbeeldingen van internet haalt de app pas op als je daarop klikt. Die website kan dat dan zien.` },
            { id: 'word', groep: 'Omzetten', titel: 'Een Word-document omzetten', tekst: `
1. Klik op **Word of PDF importeren** of sleep het document in het venster.
2. Kijk het resultaat na.
3. Klik op **Kopiëren** om de tekst in een AI-chat te plakken, of op **Opslaan**.

- Koppen, lijsten, tabellen, links en voetnoten blijven staan. De inhoudsopgave valt weg.
- In plaats van een afbeelding zie je de beschrijving. Wil je de afbeeldingen bewaren, vink dan eerst **Afbeeldingen meenemen** aan. Het bestand wordt daardoor veel groter.
- De nummering van koppen (1.1, 2.3) komt niet mee. Tekstvakken en SmartArt soms ook niet.
- Een oud .doc-bestand sla je eerst in Word op als .docx.` },
            { id: 'pdf', groep: 'Omzetten', titel: 'Een PDF omzetten', tekst: `
Klik op **Word of PDF importeren** of sleep de PDF in het venster.

- Is de PDF toegankelijk gemaakt, dan neemt de app koppen, lijsten en tabellen over uit het document.
- Bij een andere PDF leidt de app de opbouw af uit de opmaak. Kijk het resultaat dan extra goed na.
- Afbeeldingen gaan niet mee, alleen hun beschrijving.
- Een PDF met een wachtwoord sla je eerst op zonder wachtwoord.

Is de PDF een scan? Open hem dan eerst in PDF & Beeld Studio, klik op **Herken tekst** en bewaar hem. Daarna kun je hem hier omzetten.` },
            { id: 'schrijven', groep: 'Schrijven', titel: 'Schrijven en opmaken', tekst: `
Op het tabblad **Start** staan de knoppen voor vet, cursief, lijsten en koppen. Gebruik de koppen onder **Stijlen**, want dan is je document ook goed te lezen met een schermlezer.

- **Sneller typen**: ~#~ met een spatie wordt een kop, ~-~ met een spatie een lijst en ~**vet**~ wordt vet.
- **Plakken** uit Word of van een website houdt koppen, lijsten, tabellen en links.
- **Inspringen** in een lijst doe je met Tab, terug met Shift+Tab.
- **Link openen**: houd Mod ingedrukt en klik.
- **Ongedaan maken**: Mod+Z.

Onderstrepen, kleuren, lettertypen en uitlijnen van tekst zitten er niet in. Markdown kent die opmaak niet.` },
            { id: 'invoegen', groep: 'Schrijven', titel: 'Afbeeldingen, links en voetnoten', tekst: `
Deze knoppen staan op het tabblad **Invoegen**.

- **Afbeelding**: kies een bestand of een webadres. Een afbeelding van je computer komt in het document zelf te staan. Vul een beschrijving in voor wie de afbeelding niet kan zien.
- **Koppeling** (Mod+K): selecteer eerst de tekst en vul dan het adres in. Selecteer je een link, dan kun je hem aanpassen of verwijderen.
- **Voetnoot**: de app zet het nummer in de tekst en de noot onderaan.
- **Codeblok** en **Lijn**: voor code en voor een scheiding tussen delen.` },
            { id: 'tabellen', groep: 'Schrijven', titel: 'Tabellen', tekst: `
1. Klik op het tabblad **Invoegen** op **Tabel** en kies hoe groot hij wordt.
2. Ga met Tab naar de volgende cel. In de laatste cel maakt Tab een nieuwe rij.

Sta je in een tabel, dan verschijnt het tabblad **Tabel**. Daar voeg je rijen en kolommen toe, verwijder je ze of lijn je een kolom uit.

Is de tabel breed? Kies dan op het tabblad **Beeld** voor **Volle breedte**.` },
            { id: 'weergaven', groep: 'Schrijven', titel: 'Opgemaakt of Markdown', tekst: `
Rechtsboven wissel je tussen **Opgemaakt** en **Markdown**, of druk op Mod+E. Je blijft op dezelfde plek in de tekst.

- **Opgemaakt**: je ziet meteen hoe het eruitziet.
- **Markdown**: je ziet en wijzigt de tekens zelf.
- **Naast elkaar**: links de Markdown, rechts het voorbeeld. Deze knop staat op het tabblad **Beeld**.

Opmerkingen in de Markdown zie je alleen in de weergave **Markdown**. Ze blijven wel bewaard.` },
            { id: 'anonimiseren', groep: 'Controleren en delen', titel: 'Persoonsgegevens weghalen', tekst: `
1. Klik op het tabblad **Start** op **Anonimiseren**. De app zoekt onder meer namen, e-mailadressen, telefoonnummers, BSN's, rekeningnummers en adressen.
2. Kijk de tekst na. Alles wat geel is, wordt vervangen. Vink uit wat mag blijven.
3. Mist er iets? Selecteer het in de tekst en klik op **Toevoegen**.
4. Kies **Kopieer geanonimiseerd** of **Open als kopie**. Je eigen document verandert niet.

De app mist altijd iets, vooral namen. Let ook op gegevens die samen naar iemand wijzen, zoals een functie met een afdeling. Afbeeldingen gaan er altijd uit.

Wil je gegevens in een PDF zwart maken? Dat doe je in PDF & Beeld Studio.` },
            { id: 'toegankelijk', groep: 'Controleren en delen', titel: 'Digitoegankelijkheid checken', tekst: `
1. Klik op het tabblad **Start** op **Digitoegankelijkheid checken**. Naast de tekst opent een paneel.
2. **Aanpassen** voldoet niet aan WCAG 2.2, niveau A of AA. Met **Toon** ga je naar de plek in de tekst. Vaak staat er een knop bij die het oplost.
3. **Nakijken** kan goed zijn. Pas het aan of kies **Klopt zo**.
4. Loop daarna **Zelf beoordelen** langs.

Geen meldingen betekent niet dat je document voldoet, want een computer kan maar een deel beoordelen. Onderaan het paneel staat per criterium hoe je het zelf controleert.` },
            { id: 'kopieren', groep: 'Controleren en delen', titel: 'Kopiëren voor een AI-chat', tekst: `
Klik op het tabblad **Start** op **Kopiëren** en plak de tekst in de chat. De hele Markdown gaat mee, zonder afbeeldingen.

Staan er mogelijk persoonsgegevens in, dan zie je een melding. Gebruik dan eerst **Persoonsgegevens weghalen**.` },
            { id: 'opslaan', groep: 'Opslaan', titel: 'Opslaan, Word en PDF', tekst: `
**Opslaan** (Mod+S) werkt het geopende bestand bij. Bij een nieuw bestand kies je eerst een map en een naam. In Safari en Firefox komt het bestand bij je downloads.

Onder **Bestand** staat ook **Opslaan als…**:

- **Markdown-bestand** (Mod+Shift+S): een nieuw bestand, waarin je verder werkt.
- **Word-document**: een kopie met echte kopstijlen, lijsten en tabellen.
- **Afdrukken of PDF**: kies in het afdrukvenster **Opslaan als PDF**.

De app slaat niet vanzelf op. Achter de bestandsnaam staat **Niet opgeslagen** zolang er wijzigingen zijn. Bij het sluiten vraagt de app het eerst.` },
            { id: 'koppeling', groep: 'Opslaan', titel: 'Bijlagen uit de Informatiemanagement-app', tekst: `
- **Word of PDF**: klik in de Informatiemanagement-app achter de bijlage op **Naar Markdown**. Klik hier daarna op **Terugzetten**. De Markdown komt als nieuwe bijlage terug.
- **Markdown**: open je een Markdown-bijlage, dan schrijft **Opslaan en terug** je wijzigingen naar hetzelfde bestand.

Heb je Markdown Studio als losse app geïnstalleerd, dan opent de bijlage in die app. Laat de Informatiemanagement-app wel open.` },
            { id: 'installeren', groep: 'Handig om te weten', titel: 'Installeren als losse app', tekst: `
- **Edge of Chrome**: klik op het installatie-icoon in de adresbalk. De app krijgt een eigen venster en icoon.
- **Safari**: kies **Archief** en dan **Voeg toe aan Dock**.

Daarna open je in Edge en Chrome bestanden met de rechtermuisknop: **Open met** en dan **Markdown Studio**. De app werkt ook zonder internet.` },
            { id: 'problemen', groep: 'Handig om te weten', titel: 'Als iets niet lukt', tekst: `
| Wat je ziet | Wat je kunt doen |
| Een PDF geeft geen tekst | Het is waarschijnlijk een scan. Laat eerst de tekst herkennen in PDF & Beeld Studio. |
| Een document wil niet open | Haal het wachtwoord eraf. Sla een .doc-bestand in Word op als .docx. |
| Een bijlage opent in een tabblad, niet in de geïnstalleerde app | Ga in Edge naar **edge://apps**, kies **Details** bij Markdown Studio en zet het openen van links in de app aan. |
| **Opslaan** maakt een download | Je browser kan het bestand niet bijwerken. Gebruik Edge of Chrome. |
| Het bestand is intussen gewijzigd | Iemand anders heeft het aangepast. Sla je werk op als nieuw bestand en vergelijk ze. |
| Een deel van de tekst ziet eruit als code | Dat is HTML. Wijzig het in de weergave **Markdown**. |` },
            { id: 'toetsen', groep: 'Handig om te weten', titel: 'Sneltoetsen', tekst: `
| Toets | Wat het doet |
| F1 | Help openen |
| Mod+S | Opslaan |
| Mod+Shift+S | Opslaan als nieuw bestand |
| Mod+E | Wisselen tussen Opgemaakt en Markdown |
| Mod+Z | Ongedaan maken |
| Mod+Shift+Z | Opnieuw doen |
| Mod+B | Vet |
| Mod+I | Cursief |
| Mod+K | Koppeling |
| Mod+Alt+1 tot en met 4 | Kop 1 tot en met 4 |
| Mod+Alt+0 | Gewone tekst |
| Mod+Shift+7 | Nummering |
| Mod+Shift+8 | Opsomming |
| Tab en Shift+Tab | Inspringen in een lijst, of naar een andere cel |` },
        ],
    },
    en: {
        labels: {
            titel: 'Help', zoek: 'Search help', inhoud: 'Topics', nieuw: 'What’s new', sluiten: 'Close',
            geen: 'Nothing found. Try another word.', een: '1 topic found', meer: '{n} topics found',
        },
        onderwerpen: [
            { id: 'start', groep: 'Getting started', titel: 'Getting started', tekst: `
In Markdown Studio you write as you would in Word. What you save is Markdown: plain text with simple characters for the formatting. AI reads that easily.

- **New file**: start with an empty document.
- **Open MD file**: open a file you already have. You can also drop it into the window.
- **Import Word or PDF**: convert a document to Markdown. See **Convert a Word document** and **Convert a PDF**.
- **Recently opened**: click a file to continue working. This works in Edge and Chrome.

Use the **NL** button at the top right to switch the app to Dutch. The button next to it switches between light and dark.` },
            { id: 'privacy', groep: 'Getting started', titel: 'Privacy', tekst: `
Everything happens in your own browser. Your documents are never sent anywhere, not even when you convert or anonymise them.

The app only loads images from the internet when you click to do so. That website can then see it.` },
            { id: 'word', groep: 'Converting', titel: 'Convert a Word document', tekst: `
1. Click **Import Word or PDF** or drop the document into the window.
2. Check the result.
3. Click **Copy** to paste the text into an AI chat, or **Save**.

- Headings, lists, tables, links and footnotes are kept. The table of contents is left out.
- Instead of an image you see its description. To keep the images, tick **Include images** first. This makes the file much larger.
- Heading numbers (1.1, 2.3) are not included. Text boxes and SmartArt are sometimes left out as well.
- Save an old .doc file as .docx in Word first.` },
            { id: 'pdf', groep: 'Converting', titel: 'Convert a PDF', tekst: `
Click **Import Word or PDF** or drop the PDF into the window.

- If the PDF was made accessible, the app takes headings, lists and tables from the document.
- For any other PDF, the app works out the structure from the layout. Check the result extra carefully.
- Images are not included, only their descriptions.
- Save a password-protected PDF without its password first.

Is the PDF a scan? Open it in PDF & Beeld Studio first, click **Herken tekst** and save it. You can then convert it here.` },
            { id: 'schrijven', groep: 'Writing', titel: 'Writing and formatting', tekst: `
The **Home** tab has the buttons for bold, italic, lists and headings. Use the headings under **Styles**, so that your document also reads well with a screen reader.

- **Type faster**: ~#~ and a space becomes a heading, ~-~ and a space a list, and ~**bold**~ becomes bold.
- **Pasting** from Word or a website keeps headings, lists, tables and links.
- **Indent** in a list with Tab, and go back with Shift+Tab.
- **Open a link**: hold Mod and click.
- **Undo**: Mod+Z.

Underlining, colours, fonts and text alignment are not included. Markdown does not have that formatting.` },
            { id: 'invoegen', groep: 'Writing', titel: 'Images, links and footnotes', tekst: `
These buttons are on the **Insert** tab.

- **Image**: choose a file or a web address. An image from your computer is stored inside the document. Add a description for people who cannot see the image.
- **Link** (Mod+K): select the text first, then enter the address. Select a link to change or remove it.
- **Footnote**: the app puts the number in the text and the note at the bottom.
- **Code block** and **Line**: for code, and to separate parts.` },
            { id: 'tabellen', groep: 'Writing', titel: 'Tables', tekst: `
1. On the **Insert** tab, click **Table** and choose its size.
2. Press Tab to go to the next cell. In the last cell, Tab adds a new row.

When you are in a table, the **Table** tab appears. Use it to add or delete rows and columns, or to align a column.

Is the table wide? Choose **Full width** on the **View** tab.` },
            { id: 'weergaven', groep: 'Writing', titel: 'Formatted or Markdown', tekst: `
At the top right you switch between **Formatted** and **Markdown**, or press Mod+E. You stay at the same place in the text.

- **Formatted**: you see straight away what it looks like.
- **Markdown**: you see and edit the characters themselves.
- **Side by side**: Markdown on the left, preview on the right. This button is on the **View** tab.

You only see comments in the Markdown when you use the **Markdown** view. They are always kept.` },
            { id: 'anonimiseren', groep: 'Checking and sharing', titel: 'Remove personal data', tekst: `
1. On the **Home** tab, click **Anonymise**. The app looks for names, email addresses, phone numbers, citizen service numbers (BSN), bank accounts, addresses and more.
2. Check the text. Everything in yellow will be replaced. Untick what may stay.
3. Is something missing? Select it in the text and click **Add**.
4. Choose **Copy anonymised** or **Open as copy**. Your own document does not change.

The app always misses something, names in particular. Also look for details that point to someone when combined, such as a job title with a department. Images are always removed.

Do you want to black out data in a PDF? Use PDF & Beeld Studio for that.` },
            { id: 'toegankelijk', groep: 'Checking and sharing', titel: 'Check accessibility', tekst: `
1. On the **Home** tab, click **Check accessibility**. A panel opens next to the text.
2. **Fix** does not meet WCAG 2.2, level A or AA. **Show** takes you to the place in the text. There is often a button that solves it.
3. **Review** may be fine. Change it or choose **This is fine**.
4. Then go through **Judge yourself**.

No items does not mean your document meets the standard, because a computer can only judge part of it. At the bottom of the panel you can read how to check each criterion yourself.` },
            { id: 'kopieren', groep: 'Checking and sharing', titel: 'Copy for an AI chat', tekst: `
On the **Home** tab, click **Copy** and paste the text into the chat. All the Markdown is copied, without images.

If the text may contain personal data, you see a message. Use **Remove personal data** first.` },
            { id: 'opslaan', groep: 'Saving', titel: 'Save, Word and PDF', tekst: `
**Save** (Mod+S) updates the file you opened. For a new file you first choose a folder and a name. In Safari and Firefox the file goes to your downloads.

Under **File** you also find **Save as…**:

- **Markdown file** (Mod+Shift+S): a new file, in which you keep working.
- **Word document**: a copy with real heading styles, lists and tables.
- **Print or PDF**: choose **Save as PDF** in the print window.

The app does not save automatically. **Not saved** is shown after the file name as long as there are changes. The app asks before you close it.` },
            { id: 'koppeling', groep: 'Saving', titel: 'Attachments from the Informatiemanagement app', tekst: `
- **Word or PDF**: in the Informatiemanagement app, click **Naar Markdown** next to the attachment. Then click **Send back** here. The Markdown is returned as a new attachment.
- **Markdown**: when you open a Markdown attachment, **Save and return** writes your changes to the same file.

If you installed Markdown Studio as an app, the attachment opens in that app. Keep the Informatiemanagement app open.` },
            { id: 'installeren', groep: 'Good to know', titel: 'Install as an app', tekst: `
- **Edge or Chrome**: click the install icon in the address bar. The app gets its own window and icon.
- **Safari**: choose **File** and then **Add to Dock**.

In Edge and Chrome you can then open files with the right mouse button: **Open with** and then **Markdown Studio**. The app also works offline.` },
            { id: 'problemen', groep: 'Good to know', titel: 'If something does not work', tekst: `
| What you see | What you can do |
| A PDF gives no text | It is probably a scan. Have the text recognised in PDF & Beeld Studio first. |
| A document does not open | Remove the password. Save a .doc file as .docx in Word. |
| An attachment opens in a tab, not in the installed app | In Edge, go to **edge://apps**, choose **Details** for Markdown Studio and turn on link handling. |
| **Save** creates a download | Your browser cannot update the file. Use Edge or Chrome. |
| The file has changed in the meantime | Someone else has edited it. Save your work as a new file and compare the two. |
| Part of the text looks like code | That is HTML. Change it in the **Markdown** view. |` },
            { id: 'toetsen', groep: 'Good to know', titel: 'Keyboard shortcuts', tekst: `
| Key | What it does |
| F1 | Open help |
| Mod+S | Save |
| Mod+Shift+S | Save as a new file |
| Mod+E | Switch between Formatted and Markdown |
| Mod+Z | Undo |
| Mod+Shift+Z | Redo |
| Mod+B | Bold |
| Mod+I | Italic |
| Mod+K | Link |
| Mod+Alt+1 to 4 | Heading 1 to 4 |
| Mod+Alt+0 | Normal text |
| Mod+Shift+7 | Numbered list |
| Mod+Shift+8 | Bulleted list |
| Tab and Shift+Tab | Indent in a list, or go to another cell |` },
        ],
    },
};
