# Markdown Studio

**Nederlands** · [English](README.en.md)

Schrijf zoals in Word en bewaar als Markdown, en zet Word-documenten en PDF's om naar Markdown, zodat AI ze snel kan lezen en interpreteren. Alles draait in je eigen browser: er wordt niets geüpload.

## Functies

- 📝 **Naar Word of PDF**: bewaar een kopie als `.docx` of druk het document af als PDF
- 📄 **Word of PDF importeren**: zet `.docx`-documenten en PDF's om naar nette Markdown
- 🖼️ **Afbeeldingen meenemen** (optioneel): bewaar de afbeeldingen uit Word in het `.md`-bestand
- 📋 **Kopiëren voor AI**: kopieer de Markdown met één klik om in een AI-chat te plakken
- 🕶️ **Anonimiseren**: zoek namen, e-mailadressen, telefoonnummers, BSN's, rekeningnummers en adressen, en vervang ze voordat je de tekst deelt
- ♿ **Digitoegankelijkheid checken**: zoek naar wat niet voldoet aan WCAG 2.2, niveau A en AA, en los het meteen op
- ✍️ **Schrijven zoals in Word**: een lint met tabbladen, en tekst die je meteen opgemaakt ziet. Wat je bewaart, is altijd Markdown
- 👁️ **Weergaven**: opgemaakt, Markdown, of Markdown met het voorbeeld ernaast
- 🌓 **Donkere modus** en 🇳🇱/🇬🇧 **Nederlands en Engels**
- ❓ **Help** in de app, met het vraagteken rechtsboven of F1
- 💻 **Syntax highlighting** voor codeblokken
- 📚 **Recent geopend** en 🎯 **slepen en neerzetten**
- 💾 **Opslaan** in je eigen bestand met één klik of met Cmd+S, met een waarschuwing als je iets zou kwijtraken

## Gebruik

### Word-document omzetten naar Markdown

1. Klik op **Word of PDF importeren** of sleep een `.docx`-bestand in het venster.
2. Het document wordt omgezet en opent in de editor (`rapport.docx` → `rapport.md`).
3. Klik op **Kopiëren** om de Markdown in een AI-chat te plakken, of op **Opslaan** om een `.md`-bestand te downloaden.

Wat er bij het omzetten gebeurt:

- Koppen, lijsten, vet/cursief, tabellen, links en voetnoten (`[^1]`) worden Markdown.
- Afbeeldingen worden standaard `*[afbeelding: beschrijving]*`: de beschrijving (alt-tekst) uit Word blijft behouden.
- De inhoudsopgave met paginanummers wordt overgeslagen: die is ruis voor een AI.
- Lege tabelrijen en -kolommen, opmaaktabellen, dubbele koppen en overbodige witregels worden opgeschoond.

### PDF omzetten naar Markdown

1. Klik op **Word of PDF importeren** of sleep een `.pdf`-bestand in het venster.
2. De PDF wordt omgezet en opent in de editor (`rapport.pdf` → `rapport.md`). Bij een lange PDF zie je onderin welke pagina wordt gelezen.
3. Kopieer of sla op, net als bij Word.

Een PDF bewaart de opbouw van een document niet altijd. Daarom zijn er twee manieren van omzetten:

- **Toegankelijke PDF** (met labels, bijvoorbeeld uit Word opgeslagen met *Documentstructuurlabels voor toegankelijkheid*): koppen, lijsten, tabellen en afbeeldingsbeschrijvingen komen uit het document zelf. Kop- en voetteksten en paginanummers vallen weg.
- **Gewone PDF**: de opbouw wordt afgeleid uit de opmaak. Grotere letters en nummering als *2.1* worden koppen, opsommingstekens worden lijsten en kolommen die onder elkaar uitlijnen worden een tabel. Kop- en voetteksten die op elke pagina terugkomen, paginanummers en de inhoudsopgave worden overgeslagen. Kijk het resultaat even na.

Verder bij elke PDF:

