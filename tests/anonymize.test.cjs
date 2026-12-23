// Draai met:  node --test "tests/*.test.cjs"
const test = require('node:test');
const assert = require('node:assert/strict');
const Anonymize = require('../anonymize.js');

const run = (text, opts) => Anonymize.analyze(Anonymize.prepare(text), opts);
const values = (text, type, opts) => run(text, opts).filter((x) => x.type === type).map((x) => x.value);
const replaced = (text, opts) => {
    const t = Anonymize.prepare(text);
    return Anonymize.apply(t, Anonymize.analyze(t, opts), (x) => `[${x.type} ${x.nr}]`);
};

test('BSN: alleen met een geldige elfproef, of met "BSN" ervoor', () => {
    assert.deepEqual(values('Nummer 111222333 hoort erbij.', 'bsn'), ['111222333']);
    assert.deepEqual(values('Zaak 123456789 is open.', 'bsn'), []);
    assert.deepEqual(values('BSN: 123456789', 'bsn'), ['123456789']);
    assert.deepEqual(values('Budget € 123.456.782', 'bsn'), []);
});

test('IBAN: controlegetal moet kloppen', () => {
    assert.deepEqual(values('Naar NL91 ABNA 0417 1643 00 graag.', 'iban'), ['NL91 ABNA 0417 1643 00']);
    assert.deepEqual(values('Naar NL91ABNA0417164300.', 'iban'), ['NL91ABNA0417164300']);
    assert.deepEqual(values('Naar NL92 ABNA 0417 1643 00.', 'iban'), []);
});

test('telefoonnummers: verschillende notaties van één nummer horen bij elkaar', () => {
    const items = run('Bel 06-12345678 of +31 6 1234 5678 of (035) 123 45 67.').filter((x) => x.type === 'phone');
    assert.equal(items.length, 2);
    assert.equal(items[0].hits.length, 2);
    assert.deepEqual(values('Op 01-12-2026 10:00 en 15-01-2027.', 'phone'), []);
});

test('e-mail: link en tekst worden één vervanging', () => {
    assert.equal(replaced('Mail [k.dijk@voorbeeld.nl](mailto:k.dijk@voorbeeld.nl).'), 'Mail [email 1].');
    assert.deepEqual(values('jan\\_smit@voorbeeld.nl', 'email'), ['jan_smit@voorbeeld.nl']);
});

test('adres en geboortedatum', () => {
    assert.equal(replaced('Woont op Dorpsstraat 12a, 1234 AB Voorbeeldstad.'), 'Woont op [address 1].');
    assert.deepEqual(values('Op de weg 3 keer en 1500 EU regels.', 'address'), []);
    assert.equal(replaced('geboren op 3 mei 1980, gestart 1 mei 2026'), 'geboren op [birthdate 1], gestart 1 mei 2026');
});

test('namen: voluit, met voorletters en later alleen de achternaam zijn één persoon', () => {
    const out = replaced('Sanne Bakker belde. S. Bakker en Kees van Dijk kwamen. Van Dijk ging, Bakker bleef.');
    assert.equal(out, '[person 1] belde. [person 1] en [person 2] kwamen. [person 2] ging, [person 1] bleef.');
});

test('namen na een aanhef, een label en een groet', () => {
    assert.deepEqual(values('de heer J.P. van der Berg en mevrouw Öztürk', 'person'), ['J.P. van der Berg', 'Öztürk']);
    assert.deepEqual(values('Aanwezig: Aylin Yilmaz, Piet en Femke de Wit', 'person'), ['Aylin Yilmaz', 'Piet', 'Femke de Wit']);
    assert.deepEqual(values('Met vriendelijke groet,\n\nTjitske Hoekstra\n', 'person'), ['Tjitske Hoekstra']);
});

test('gewone woorden zijn geen namen', () => {
    assert.deepEqual(values('## A. Inleiding\n\nAfwezig: College van B&W, Gemeente Voorbeeldstad. De Wet open overheid geldt.', 'person'), []);
});

test('twee mensen met dezelfde achternaam blijven uit elkaar', () => {
    const out = replaced('Jan Smit en Petra Smit. Petra zei ja.');
    assert.equal(out, '[person 1] en [person 2]. [person 2] zei ja.');
});

test('zelf toegevoegde woorden, ook als er leestekens in staan', () => {
    assert.equal(replaced('Project Zon (fase 2) en project zon.', { terms: ['project zon'] }), '[custom 1] (fase 2) en [custom 1].');
    assert.deepEqual(values('Kosten (1+1)', 'custom', { terms: ['1+1'] }), ['1+1']);
});

test('uitgevinkte gegevens blijven staan', () => {
    const t = 'Jan Smit, jan@voorbeeld.nl';
    const items = Anonymize.analyze(t).filter((x) => x.type === 'email');
    assert.equal(Anonymize.apply(t, items, () => 'X'), 'Jan Smit, X');
});

test('een lang document duurt niet te lang', () => {
    const t = 'Sanne Bakker mailt s.bakker@voorbeeld.nl over de Dorpsstraat 12.\n'.repeat(3000);
    const start = Date.now();
    Anonymize.analyze(t);
    assert.ok(Date.now() - start < 5000, `duurde ${Date.now() - start} ms`);
});
