/*
 * Digitoegankelijkheid checken: zoekt in een document naar wat niet voldoet aan WCAG 2.2, niveau A en AA.
 * Werkt op het document van de opgemaakte weergave (editor-model.js), zodat elke melding een plek heeft.
 *
 * Een computer kan maar een deel beoordelen. Daarom zijn er twee soorten meldingen: 'error' (voldoet niet)
 * en 'check' (kan goed zijn, de schrijver beoordeelt). Wat de app niet kan zien, staat in CRITERIA.
 */
(function (global) {
    'use strict';

    const { schema } = global.EditorModel;
    const N = schema.nodes;
    const M = schema.marks;

    /* Alle 55 succescriteria van niveau A en AA. Namen volgens de Nederlandse vertaling van het W3C.
       auto = de app zoekt mee, self = zelf nakijken, site = hangt af van waar je publiceert, none = speelt niet in tekst */
    const CRITERIA = [
        ['1.1.1', 'A', 'auto', 'Niet-tekstuele content', 'Non-text Content'],
        ['1.2.1', 'A', 'auto', 'Louter-geluid en louter-videobeeld (vooraf opgenomen)', 'Audio-only and Video-only (Prerecorded)'],
        ['1.2.2', 'A', 'auto', 'Ondertitels voor doven en slechthorenden (vooraf opgenomen)', 'Captions (Prerecorded)'],
        ['1.2.3', 'A', 'auto', 'Audiodescriptie of media-alternatief (vooraf opgenomen)', 'Audio Description or Media Alternative (Prerecorded)'],
        ['1.2.4', 'AA', 'none', 'Ondertitels voor doven en slechthorenden (live)', 'Captions (Live)'],
        ['1.2.5', 'AA', 'auto', 'Audiodescriptie (vooraf opgenomen)', 'Audio Description (Prerecorded)'],
        ['1.3.1', 'A', 'auto', 'Info en relaties', 'Info and Relationships'],
        ['1.3.2', 'A', 'self', 'Betekenisvolle volgorde', 'Meaningful Sequence'],
        ['1.3.3', 'A', 'auto', 'Zintuiglijke eigenschappen', 'Sensory Characteristics'],
        ['1.3.4', 'AA', 'site', 'Weergavestand', 'Orientation'],
        ['1.3.5', 'AA', 'none', 'Identificeer het doel van de input', 'Identify Input Purpose'],
        ['1.4.1', 'A', 'auto', 'Gebruik van kleur', 'Use of Color'],
        ['1.4.2', 'A', 'none', 'Geluidsbediening', 'Audio Control'],
        ['1.4.3', 'AA', 'self', 'Contrast (minimum)', 'Contrast (Minimum)'],
        ['1.4.4', 'AA', 'site', 'Herschalen van tekst', 'Resize Text'],
        ['1.4.5', 'AA', 'self', 'Afbeeldingen van tekst', 'Images of Text'],
        ['1.4.10', 'AA', 'site', 'Reflow', 'Reflow'],
        ['1.4.11', 'AA', 'self', 'Contrast van niet-tekstuele content', 'Non-text Contrast'],
        ['1.4.12', 'AA', 'site', 'Tekstafstand', 'Text Spacing'],
        ['1.4.13', 'AA', 'none', 'Content bij hover of focus', 'Content on Hover or Focus'],
        ['2.1.1', 'A', 'site', 'Toetsenbord', 'Keyboard'],
        ['2.1.2', 'A', 'site', 'Geen toetsenbordval', 'No Keyboard Trap'],
        ['2.1.4', 'A', 'none', 'Enkel teken sneltoetsen', 'Character Key Shortcuts'],
        ['2.2.1', 'A', 'none', 'Timing aanpasbaar', 'Timing Adjustable'],
        ['2.2.2', 'A', 'auto', 'Pauzeren, stoppen, verbergen', 'Pause, Stop, Hide'],
        ['2.3.1', 'A', 'self', 'Drie flitsen of beneden drempelwaarde', 'Three Flashes or Below Threshold'],
        ['2.4.1', 'A', 'site', 'Blokken omzeilen', 'Bypass Blocks'],
        ['2.4.2', 'A', 'auto', 'Paginatitel', 'Page Titled'],
        ['2.4.3', 'A', 'site', 'Focus volgorde', 'Focus Order'],
        ['2.4.4', 'A', 'auto', 'Linkdoel (in context)', 'Link Purpose (In Context)'],
        ['2.4.5', 'AA', 'site', 'Meerdere manieren', 'Multiple Ways'],
        ['2.4.6', 'AA', 'auto', 'Koppen en labels', 'Headings and Labels'],
        ['2.4.7', 'AA', 'site', 'Focus zichtbaar', 'Focus Visible'],
        ['2.4.11', 'AA', 'site', 'Focus niet bedekt (minimum)', 'Focus Not Obscured (Minimum)'],
        ['2.5.1', 'A', 'none', 'Aanwijzergebaren', 'Pointer Gestures'],
        ['2.5.2', 'A', 'none', 'Aanwijzerannulering', 'Pointer Cancellation'],
        ['2.5.3', 'A', 'none', 'Label in naam', 'Label in Name'],
        ['2.5.4', 'A', 'none', 'Bewegingsactivering', 'Motion Actuation'],
        ['2.5.7', 'AA', 'none', 'Sleepbewegingen', 'Dragging Movements'],
        ['2.5.8', 'AA', 'site', 'Grootte van het aanwijsgebied (minimum)', 'Target Size (Minimum)'],
        ['3.1.1', 'A', 'auto', 'Taal van de pagina', 'Language of Page'],
        ['3.1.2', 'AA', 'auto', 'Taal van onderdelen', 'Language of Parts'],
        ['3.2.1', 'A', 'none', 'Bij focus', 'On Focus'],
        ['3.2.2', 'A', 'none', 'Bij input', 'On Input'],
        ['3.2.3', 'AA', 'site', 'Consistente navigatie', 'Consistent Navigation'],
        ['3.2.4', 'AA', 'site', 'Consistente identificatie', 'Consistent Identification'],
        ['3.2.6', 'A', 'site', 'Consistente hulp', 'Consistent Help'],
        ['3.3.1', 'A', 'none', 'Foutidentificatie', 'Error Identification'],
        ['3.3.2', 'A', 'none', 'Labels of instructies', 'Labels or Instructions'],
        ['3.3.3', 'AA', 'none', 'Foutsuggestie', 'Error Suggestion'],
        ['3.3.4', 'AA', 'none', 'Foutpreventie (wettelijk, financieel, gegevens)', 'Error Prevention (Legal, Financial, Data)'],
        ['3.3.7', 'A', 'none', 'Overbodige invoer', 'Redundant Entry'],
        ['3.3.8', 'AA', 'none', 'Toegankelijke authenticatie (minimum)', 'Accessible Authentication (Minimum)'],
        ['4.1.2', 'A', 'site', 'Naam, rol, waarde', 'Name, Role, Value'],
        ['4.1.3', 'AA', 'none', 'Statusberichten', 'Status Messages'],
    ].map(([id, level, kind, nl, en]) => ({ id, level, kind, name: { nl, en } }));

    /* ---- Herkennen ---- */
    const plain = (s) => s.replace(/[\s\u00a0\ufffc\u200b]+/g, ' ').trim();
    const FILE_NAME = /^[^\s/]+\.(png|jpe?g|gif|webp|svg|bmp|tiff?|emf|wmf|heic)$/i;
    const EMPTY_ALT = /^(de |een |the |an? )?(afbeelding|afb|plaatje|foto|figuur|fig|grafiek|diagram|schermafbeelding|schermafdruk|logo|icoon|image|img|picture|photo|figure|chart|graph|graphic|screenshot|icon|untitled|naamloos)[\s._-]*\d*\.?$/i;
    const EMPTY_LINK = /^((klik|druk|kijk|lees|zie|ga) )?(hier|hierheen|deze link|deze pagina|link|website|site|pagina|lees meer|lees verder|verder lezen|meer|meer info|meer informatie|meer weten|bekijk|bekijken|download|downloaden|open|openen|document|bijlage|bron)$|^((click|press|read|see|go) )?(here|this link|this page|link|website|page|read more|more|more info|more information|learn more|view|download|open|document|attachment|source)$/i;
    const URL_TEXT = /^(https?:\/\/|www\.[^/\s]+\/)\S+$/i;
    const MEDIA = /^https?:\/\/([\w-]+\.)*(youtube\.com|youtu\.be|youtube-nocookie\.com|vimeo\.com)\/|\.(mp4|m4v|mov|webm|avi|mp3|wav|m4a|ogg)([?#]|$)/i;
    const PLACEHOLDER = /\[(afbeelding|image)\]/i;
    const SIDE = 'linksboven|rechtsboven|linksonder|rechtsonder|hiernaast';
    const SENSORY = [
        new RegExp(`\\b(klik|zie|kies|druk|gebruik|knop|menu|kader|tabel|figuur|afbeelding)\\b[^.!?\\n]{0,40}\\b(${SIDE}|aan de (linker|rechter)(kant|zijde)|(?<!\\b(de|deze|alle|onderstaande|volgende|onze|meer|via) )links(?! (naar|over|van de|op de)\\b)|rechts)\\b`, 'i'),
        new RegExp(`\\b(${SIDE})\\b[^.!?\\n]{0,30}\\b(knop|menu|kader|tabel|figuur|afbeelding)\\b`, 'i'),
        /\b(ronde|vierkante|driehoekige|grote|kleine) (knop|icoon|pictogram|symbool)\b/i,
        /\b(click|see|select|press|button|menu|box|table|figure)\b[^.!?\n]{0,40}\b(on the (left|right)|(top|bottom)[ -](left|right)|to the (left|right))\b/i,
        /\b(round|square|triangular) (button|icon|symbol)\b/i,
    ];
    const KLEUR = 'rode?|rood|groene?|blauwe?|gele|geel|oranje|paarse?|grijze?|grijs|roze';
    const COLOUR = [
        new RegExp(`\\b(${KLEUR}) ((?:gemarkeerd|gearceerd|gekleurd|gedrukt|weergegeven|aangegeven)e?|tekst|letters|cijfers|veld|velden|vak|vakje|vakjes|vakken|vlak|vlakken|cel|cellen|regel|regels|rij|rijen|kolom|kolommen|balk|balken|stip|stippen|bolletje|bolletjes|knop|markering)\\b`, 'i'),
        /\b(in het|met) (rood|groen|blauw|geel|oranje|paars|grijs)\b/i,
        /\b(rood|groen|blauw|geel|oranje|paars|grijs)( is|:| =| betekent| staat voor)(?=\s|$)/i,
        /\b(red|green|blue|yellow|orange|purple|gr[ea]y) (highlighted|shaded|marked|text|letters|figures|fields?|box|boxes|cells?|rows?|columns?|bars?|dots?|button)\b/i,
        /\b(shown|marked|highlighted|printed|shaded) in (red|green|blue|yellow|orange|purple|gr[ea]y)\b/i,
    ];
    const BULLET = /^[ \u00a0\t]*[•·▪■●○◦‣∙–—][ \u00a0\t]+(?=\S)/;
    const LETTER = /^[ \u00a0]*([a-z])[.)][ \u00a0]+(?=\S)/i;

    const WORDS = {
        nl: 'de het een en van is dat niet zijn op voor met aan wordt worden ook bij deze die te door naar om als maar er kan heeft uit wij ons je',
        en: 'the of and to is that for with are this it be was not on as by from or have has will can you we our which their in an at',
        de: 'der die das und ist nicht ein eine einer mit für von den dem auf zu im wird werden auch sich sind wir als bei nach oder',
        fr: 'le la les des et est une un dans pour que qui pas sur avec du au aux sont nous vous par plus ce cette de en',
    };
    const SETS = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [k, new Set(v.split(' '))]));
    const wordsOf = (text) => text.toLowerCase().match(/\p{L}+/gu) || [];
    // De taal van een stuk tekst, of null als dat niet duidelijk is
    function detect(text) {
        const words = wordsOf(text);
        if (words.length < 12) return null;
        const score = Object.entries(SETS).map(([lang, set]) => [lang, words.filter((w) => set.has(w)).length]).sort((a, b) => b[1] - a[1]);
        const [[lang, best], [, second]] = score;
        return best >= 3 && best / words.length > 0.15 && best >= second * 1.6 ? lang : null;
    }

    // Tekst van een alinea waarin elk teken precies op zijn eigen plek staat
    const textOf = (node) => node.textBetween(0, node.content.size, '', (n) => (n.type === N.hard_break ? '\n' : '\ufffc'));

    // Koppelingen in een alinea: { from, to, href, text, images }
    function linksIn(node, start) {
        const out = [];
        node.forEach((child, offset) => {
            const mark = M.link.isInSet(child.marks);
            if (!mark) return;
            const from = start + offset;
            const last = out[out.length - 1];
            const link = last && last.to === from && last.mark.eq(mark) ? last : { from, to: from, mark, href: mark.attrs.href, text: '', images: [] };
            if (link !== last) out.push(link);
            link.to = from + child.nodeSize;
            if (child.isText) link.text += child.text;
            else if (child.type === N.image) link.images.push(child);
        });
        return out;
    }
    const allBold = (node) => {
        let some = false;
        let all = true;
        node.forEach((c) => {
            if (c.isText && !c.text.trim()) return;
            if (c.isText && M.strong.isInSet(c.marks)) some = true; else all = false;
        });
        return some && all;
    };
    const looksLikeHeading = (node) => node.type === N.paragraph && allBold(node) && plain(node.textContent).length <= 100 && !/[.:;,!]$/.test(plain(node.textContent));

    /*
     * Geeft een lijst meldingen: { rule, level, sc, from, to, text, vars, fix, key }.
     * from/to is de plek in het document; ontbreekt die, dan gaat de melding over het hele document.
     * made: teksten van koppen die net met de knop zijn gemaakt; die tellen niet mee voor het volgende kopniveau.
     */
    function check(doc, { fileName = '', untitled = '', appLang = 'nl', made = new Set() } = {}) {
        const found = [];
        const add = (level, rule, sc, place, extra = {}) => {
            const text = plain(extra.text || '');
            found.push({ level, rule, sc, ...place, vars: {}, fix: null, ...extra, text, key: `${rule}|${extra.id || text}` });
        };
        const at = (pos, node) => ({ from: pos, to: pos + node.nodeSize });

        // Het hele document
        const all = [];
        doc.descendants((n) => { if (n.type === N.code_block) return false; if (n.isTextblock) { all.push(textOf(n)); return false; } return true; });
        const words = wordsOf(all.join(' ')).length;
        const docLang = words >= 30 ? detect(all.join(' ')) : null;
        const base = fileName.replace(/\.(md|markdown)$/i, '').trim();
        if (words && (!base || fileName === untitled || /^(naamloos|untitled|nieuw|new|document|scan|kopie|copy|test)([\s._-]|van|of|\d)*$/i.test(base))) add('check', 'title', ['2.4.2'], {}, { text: base });
        if (docLang && docLang !== appLang) add('check', 'language', ['3.1.1'], {}, { vars: { lang: docLang, app: appLang }, fix: /^(nl|en)$/.test(docLang) ? { type: 'appLanguage', lang: docLang } : null, id: docLang });

        // Koppen
        const headings = [];
        doc.descendants((node, pos) => {
            if (node.type === N.heading) headings.push({ node, pos, level: node.attrs.level, text: plain(textOf(node)) });
            return !node.isTextblock;
        });
        const filled = headings.filter((h) => h.text || h.node.childCount);
        if (!filled.length && words > 250) add('check', 'noHeadings', ['1.3.1'], {});
        const path = [{ level: 0, seen: new Set() }]; // de koppen waar we onder zitten, met de koppen die daar al staan
        let previous = 0;
        let hasTop = false;
        headings.forEach((h, i) => {
            const place = at(h.pos, h.node);
            if (!h.text && !h.node.childCount) { add('error', 'emptyHeading', ['1.3.1', '2.4.6'], place, { id: String(i), fix: { type: 'paragraph' } }); return; }
            if (!previous && h.level !== 1) add('check', 'firstHeading', ['1.3.1'], place, { text: h.text, vars: { level: h.level }, fix: { type: 'heading', level: 1 } });
            else if (previous && h.level > previous + 1) add('check', 'headingSkip', ['1.3.1'], place, { text: h.text, vars: { from: previous, to: h.level }, fix: { type: 'heading', level: previous + 1 } });
            if (h.level === 1) {
                if (hasTop) add('check', 'secondTitle', ['1.3.1'], place, { text: h.text, fix: { type: 'heading', level: 2 } });
                hasTop = true;
            }
            while (path.length > 1 && path[path.length - 1].level >= h.level) path.pop();
            const { seen } = path[path.length - 1];
            const name = h.text.toLowerCase();
            if (name && seen.has(name)) add('check', 'sameHeading', ['2.4.6'], place, { text: h.text });
            seen.add(name);
            path.push({ level: h.level, seen: new Set() });
            previous = h.level;
        });

        // Vette alinea's die als kop bedoeld lijken, en lijsten die met losse tekens zijn gemaakt
        let under = 0;
        let list = null;
        const closeList = () => {
            if (list && list.lines > 1) add('check', 'fakeList', ['1.3.1'], { from: list.from, to: list.to }, { text: list.text, fix: list.bullets ? { type: 'list' } : null });
            list = null;
        };
        doc.forEach((node, pos, index) => {
            if (node.type === N.heading) { if (!made.has(plain(textOf(node)))) under = node.attrs.level; closeList(); return; }
            if (node.type !== N.paragraph) { closeList(); return; }
            const next = index + 1 < doc.childCount ? doc.child(index + 1) : null;
            if (looksLikeHeading(node) && next && !(next.type === N.paragraph && (!next.childCount || looksLikeHeading(next)))) {
                const level = Math.min(6, (under || 1) + 1);
                add('check', 'fakeHeading', ['1.3.1'], at(pos, node), { text: textOf(node), fix: { type: 'heading', level, made: true } });
            }
            const lines = textOf(node).split('\n').filter((l) => l.trim());
            const bullets = lines.length > 0 && lines.every((l) => BULLET.test(l));
            const letters = lines.map((l) => (LETTER.exec(l) || [])[1]);
            const expected = (list && !list.bullets ? list.lines : 0) + 97;
            const lettered = lines.length > 0 && letters.every((c, i) => c && c.toLowerCase().charCodeAt(0) === expected + i);
            if (bullets || lettered) {
                if (list && list.bullets !== bullets) closeList();
                if (!list) list = { from: pos, lines: 0, text: lines[0], bullets };
                list.lines += lines.length;
                list.to = pos + node.nodeSize;
            } else closeList();
        });
        closeList();

        // Tekst, koppelingen, afbeeldingen en tabellen
        const targets = new Map();
        doc.descendants((node, pos) => {
            if (node.type === N.code_block) return false;
            if (node.type === N.raw_block || node.type === N.html_inline) {
                const raw = node.attrs.raw.replace(/<!--[\s\S]*?-->/g, '');
                if (/<img\b(?![^>]*\salt\s*=)[^>]*>/i.test(raw)) add('error', 'htmlImage', ['1.1.1'], at(pos, node), { text: raw.slice(0, 120) });
                if (/<(video|audio)\b/i.test(raw)) add('check', 'media', ['1.2.1', '1.2.2', '1.2.3', '1.2.5'], at(pos, node), { text: raw.slice(0, 120) });
                return false;
            }
            if (node.type === N.table) {
                const empty = [];
                node.firstChild.forEach((cell, _, c) => { let atom = false; cell.descendants((n) => { if (n.isAtom && !n.isText && n.type !== N.hard_break) atom = true; }); if (!atom && !plain(cell.textContent)) empty.push(c); });
                const size = node.firstChild.childCount;
                const shown = node.textBetween(0, node.content.size, ' ').slice(0, 80);
                const head = { from: pos + 1, to: pos + 1 + node.firstChild.nodeSize };
                if (empty.length === size) add('error', 'tableHeader', ['1.3.1'], head, { text: shown });
                else if (empty.some((c) => c > 0)) add('check', 'tableHeaderPart', ['1.3.1'], head, { text: plain(node.firstChild.textBetween(0, node.firstChild.content.size, ' ')) });
                return true;
            }
            if (!node.isTextblock) return true;

            const start = pos + 1;
            node.forEach((child, offset) => {
                if (child.type !== N.image) return;
                const { src, alt } = child.attrs;
                const place = at(start + offset, child);
                const id = `${src.length}|${src.slice(-60)}`;
                const text = plain(alt);
                const name = /^data:/i.test(src) ? '' : src.split(/[/?#]/).filter(Boolean).pop() || '';
                if (!text) add('error', 'noAlt', ['1.1.1'], place, { text: name, id, fix: { type: 'image' }, ignore: 'decorative' });
                else if (FILE_NAME.test(text) || EMPTY_ALT.test(text) || /^img-\d+$/i.test(text)) add('error', 'badAlt', ['1.1.1'], place, { text, id, fix: { type: 'image' } });
                else if (text.length > 250) add('check', 'longAlt', ['1.1.1'], place, { text, id, fix: { type: 'image' }, vars: { n: text.length } });
                if (/^data:image\/gif|\.gif([?#]|$)/i.test(src)) add('check', 'gif', ['2.2.2', '2.3.1'], place, { text: text || name, id });
            });

            for (const link of linksIn(node, start)) {
                const place = { from: link.from, to: link.to };
                const text = plain(link.text);
                const fix = link.images.length ? null : { type: 'link' };
                if (MEDIA.test(link.href)) add('check', 'media', ['1.2.1', '1.2.2', '1.2.3', '1.2.5'], place, { text: text || link.href, id: link.href });
                if (!text) {
                    if (!link.images.length) add('error', 'emptyLink', ['2.4.4'], place, { text: link.href, fix });
                    continue;
                }
                const bare = text.replace(/[\s.…:>»→!]+$/, '');
                if (EMPTY_LINK.test(bare)) add('check', 'vagueLink', ['2.4.4'], place, { text, id: `${text}|${link.href}`, fix });
                else if (URL_TEXT.test(text)) add('check', 'urlLink', ['2.4.4'], place, { text, fix });
                else {
                    const name = text.toLowerCase();
                    const href = link.href.replace(/\/$/, '');
                    if (!targets.has(name)) targets.set(name, href);
                    else if (targets.get(name) !== href) add('check', 'sameLink', ['2.4.4'], place, { text, id: `${text}|${href}`, fix });
                }
            }

            const text = textOf(node);
            const match = (list, rule, sc) => {
                for (const re of list) {
                    const m = re.exec(text);
                    if (m) { add('check', rule, sc, { from: start + m.index, to: start + m.index + m[0].length }, { text: m[0], id: text.slice(0, 200) }); return; }
                }
            };
            match([PLACEHOLDER], 'lostImage', ['1.1.1']);
            match(SENSORY, 'sensory', ['1.3.3']);
            match(COLOUR, 'colour', ['1.4.1']);
            const lang = docLang && detect(text);
            if (lang && lang !== docLang) add('check', 'languagePart', ['3.1.2'], { from: start, to: start + node.content.size }, { text, vars: { lang } });
            return false;
        });

        const order = { error: 0, check: 1 };
        return found.map((f, i) => ({ ...f, i })).sort((a, b) => order[a.level] - order[b.level] || (a.from ?? -1) - (b.from ?? -1) || a.i - b.i);
    }

    // Wat de schrijver zelf moet beoordelen; alleen wat in dit document speelt
    function questions(doc) {
        let image = false;
        doc.descendants((n) => { if (n.type === N.image) image = true; return !image; });
        return [
            ...(image ? [{ id: 'altFits', sc: ['1.1.1'] }, { id: 'imageText', sc: ['1.4.5'] }, { id: 'imageContrast', sc: ['1.4.3', '1.4.11'] }] : []),
            { id: 'order', sc: ['1.3.2'] },
            { id: 'headings', sc: ['2.4.6'] },
        ];
    }

    global.Accessibility = { CRITERIA, check, questions, detect, BULLET };
})(window);
