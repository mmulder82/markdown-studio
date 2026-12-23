/*
 * Persoonsgegevens herkennen en vervangen in Markdown.
 *
 * Alles gebeurt in de browser. Het herkennen werkt met vaste patronen en controles (elfproef voor een
 * BSN, mod 97 voor een IBAN) en, voor namen, met aanwijzingen in de tekst: een aanhef, voorletters,
 * een veelvoorkomende voornaam of een regel als "Contactpersoon: …". Dat mist altijd iets. Daarom is de
 * uitkomst een voorstel dat de gebruiker zelf nakijkt.
 *
 *   const text = Anonymize.prepare(markdown);        // mailto:/tel:-links worden gewone tekst
 *   const items = Anonymize.analyze(text, { terms }); // [{ id, type, nr, value, variants, hits }]
 *   Anonymize.apply(text, items, (item) => `[PERSOON ${item.nr}]`);
 */
(function (global) {
    'use strict';

    const TYPES = ['person', 'email', 'phone', 'bsn', 'iban', 'address', 'birthdate', 'custom'];

    // Veelvoorkomende voornamen. Namen die ook een gewoon woord zijn, staan in AMBIGUOUS: die tellen
    // alleen mee als er een achternaam op volgt.
    const FIRST_NAMES = new Set((
        'Aad Aafke Abdel Abdullah Achmed Adam Adriaan Adrie Agnes Ahmed Aicha Aisha Albert Alex Alexander Ali Alice Alie Amber Amina Amira ' +
        'Amy André Andrea Andries Angela Angelique Anita Anja Anke Ank Ann Anna Anne Annelies Anneke Annemarie Annemiek Annet Annette Annie ' +
        'Anouk Ans Anton Antoinette Antoon Arend Arie Arjan Arjen Arnold Arno Arthur Astrid Ayşe Ayse Barbara Bart Bastiaan Beatrix Bea Ben ' +
        'Berend Bernadette Bernard Bert Betty Bianca Bilal Björn Boudewijn Bram Brenda Brian Britt Bruno Carina Carla Carlo Carolien Carolina ' +
        'Caroline Cas Casper Catharina Cees Chantal Charlotte Chris Christa Christian Christiaan Christine Cindy Claudia Coen Cor Corina ' +
        'Corine Corrie Cornelis Daan Daniël Daniel Daniëlle Danielle Danny David Debbie Dennis Desiree Diana Diederik Dieuwertje Dirk Donald ' +
        'Dorien Doris Dylan Eddy Edith Edwin Eefje Eelco Elena Eline Elisabeth Elise Elizabeth Ellen Elly Els Elsbeth Emiel Emile Emma Emre ' +
        'Eric Erica Erik Erika Ernst Erwin Esmee Esther Eva Evelien Evert Fabian Fatih Fatima Fatma Femke Fenna Ferdinand Ferry Fleur Floor ' +
        'Floris Frank Frans Franciscus Fred Freek Frederik Frits Geert Geertje Geertruida Gerald Gerard Gerben Gerda Gerrit Gert Gertjan ' +
        'Gijs Gijsbert Gina Greet Guus Hanna Hannah Hanneke Hans Hanny Harm Harold Harrie Harry Hassan Hatice Heidi Hein Helen Helena Hendrik ' +
        'Hendrika Henk Henny Henri Herman Hester Hetty Hilda Hilde Hugo Huub Ibrahim Ida Ilse Imke Ina Ineke Inge Ingeborg Ingrid Irene Iris ' +
        'Irma Isa Isabel Isabelle Ivo Jaap Jacco Jack Jacob Jacoba Jacqueline Jacques Jan Jana Janneke Janine Janna Jannie Jantine Jasmijn ' +
        'Jasper Jean Jeanette Jelle Jenny Jeroen Jesse Jessica Jet Jim Jip Jits Joan Joanna Jochem Joep Johan Johanna Johannes John Johnny ' +
        'Jolanda Jolien Joop Joost Joris Jos José Jose Josephine Josien Joyce Judith Julia Juliette Jules Julian Jurgen Jurriaan Justin Karel ' +
        'Karen Karin Karlijn Kasper Kathleen Katja Kees Kelly Kemal Kevin Khadija Kim Kirsten Klaas Klaartje Koen Koos Krijn Kristel Lara Lars ' +
        'Laura Lauren Laurens Leendert Leen Leo Leon Leonie Leontien Levi Lia Lianne Lieke Lies Liesbeth Lieve Linda Lisa Lisette Lizzy Loes ' +
        'Lotte Louis Louise Luc Lucas Lucia Lucie Lucy Luuk Lydia Maaike Maarten Maartje Machteld Madelon Marc Marcel Marco Margot Margreet ' +
        'Margriet Maria Marian Marianne Marieke Mariëlle Marielle Marije Marijke Marijn Marina Marion Mariska Marjan Marjolein Marjolijn Mark ' +
        'Marko Marleen Marlies Marloes Marlous Martijn Martin Martine Mary Maryam Mathieu Matthijs Matthias Maud Maurice Maurits Max Mehmet ' +
        'Melanie Melissa Menno Merel Merijn Michael Michel Michelle Michiel Mieke Mies Mike Mila Milan Milou Mirjam Miranda Mohamed Mohammed ' +
        'Mohammad Mona Monique Mustafa Myrthe Nadia Nancy Naomi Natalie Natasja Nathalie Nick Nico Nicole Niels Niek Nienke Nina Noa Noah ' +
        'Noor Noortje Nora Norbert Olaf Olga Olivier Omar Oscar Otto Pascal Patricia Patrick Paul Paula Pauline Peter Petra Philip Piet Pieter ' +
        'Pieternel Pim Quinten Rachel Rachid Ramon Raymond Rebecca Reinier Remco Remy Renate René Rene Renske Riet Rianne Richard Rick Rik ' +
        'Rob Robbert Robert Robin Roderick Roel Roeland Roelof Roland Rolf Romy Ron Ronald Rosa Rosalie Rosanne Ruben Rudolf Rutger Ruth Ruud ' +
        'Saar Sabine Said Samira Samuel Sander Sandra Sanne Sara Sarah Saskia Sebastiaan Serge Sharon Sietse Sigrid Silvia Simon Simone Sjaak ' +
        'Sjoerd Sjors Sofie Sonja Sophie Stan Stefan Stefanie Stella Stephan Steven Stijn Susan Susanne Suzan Suzanne Sven Sylvia Tamara Tanja ' +
        'Teun Theo Thea Theresa Thijs Thirza Thomas Tijmen Tim Timo Tineke Tjeerd Tobias Tom Toon Truus Tycho Ursula Valerie Vera Victor ' +
        'Vincent Walter Wendy Wessel Wiebe Wietske Wilbert Wilco Wilhelmina Willem Willemijn Wilma Wim Wouter Xander Yannick Yasmin Yasmina ' +
        'Youssef Yusuf Yvette Yvonne Zeynep Zoë'
    ).split(/\s+/));
    const AMBIGUOUS = new Set(('Bas Beer Bo Dick Fien Gust Guido Jade Job Joy Kai Kiki Lot Madelief Merle Mees Nel Niko Pien Puck Rein Rita Roos ' +
        'Rose Sam Sem Siem Sil Storm Ties Tess Tina Ton Trees Victoria Wil Willy').split(/\s+/));

    const L = '(?<![\\p{L}\\p{N}])';   // begin van een woord, ook na letters met accenten
    const R = '(?![\\p{L}\\p{N}])';
    const PREFIX = "(?:van der|van den|van de|van het|van 't|van ’t|in 't|in ’t|in de|op den|op de|op 't|op ’t|uit de|uit den|von der|von|van|de la|de|der|den|ten|ter|te|'t|’t|el|al|la|le|du|di|da|dos|ben|bin)";
    const WORD = "\\p{Lu}[\\p{Ll}\\p{M}]+(?:['’]\\p{L}+)?(?:\\p{Lu}\\p{Ll}+)?";
    const LAST = `${WORD}(?:\\s?-\\s?${WORD})?`;
    const SURNAME = `(?:${PREFIX} |${PREFIX} ${PREFIX} )?${LAST}`;
    const INITIALS = '(?:\\p{Lu}[hj]?\\.[ ]?){1,6}';

    // Woorden met een hoofdletter die geen (achter)naam zijn
    const NOT_A_NAME = new Set((
        'Gemeente College Afdeling Team Directie Ministerie Provincie Stichting Raad Commissie Rijk Vereniging Bureau Dienst Domein Cluster ' +
        'Sector Project Programma De Het Een En Of In Op Aan Van Voor Met Bij Dit Dat Deze Die Wij We Ik Je Jij Hij Zij Ze Er Als Is Zijn Heeft ' +
        'Heer Mevrouw Wethouder Burgemeester Secretaris Griffie Griffier Informatie Informatiemanager Beheer Beheerder Datum Onderwerp Bijlage ' +
        'Bijlagen Inleiding Bestuur Organisatie Waterschap Veiligheidsregio Rijkswaterstaat Alle Allen Geachte Beste Hoofd Manager Adviseur ' +
        'Projectleider Teamleider Januari Februari Maart April Mei Juni Juli Augustus September Oktober November December Maandag Dinsdag ' +
        'Woensdag Donderdag Vrijdag Zaterdag Zondag Telefoon Tel Mobiel Mail Email Adres Functie Naam Postbus The And'
    ).split(/\s+/));

    const LABELS = '(?:Naam|Voornaam|Achternaam|Van|Aan|Cc|CC|Bcc|Contactpersoon|Contact|Behandelaar|Behandeld door|Auteurs?|Opgesteld door|Opsteller|Aanwezig(?:en)?|Afwezig(?:en)?|Afgemeld|Notulist|Voorzitter|Verslag|Aanvrager|Melder|Inwoner|Cliënt|Client|Eigenaar|Opdrachtgever|Projectleider|Name|From|To|Contact person|Author|Present|Absent)';

    function normalize(s) {
        return s.replace(/\\/g, '').replace(/\s+/g, ' ').trim();
    }

    function digits(s) { return s.replace(/\D/g, ''); }

    // Elfproef voor een burgerservicenummer
    function isBsn(value) {
        const d = digits(value).padStart(9, '0');
        if (d.length !== 9 || /^0+$/.test(d) || /^(\d)\1+$/.test(d)) return false;
        let sum = 0;
        for (let i = 0; i < 9; i++) sum += Number(d[i]) * (i === 8 ? -1 : 9 - i);
        return sum % 11 === 0;
    }

    function isIban(value) {
        const v = value.replace(/\s/g, '').toUpperCase();
        if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v)) return false;
        const moved = v.slice(4) + v.slice(0, 4);
        let rest = 0;
        for (const ch of moved) {
            const n = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
            for (const c of n) rest = (rest * 10 + Number(c)) % 97;
        }
        return rest === 1;
    }

    // [tekst](mailto:adres) en [tekst](tel:nummer) worden gewone tekst: anders staat hetzelfde
    // gegeven er dubbel en breekt een vervanging de link.
    function prepare(markdown) {
        return String(markdown)
            .replace(/\[([^\]\n]*)\]\((?:mailto|tel):([^)\s]*)[^)\n]*\)/gi, (m, label, target) => {
                let dest = target.split('?')[0];
                try { dest = decodeURIComponent(dest); } catch (e) { /* laat staan zoals het is */ }
                const same = normalize(label).toLowerCase() === dest.toLowerCase() || (digits(label).length > 6 && digits(label).slice(-9) === digits(dest).slice(-9));
                return same || !label.trim() ? dest : `${label} (${dest})`;
            })
            .replace(/<mailto:([^>\s]+)>/gi, '$1');
    }

    function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

    // Naam uit elkaar halen: voornaam/voorletters en achternaam (met tussenvoegsel)
    function parseName(value) {
        const v = normalize(value);
        const ini = v.match(new RegExp(`^(${INITIALS})\\s*(.+)$`, 'u'));
        if (ini) return { first: '', initial: ini[1][0], last: ini[2].trim() };
        const parts = v.split(' ');
        if (parts.length === 1) {
            return FIRST_NAMES.has(v) || AMBIGUOUS.has(v) ? { first: v, initial: v[0], last: '' } : { first: '', initial: '', last: v };
        }
        // Begint het met een tussenvoegsel, dan is het alleen een achternaam
        if (new RegExp(`^${PREFIX} `, 'iu').test(v)) return { first: '', initial: '', last: v };
        return { first: parts[0], initial: parts[0][0], last: parts.slice(1).join(' ') };
    }

    function analyze(text, { terms = [] } = {}) {
        const taken = [];                       // bezette stukken tekst, zodat niets dubbel telt
        const raw = [];                         // { type, value, start, end }
        const free = (s, e) => !taken.some((x) => s < x[1] && e > x[0]);
        const add = (type, start, end) => {
            if (end <= start || !free(start, end)) return false;
            taken.push([start, end]);
            raw.push({ type, value: normalize(text.slice(start, end)), start, end });
            return true;
        };
        const scan = (type, source, { flags = 'gu', group = 0, test } = {}) => {
            const re = new RegExp(source, flags.includes('d') ? flags : flags + 'd');
            for (const m of text.matchAll(re)) {
                if (!m.indices[group]) continue;
                const [s, e] = m.indices[group];
                if (test && !test(text.slice(s, e), m)) continue;
                add(type, s, e);
            }
        };

        // Eigen woorden gaan voor: die heeft de gebruiker zelf opgegeven
        for (const term of terms) {
            const v = normalize(term);
            if (v) scan('custom', L + escapeRegExp(v).replace(/ /g, '\\s+') + R, { flags: 'giu' });
        }

        scan('iban', `${L}[A-Z]{2}\\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?${R}`, { test: isIban });
        // Een lange reeks erachter kan de IBAN hierboven ongeldig maken; Nederlandse IBAN's hebben een vaste lengte
        scan('iban', `${L}NL\\d{2} ?[A-Z]{4}(?: ?\\d){10}${R}`, { test: isIban });
        scan('email', '(?<![\\p{L}\\p{N}._%+-])(?:[\\p{L}\\p{N}._%+-]|\\\\[_*-])+@(?:[\\p{L}\\p{N}-]+\\.)+\\p{L}{2,}');
        const notDate = (v) => !/^\d{2}[-\s]\d{2}[-\s](?:19|20)\d{2}/.test(v);
        scan('phone', '(?<![\\p{L}\\p{N}.,/-])(?:\\+|00)[1-9]\\d{0,2}[ -]?(?:\\(0\\)[ -]?)?\\d(?:[ -]{0,3}\\d){7,10}' + R);
        scan('phone', '(?<![\\p{L}\\p{N}.,/-])\\(0\\d{1,3}\\)(?:[ -]{0,3}\\d){6,8}' + R, { test: (v) => digits(v).length === 10 });
        scan('phone', '(?<![\\p{L}\\p{N}.,/-])0[1-9](?:[ -]{0,3}\\d){8}' + R, { test: notDate });
        scan('bsn', `${L}(?:BSN|bsn|Bsn|[Bb]urgerservicenummer|[Ss]ofinummer)[^\\d\\n]{0,20}(\\d(?:[ .]?\\d){7,8})${R}`, { group: 1 });
        scan('bsn', '(?<![\\p{L}\\p{N}.,/-])\\d{3}[ .]?\\d{3}[ .]?\\d{3}(?![\\p{L}\\p{N}]|[.,]\\d)', { test: (v, m) => isBsn(v) && !/(?:€|EUR)\s*$/.test(text.slice(Math.max(0, m.index - 6), m.index)) });

        const date = '\\d{1,2}[-/. ](?:\\d{1,2}|\\p{L}{3,9})[-/. ]\\d{2,4}|\\d{4}-\\d{2}-\\d{2}';
        scan('birthdate', `(?:[Gg]eb(?:oren|oortedatum)?\\.?|[Dd]ate of birth|[Bb]orn)[^\\d\\n]{0,15}(${date})${R}`, { group: 1 });

        const street = "(?:[Ss]traat|[Ll]aan|[Ww]eg|[Pp]lein|[Kk]ade|[Gg]racht|[Dd]ijk|[Ss]ingel|[Hh]of|[Pp]ad|[Ss]teeg|[Dd]reef|[Mm]arkt|[Ll]aantje|[Bb]rink|[Oo]ever|[Ww]al|[Hh]aven|[Bb]urg|[Kk]amp|[Ee]rf|[Pp]lantsoen|[Ss]traatweg)";
        const nr = '\\d{1,5}(?: ?[a-zA-Z](?![\\p{L}]))?(?:[-/ ]\\d{1,4}(?![\\d-]))?';
        const postcode = '[1-9]\\d{3} ?[A-Z]{2}(?![\\p{L}\\p{N}])';
        const place = `(?:,? +(?:\\p{Lu}[\\p{L}'’-]+)(?: (?:aan|den|de|op|bij|en|\\p{Lu}[\\p{L}'’-]+)(?= ?\\p{Lu}| ?[\\p{Ll}]+ \\p{Lu}))*(?: \\p{Lu}[\\p{L}'’-]+)?)?`;
        const streetName = `(?:(?:\\p{Lu}[\\p{L}'’-]*|\\p{Lu}\\p{Ll}{0,4}\\.|van|de|der|den|het) ){0,4}(?:\\p{Lu}[\\p{L}'’-]*)?${street}`;
        scan('address', `${L}${streetName} ${nr}(?:[ ,]*\\n?[ ]*${postcode}${place})?`, {
            // "de weg 3" is geen adres: er moet een hoofdletter in de straatnaam zitten
            test: (v) => /\p{Lu}/u.test(v.split(/\d/)[0]) && !/^(?:Op|In|Aan|Bij|Van|Naar|Langs|Via|Voor|Dit|Deze|Die|Dat|Een) /.test(v),
        });
        scan('address', `${L}${postcode}(?: ?,? ?${nr}(?![\\d-]))?${place}`, { test: (v) => !/^\d{4} ?(?:EU|BV|NV|SA|SD|SS)/.test(v) });

        /* Namen */
        const okName = (v) => {
            const words = normalize(v).split(/[ -]/).filter((w) => /^\p{Lu}\p{Ll}/u.test(w));
            return words.length > 0 && !NOT_A_NAME.has(words[0]) && !NOT_A_NAME.has(words[words.length - 1]);
        };
        const title = '(?:[Dd]e [Hh]eer|[Dd]hr\\.?|[Mm]evrouw|[Mm]evr\\.?|[Mm]w\\.?|[Mm]eneer|[Dd]rs\\.?|[Ii]r\\.|[Ii]ng\\.|[Mm]r\\.|[Dd]r\\.|[Pp]rof\\.|[Ww]ethouder|[Bb]urgemeester|[Gg]emeentesecretaris|[Rr]aadslid|Mrs?\\.?|Ms\\.?)';
        const fullName = `(?:${INITIALS}(?:\\(${WORD}\\) )?)?(?:${WORD} ){0,2}${SURNAME}`;
        // Kop met letter ("## A. Inleiding") is geen naam
        const inHeading = (m) => /(?:^|\n)#{1,6} +[*_]*$/.test(text.slice(Math.max(0, m.index - 12), m.index));
        const company = (v) => /^(?:B\. ?V|N\. ?V|V\. ?O|S\. ?A)\./.test(v);

        scan('person', `${L}(?:${title} ){1,3}(${INITIALS}${SURNAME}|(?:${WORD} )?${SURNAME})${R}`, {
            group: 1, test: (v) => okName(v),
        });
        scan('person', `${L}${INITIALS}(?:\\(${WORD}\\) ?)?${SURNAME}${R}`, {
            test: (v, m) => okName(v) && !inHeading(m) && !company(v),
        });
        const known = (v) => FIRST_NAMES.has(v) || AMBIGUOUS.has(v);
        scan('person', `${L}(${WORD}(?:-${WORD})?) (?:${WORD} )?${SURNAME}${R}`, {
            test: (v, m) => known(m[1].split('-')[0]) && okName(v),
        });
        // "Contactpersoon: Aylin Yilmaz, Jan Smit en Piet": twee woorden met een hoofdletter, of een bekende voornaam
        const labelRe = new RegExp(`(?:^|\\n)[ >*_|#+-]*${LABELS}[*_ ]*:[*_ |]*([^\\n]+)`, 'gud');
        for (const m of text.matchAll(labelRe)) {
            const base = m.indices[1][0];
            const part = new RegExp(`(?:^|(?<=[,;|/&(] ?)|(?<= en )|(?<= and ))[*_ ]*(${fullName})${R}`, 'gud');
            for (const p of m[1].matchAll(part)) {
                const [s, e] = p.indices[1];
                const v = p[1];
                if (!okName(v)) continue;
                if (!/[ .]/.test(v) && !known(v)) continue;
                add('person', base + s, base + e);
            }
        }
        // De regel onder "Met vriendelijke groet,"
        scan('person', `(?:[Gg]roet(?:en)?|[Hh]oogachtend|[Rr]egards|[Ss]incerely)[,.!]?[*_ ]*(?:\\\\?\\n[ >*_]*){1,4}(${fullName})[*_ ]*(?=\\\\?\\n|$)`, {
            group: 1, test: okName,
        });
        scan('person', `${L}(${WORD}(?:-${WORD})?)${R}`, { test: (v) => FIRST_NAMES.has(v.split('-')[0]) });

        /* Personen samenvoegen: "S. Bakker", "Sanne Bakker" en later alleen "Bakker" zijn dezelfde persoon */
        const persons = [];
        const lower = (s) => s.toLowerCase();
        const names = raw.filter((r) => r.type === 'person').sort((a, b) => a.start - b.start);
        const compatible = (p, n) => {
            if (n.last && p.last && lower(n.last) !== lower(p.last)) return false;
            if (n.first && p.first) return lower(n.first) === lower(p.first);
            if (n.initial && p.initial) return lower(n.initial) === lower(p.initial) && !!(n.last && p.last);
            return !!(n.last && p.last);
        };
        // Eerst de volledigste namen, zodat losse delen daarna op hun plek vallen
        const order = names.map((n) => ({ ...n, parsed: parseName(n.value) }))
            .sort((a, b) => score(b.parsed) - score(a.parsed) || a.start - b.start);
        function score(p) { return (p.last ? 2 : 0) + (p.first ? 2 : 0) + (p.initial ? 1 : 0); }
        for (const n of order) {
            const same = persons.filter((p) => compatible(p, n.parsed));
            let person = same.length === 1 ? same[0] : persons.find((p) => lower(p.value) === lower(n.value));
            if (!person) {
                person = { type: 'person', value: n.value, first: n.parsed.first, initial: n.parsed.initial, last: n.parsed.last, hits: [] };
                persons.push(person);
            }
            person.hits.push([n.start, n.end]);
        }
        // Zoek losse achter- en voornamen van wie we al kennen
        for (const p of persons) {
            for (const [field, value] of [['last', p.last], ['first', p.first]]) {
                if (!value || value.length < 3 || AMBIGUOUS.has(value)) continue;
                if (persons.filter((q) => lower(q[field] || '') === lower(value)).length > 1) continue;
                const flexible = escapeRegExp(value).replace(/^\p{L}/u, (c) => `[${c.toLowerCase()}${c.toUpperCase()}]`);
                // Begint de achternaam met een hoofdletter, dan moet dat in de tekst ook
                const source = /^\p{Lu}/u.test(value) ? escapeRegExp(value) : flexible;
                for (const m of text.matchAll(new RegExp(L + source + R, 'gu'))) {
                    const s = m.index, e = s + m[0].length;
                    if (!free(s, e)) continue;
                    taken.push([s, e]);
                    p.hits.push([s, e]);
                }
            }
        }

        /* Overige gegevens per waarde groeperen */
        const groups = new Map();
        const keyOf = (r) => {
            if (r.type === 'phone') return digits(r.value).replace(/^00/, '').replace(/^310?/, '0').slice(-9);
            if (r.type === 'bsn') return digits(r.value);
            if (r.type === 'iban') return r.value.replace(/\s/g, '');
            return lower(r.value);
        };
        for (const r of raw) {
            if (r.type === 'person') continue;
            const key = `${r.type}:${keyOf(r)}`;
            if (!groups.has(key)) groups.set(key, { type: r.type, value: r.value, hits: [] });
            groups.get(key).hits.push([r.start, r.end]);
        }

        const items = [...persons, ...groups.values()].map((g) => {
            g.hits.sort((a, b) => a[0] - b[0]);
            const variants = [...new Set(g.hits.map(([s, e]) => normalize(text.slice(s, e))))].filter((v) => v !== g.value);
            return { type: g.type, value: g.value, variants, hits: g.hits };
        }).sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || a.hits[0][0] - b.hits[0][0]);
        const counter = {};
        for (const item of items) {
            item.nr = counter[item.type] = (counter[item.type] || 0) + 1;
            item.id = `${item.type}:${lower(item.value)}`;
        }
        return items;
    }

    // De stukken tekst op volgorde: gewone tekst (item = null) en treffers
    function segments(text, items) {
        const hits = items.flatMap((item) => item.hits.map(([s, e]) => ({ s, e, item }))).sort((a, b) => a.s - b.s);
        const out = [];
        let pos = 0;
        for (const h of hits) {
            if (h.s > pos) out.push({ text: text.slice(pos, h.s), item: null });
            out.push({ text: text.slice(h.s, h.e), item: h.item });
            pos = h.e;
        }
        if (pos < text.length) out.push({ text: text.slice(pos), item: null });
        return out;
    }

    function apply(text, items, placeholder) {
        return segments(text, items).map((x) => (x.item ? placeholder(x.item) : x.text)).join('');
    }

    const api = { TYPES, prepare, analyze, segments, apply, isBsn, isIban };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    global.Anonymize = api;
})(typeof window !== 'undefined' ? window : globalThis);
