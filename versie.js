// Versienummer en wat er per versie nieuw is. Bij elke nieuwe versie: zet hem hier bovenaan en geef
// hetzelfde nummer aan elke ?v= in index.html (een test controleert dat).
const CHANGELOG = [
    { version: '2.3.2', datum: '2026-12-30', nl: [
        'Open je een bijlage vanuit de Informatiemanagement-app, dan opent die in de geïnstalleerde app als je die hebt, en niet meer in een tabblad.',
        'Hersteld: tekst als [^9] in een koppeling werd na het opslaan een voetnoot.',
    ], en: [
        'When you open an attachment from the Informatiemanagement app, it now opens in the installed app if you have it, instead of in a tab.',
        'Fixed: text such as [^9] inside a link became a footnote after saving.',
    ] },
    { version: '2.3.1', datum: '2026-12-30', nl: [
        'De knop voor de help ziet er nu uit zoals in de Informatiemanagement-app en staat helemaal rechtsboven.',
    ], en: [
        'The help button now looks like the one in the Informatiemanagement app and is at the far top right.',
    ] },
    { version: '2.3.0', datum: '2026-12-30', nl: [
        'Er is nu een help. Klik rechtsboven op het vraagteken of druk op F1. De help opent bij wat je aan het doen bent, en je kunt erin zoeken.',
    ], en: [
        'There is now a help window. Click the question mark at the top right or press F1. It opens at what you are working on, and you can search it.',
    ] },
    { version: '2.2.0', datum: '2026-12-30', nl: [
        'Je ziet nu welke versie van Markdown Studio je gebruikt: onderaan het menu Bestand en rechtsonder bij een document. Klik op het nummer om te lezen wat er nieuw is.',
    ], en: [
        'You can now see which version of Markdown Studio you are using: at the bottom of the File menu and at the bottom right of a document. Click the number to read what is new.',
    ] },
    { version: '2.1.0', datum: '2026-12-30', nl: [
        'Nieuw op het tabblad Start: Digitoegankelijkheid checken. De app zoekt naar wat niet voldoet aan WCAG 2.2, niveau A en AA, en helpt je het op te lossen.',
        'Blauwe knoppen en teksten zijn beter leesbaar in de donkere modus.',
    ], en: [
        'New on the Home tab: an accessibility check. The app looks for anything that does not meet WCAG 2.2, levels A and AA, and helps you fix it.',
        'Blue buttons and text are easier to read in dark mode.',
    ] },
    { version: '2.0.1', datum: '2026-12-30', nl: [
        'Er staat geen lijn meer onder Kop 1 en Kop 2, ook niet in de afdruk.',
    ], en: [
        'Heading 1 and Heading 2 no longer have a line below them, in print as well.',
    ] },
    { version: '2.0.0', datum: '2026-12-30', nl: [
        'Schrijven zoals in Word: een lint met tabbladen, en tekst die je meteen opgemaakt ziet. Wat je bewaart, is nog steeds Markdown.',
        'Met de schakelaar rechtsboven wissel je tussen Opgemaakt en Markdown.',
    ], en: [
        'Write as you would in Word: a ribbon with tabs, and text that is formatted as you type. What you save is still Markdown.',
        'Use the switch at the top right to change between Formatted and Markdown.',
    ] },
    { version: '1.7.1', datum: '2026-12-30', nl: [
        'Regeleinden in tabelcellen worden getoond en opmerkingen in de Markdown blijven buiten beeld.',
    ], en: [
        'Line breaks in table cells are shown, and comments in the Markdown stay out of view.',
    ] },
    { version: '1.7.0', datum: '2026-12-29', nl: [
        'Bewaar een document als Word-bestand of druk het af als PDF.',
    ], en: [
        'Save a document as a Word file or print it as a PDF.',
    ] },
    { version: '1.6.0', datum: '2026-12-29', nl: [
        'Markdown Studio is te installeren als losse app. Je opent er bestanden mee vanaf je computer, en de app werkt ook zonder internet.',
        'Opslaan en openen zijn betrouwbaarder.',
    ], en: [
        'Markdown Studio can be installed as an app. You can open files with it from your computer, and it also works offline.',
        'Saving and opening files is more reliable.',
    ] },
    { version: '1.5.0', datum: '2026-12-23', nl: [
        'Anonimiseren zoekt persoonsgegevens, zoals namen, BSN’s en adressen, en vervangt ze in een kopie.',
        'De app waarschuwt voordat niet-opgeslagen werk verdwijnt.',
        'Hersteld: na het openen van een ander bestand via slepen kon Opslaan over het vorige bestand heen schrijven.',
    ], en: [
        'Anonymise finds personal data, such as names, citizen service numbers and addresses, and replaces it in a copy.',
        'The app warns you before unsaved work is lost.',
        'Fixed: after opening another file by dragging, Save could overwrite the previous file.',
    ] },
    { version: '1.4.2', datum: '2026-12-21', nl: [
        'Het icoon, de blauwe kleur en de werkbalk passen bij de Informatiemanagement-app.',
    ], en: [
        'The icon, the blue colour and the toolbar match the Informatiemanagement app.',
    ] },
    { version: '1.4.1', datum: '2026-12-12', nl: [
        'De app gebruikt geen externe servers meer: alle onderdelen worden meegeleverd.',
        'Markdown Studio is open source onder de licentie EUPL-1.2.',
    ], en: [
        'The app no longer uses external servers: all components are included.',
        'Markdown Studio is open source under the EUPL-1.2 licence.',
    ] },
    { version: '1.4.0', datum: '2026-12-01', nl: [
        'PDF’s omzetten naar Markdown.',
    ], en: [
        'Convert PDFs to Markdown.',
    ] },
    { version: '1.3.0', datum: '2026-11-24', nl: [
        'Bijlagen uit de Informatiemanagement-app openen en het resultaat terugzetten.',
    ], en: [
        'Open attachments from the Informatiemanagement app and send the result back.',
    ] },
    { version: '1.2.0', datum: '2026-11-10', nl: [
        'De app heet nu Markdown Studio en is er in het Nederlands en Engels.',
        'Bij het importeren kun je de afbeeldingen uit Word meenemen.',
    ], en: [
        'The app is now called Markdown Studio and is available in Dutch and English.',
        'You can include the images when importing from Word.',
    ] },
    { version: '1.1.0', datum: '2026-11-10', nl: [
        'Word-documenten omzetten naar Markdown, en de Markdown kopiëren voor een AI-chat.',
    ], en: [
        'Convert Word documents to Markdown, and copy the Markdown for an AI chat.',
    ] },
    { version: '1.0.0', datum: '2026-10-30', nl: [
        'Eerste versie.',
    ], en: [
        'First version.',
    ] },
];
const APP_VERSION = CHANGELOG[0].version;