- Links blijven links; afgebroken woorden aan het eind van een regel worden weer heel.
- Tekst in twee kolommen wordt in de goede volgorde gelezen.
- Afbeeldingen worden `*[afbeelding: beschrijving]*` als de PDF een beschrijving heeft. De afbeeldingen zelf gaan niet mee, ook niet met *Afbeeldingen meenemen*.
- Een gescande PDF zonder echte tekst kan niet worden omgezet: daarvoor is tekstherkenning (OCR) nodig. Open de PDF daarvoor eerst in [PDF & Beeld Studio](https://github.com/mmulder82/pdf-beeld-studio), klik op **Herken tekst** en bewaar hem. Daarna kan Markdown Studio hem omzetten.
- Een PDF met een wachtwoord moet je eerst zonder wachtwoord opslaan.

### Afbeeldingen meenemen

Vink **Afbeeldingen meenemen** aan om de afbeeldingen uit een Word-document te bewaren. Ze komen dan als verwijzing in de tekst (`![beschrijving][img-1]`), en de afbeeldingsdata staat onderaan het bestand. Zo blijft de tekst leesbaar.

- Het `.md`-bestand wordt een stuk groter (een beleidsstuk van 32 KB kan bijvoorbeeld 900 KB worden).
- **Kopiëren** laat de afbeeldingen altijd weg en zet er weer `*[afbeelding: beschrijving]*` voor in de plaats: een AI-chat kan ingebedde afbeeldingen niet lezen.
- **Opslaan** bewaart ze wel.
- Afbeeldingsformaten die een browser niet kan tonen (zoals EMF uit oudere Word-documenten) worden altijd een beschrijving.

### Persoonsgegevens weghalen (anonimiseren)

1. Klik op **Anonimiseren**. De app zoekt namen, e-mailadressen, telefoonnummers, BSN's, rekeningnummers, adressen en geboortedatums.
2. Kijk de tekst na. Alles wat geel is, wordt vervangen. Vink uit wat mag blijven staan. Mist er iets, selecteer het dan in de tekst en klik op **Toevoegen**.
3. Kies **Kopieer geanonimiseerd** om de tekst in een AI-chat te plakken, of **Open als kopie** om er een nieuw bestand van te maken. Je eigen document verandert niet.

- Dezelfde persoon krijgt overal dezelfde aanduiding, bijvoorbeeld `[PERSOON 1]`. Ook als later alleen de achternaam staat. Zo blijft de tekst te volgen.
- **Automatisch herkennen mist altijd iets**, vooral namen. Let ook op gegevens die samen naar iemand wijzen, zoals een functie met een afdeling. Je blijft dus zelf verantwoordelijk voor de controle.
- Afbeeldingen gaan er altijd uit.
- Kopieer je met de gewone knop **Kopiëren** en staan er mogelijk persoonsgegevens in, dan zie je een melding.
- Gegevens weglakken in een PDF doe je in [PDF & Beeld Studio](https://github.com/mmulder82/pdf-beeld-studio).

### Digitoegankelijkheid checken

1. Klik op het tabblad **Start** op **Digitoegankelijkheid checken**. Naast de tekst opent een paneel dat meeloopt terwijl je schrijft.
2. **Aanpassen** voldoet niet aan WCAG 2.2, niveau A of AA. **Nakijken** kan goed zijn: pas het aan of kies **Klopt zo**. Met **Toon** ga je naar de plek in de tekst. In de opgemaakte weergave lost een knop veel meldingen meteen op.
3. Loop daarna **Zelf beoordelen** langs.

- De app zoekt naar afbeeldingen zonder goede beschrijving, een onlogische kopvolgorde, vette tekst die een kop lijkt, nagemaakte lijsten, tabellen zonder kopregel, onduidelijke linkteksten, verwijzingen naar kleur of plek, video's, bewegende afbeeldingen, een andere taal en een ontbrekende documentnaam.
- **Geen meldingen betekent niet dat het document voldoet.** Een computer kan maar een deel beoordelen. Onder *Alle 55 criteria, en hoe je ze controleert* staat waar de app naar zoekt, hoe je de rest zelf nakijkt en wat afhangt van de website of het programma waar je publiceert.
- Afgevinkte meldingen onthoudt de app tot je een ander document opent. Ze komen niet in het bestand.
- De controle gaat over de tekst in Markdown Studio, niet over een Word-document of PDF die je daarna elders bewerkt.

### Privacy

De omzetting gebeurt volledig in je eigen browser. Het document wordt nergens naartoe gestuurd, ook niet als de app op GitHub Pages draait. Ook de bibliotheken (voor Word mammoth en turndown, voor PDF pdf.js van Mozilla, en Marked en Highlight.js) staan in de app zelf, in de map `lib`. De app maakt dus geen verbinding met een andere server en werkt ook zonder internet. pdf.js leest de PDF in een aparte achtergrondtaak (web worker) van je browser.

### Beperkingen

- Word: alleen `.docx`. Sla oude `.doc`-bestanden eerst in Word op als `.docx`.
- Automatische nummering van koppen (1.1, 2.3 …) komt niet mee, alleen de koptekst.
- Tekstvakken en SmartArt worden niet altijd meegenomen.
- Met een wachtwoord beveiligde documenten kunnen niet worden geopend.

### Koppeling met de Informatiemanagement-tool

Staat deze pagina op hetzelfde websiteadres als de [Informatiemanagement-tool](https://github.com/mmulder82/informatiemanagement-tool), dan zet de knop **Naar Markdown** achter een Word- of PDF-bijlage het document hier om (`#koppeling`). Met **Terugzetten** komt het `.md`-bestand als nieuwe bijlage terug. Is deze app geïnstalleerd in Edge of Chrome, dan opent het document in die app. Een bestaand `.md` uit de tool opent hier ook; **Opslaan en terug** (of Cmd/Ctrl+S) schrijft de wijzigingen naar hetzelfde bestand, tenzij dat intussen elders is gewijzigd. Daarna sluit deze pagina zichzelf en gaat de browser terug naar de tool. Berichten gaan alleen tussen vensters op precies hetzelfde websiteadres die het eenmalige kenmerk uit de link kennen; het document verlaat je browser niet.

### Schrijven en bewerken

- **Opgemaakt** is de standaardweergave. Het lint heeft de tabbladen **Bestand**, **Start**, **Invoegen** en **Beeld**, en **Tabel** zodra je in een tabel staat.
- Rechtsboven schakel je met **Opgemaakt / Markdown** (of Cmd/Ctrl+E). Je blijft op dezelfde plek in de tekst. Onder **Beeld** staat ook **Naast elkaar**. De knoppen van het lint werken ook in de Markdown-weergave.
- Het lint heeft alleen opmaak die Markdown kent. Onderstrepen, kleuren, lettertypen en uitlijnen van tekst zitten er daarom niet in.
- Een wijziging verandert alleen het blok (alinea, lijst of tabel) waarin je typt. De rest van het bestand blijft teken voor teken gelijk.
- Typen in Markdown kan ook in de opgemaakte weergave: `## ` wordt een kop, `- ` een opsomming, `[ ] ` in een opsomming een taak en `**vet**` wordt vet.
- Plakken uit Word of van een website houdt koppen, lijsten, tabellen en links. Geplakte Markdown wordt meteen opgemaakt.
- Een afbeelding van je computer komt in het `.md`-bestand zelf te staan. Grote foto's worden verkleind.
- HTML in een bestand zie je als code; opmerkingen (`<!-- … -->`) staan niet in beeld maar blijven wel bewaard. Beide wijzig je in de Markdown-weergave.
- Een link openen: Cmd/Ctrl ingedrukt houden en klikken.
- **Nieuw bestand**: begin met een leeg document.
- **Open MD-bestand**, of sleep een `.md`-bestand in het venster.
- **Opslaan** (Cmd/Ctrl+S) schrijft terug naar het geopende bestand, ook als je het in het venster hebt gesleept. Bij een nieuw bestand kies je eerst map en naam. Dit werkt in Chrome en Edge; in Safari en Firefox wordt het bestand gedownload.
- **Bestand → Opslaan als…** geeft drie keuzes:
  - **Markdown-bestand** (Cmd/Ctrl+Shift+S): een nieuw `.md`-bestand, waarin je verder werkt.
  - **Word-document**: een kopie als `.docx`, met echte kopstijlen, lijsten, tabellen en voetnoten. Afbeeldingen die in het document zelf zitten gaan mee; van afbeeldingen op internet komt alleen de omschrijving in het document.
  - **Afdrukken of PDF**: alleen het document, zwart op wit. Kies in het afdrukvenster *Opslaan als PDF* voor een PDF.
- Lukt opslaan niet, of is het bestand intussen door iemand anders gewijzigd, dan meldt de app dat en kies je zelf wat er gebeurt.
- **Recent geopend**: klik op een bestand om het weer te openen (Chrome en Edge). De browser onthoudt alleen waar het bestand staat, niet wat erin staat.
- Afbeeldingen van internet worden pas opgehaald als je daarop klikt. Links openen in een apart venster.
- Is er iets niet opgeslagen, dan staat dat achter de bestandsnaam. Sluit je het tabblad of open je iets anders, dan vraagt de app het eerst.

### Sneltoetsen

| Toets | Actie |
| --- | --- |
| F1 | Help |
| Cmd/Ctrl + S | Opslaan |
| Cmd/Ctrl + Shift + S | Opslaan als nieuw bestand |
| Cmd/Ctrl + E | Wisselen tussen opgemaakt en Markdown |
| Cmd/Ctrl + B, I | Vet, cursief |
| Cmd/Ctrl + K | Koppeling |
| Cmd/Ctrl + Alt + 1 t/m 4, 0 | Kop 1 t/m 4, gewone tekst |
| Cmd/Ctrl + Shift + 7, 8 | Nummering, opsomming |
| Tab, Shift + Tab | Inspringen in een lijst, of naar de volgende cel in een tabel |

### Taal

De app kiest automatisch de taal van je browser (Nederlands of Engels). Met de knop **EN**/**NL** rechtsboven wissel je zelf. Je keuze wordt onthouden, net als de optie voor afbeeldingen. De donkere weergave volgt je computer, totdat je zelf iets anders kiest.

## Publiceren op GitHub Pages

De app bestaat alleen uit statische bestanden en draait dus direct op GitHub Pages:

1. Zet de bestanden in de hoofdmap van een (openbare) repository.
2. Ga in de repository naar **Settings → Pages**.
3. Kies bij *Source* voor **Deploy from a branch**, branch `main`, map `/ (root)`, en klik op **Save**.
4. Na een minuut staat de app op `https://<gebruikersnaam>.github.io/<repository>/`.

> Zet nooit Word-documenten of andere vertrouwelijke bestanden in de repository: alles daarin is openbaar. De `.gitignore` houdt Office- en PDF-bestanden standaard tegen.

## Als losse app installeren

- **Edge of Chrome**: open de app en klik op het installatie-icoon in de adresbalk. In Edge kan het ook via het menu, onder **Apps**. De app krijgt een eigen venster en een eigen icoon in de Dock of de taakbalk.
- **Safari**: kies **Archief → Voeg toe aan Dock**. Bestanden openen vanuit Finder werkt daar niet.

Na het installeren in Edge of Chrome:

- Klik in Finder of Verkenner met de rechtermuisknop op een `.md`-, `.docx`- of `.pdf`-bestand en kies **Open met → Markdown Studio**. De eerste keer vraagt de browser of dat mag. Elk bestand krijgt een eigen venster, en **Opslaan** schrijft een `.md` terug naar hetzelfde bestand.
- De app werkt ook zonder internet. Met internet krijg je altijd de nieuwste versie. Alleen bestanden van de app zelf worden bewaard, nooit je documenten.

## Technologie

- Pure HTML, CSS en JavaScript, zonder build-stap of installatie
- Alle bibliotheken worden meegeleverd in de map `lib` (versies en controle in `lib/VERSIES.md`), net als bij de PDF-tool
- [ProseMirror](https://prosemirror.net/) voor de opgemaakte weergave
- [Marked](https://marked.js.org/) voor het lezen van Markdown
- [Highlight.js](https://highlightjs.org/) voor syntax highlighting
- [Mammoth.js](https://github.com/mwilliamson/mammoth.js) en [Turndown](https://github.com/mixmark-io/turndown) voor Word → Markdown (pas geladen als je een Word-bestand importeert)
- [pdf.js](https://mozilla.github.io/pdf.js/) van Mozilla (Apache-licentie 2.0) voor PDF → Markdown (pas geladen als je een PDF importeert)

| Bestand | Inhoud |
| --- | --- |
| `index.html` | De pagina |
| `app.js` | Weergaven, bestanden, kopiëren, opslaan |
| `ribbon.js` | Het lint en de vensters voor koppeling, afbeelding en tabel |
| `editor.js` | De opgemaakte weergave |
| `editor-model.js` | Markdown lezen en schrijven voor de opgemaakte weergave |
| `word-import.js` | Word → Markdown, inclusief opschoning voor AI |
| `word-export.js` | Markdown → Word (`.docx`) |
| `pdf-import.js` | PDF → Markdown: getagde PDF's via de labels, andere via de opmaak |
| `anonymize.js` | Persoonsgegevens herkennen en vervangen |
| `anonymize-ui.js` | Het venster Anonimiseren |
| `i18n.js` | Alle teksten in het Nederlands en Engels |
| `styles.css` | Opmaak, licht en donker |
| `versie.js` | Versienummer en wat er per versie nieuw is |
| `help-teksten.js` | De teksten van de help, in het Nederlands en Engels |
| `help.js` | Het helpvenster, gelijk aan dat van PDF & Beeld Studio |
| `lib/` | Meegeleverde bibliotheken (zie `lib/VERSIES.md`) |

## Testen

De tests staan in `tests/` en draaien bij elke wijziging vanzelf op GitHub. Zelf draaien (met Node.js en Playwright): `node --test "tests/*.test.cjs"`.

## Nieuwe versie uitbrengen

1. Zet de versie met datum en uitleg bovenaan in `versie.js`, in het Nederlands en Engels. Een nieuwe functie verhoogt het middelste nummer, een verbetering of herstel het laatste.
2. Zet hetzelfde nummer achter elke `?v=` in `index.html`. Browsers halen dan meteen de nieuwe bestanden op. Een test controleert of alles gelijk is.
3. Is er een functie bij gekomen of veranderd, werk dan ook `help-teksten.js` bij.

Je ziet het nummer in de app onderaan het menu **Bestand** en rechtsonder bij een document. Klik erop voor wat er nieuw is.

## Licentie

Markdown Studio valt onder de [European Union Public Licence 1.2](LICENSE) (EUPL-1.2), net als de Informatiemanagement-tool. De meegeleverde bibliotheken in `lib/` houden hun eigen licentie (zie `lib/VERSIES.md`).