(() => {
    const dialog = document.getElementById('version-dialog');
    const list = document.getElementById('version-list');
    const buttons = document.querySelectorAll('.version-button');
    const el = (tag, text) => { const node = document.createElement(tag); if (text) node.textContent = text; return node; };

    function render() {
        buttons.forEach((button) => {
            button.textContent = `v${APP_VERSION}`;
            button.title = t('version.title', { v: APP_VERSION });
            button.setAttribute('aria-label', `v${APP_VERSION}, ${t('version.new')}`);
        });
        list.replaceChildren(...CHANGELOG.map((v) => {
            const section = el('section');
            const date = el('time', new Date(`${v.datum}T12:00`).toLocaleDateString(I18n.locale, { day: 'numeric', month: 'long', year: 'numeric' }));
            date.dateTime = v.datum;
            const heading = el('h3', `v${v.version} `);
            heading.append(date);
            const items = el('ul');
            items.append(...v[I18n.lang].map((text) => el('li', text)));
            section.append(heading, items);
            return section;
        }));
    }

    buttons.forEach((button) => button.addEventListener('click', () => { dialog.showModal(); list.scrollTop = 0; }));
    document.getElementById('version-close').addEventListener('click', () => dialog.close());
    document.addEventListener('languagechange', render);
    render();
})();
