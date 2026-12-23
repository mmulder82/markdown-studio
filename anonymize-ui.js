/*
 * Het venster Anonimiseren: links de gevonden gegevens met een vinkje, rechts de tekst met markeringen.
 * Het document zelf verandert niet; het resultaat gaat naar het klembord of opent als kopie.
 */
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const dialog = $('anon-dialog');
    const list = $('anon-list');
    const preview = $('anon-preview');
    const termInput = $('anon-term');

    let text = '';           // de tekst waar het venster over gaat (zonder ingebedde afbeeldingen)
    let items = [];
    let terms = [];          // zelf toegevoegde woorden
    let off = new Set();     // uitgevinkte gegevens (id's)

    const placeholder = (item) => `[${t(`anon.ph.${item.type}`)} ${item.nr}]`;
    const chosen = () => items.filter((item) => !off.has(item.id));

    function open() {
        let source = markdownEditor.value;
        if (WordImport.hasEmbeddedImages(source)) source = WordImport.stripEmbeddedImages(source, t('word.imageLabel'));
        text = Anonymize.prepare(source);
        terms = [];
        off = new Set();
        termInput.value = '';
        refresh();
        dialog.showModal();
        preview.scrollTop = 0;
        list.scrollTop = 0;
    }

    function refresh() {
        items = Anonymize.analyze(text, { terms });
        renderList();
        renderPreview();
    }

    function renderList() {
        list.textContent = '';
        if (!items.length) {
            const p = document.createElement('p');
            p.className = 'anon-empty';
            p.textContent = t('anon.empty');
            list.append(p);
        }
        for (const type of Anonymize.TYPES) {
            const group = items.filter((item) => item.type === type);
            if (!group.length) continue;
            const box = document.createElement('fieldset');
            const legend = document.createElement('legend');
            const all = document.createElement('input');
            all.type = 'checkbox';
            const syncAll = () => {
                const on = group.filter((item) => !off.has(item.id)).length;
                all.checked = on === group.length;
                all.indeterminate = on > 0 && on < group.length;
            };
            const allLabel = document.createElement('label');
            allLabel.append(all, document.createTextNode(t(`anon.type.${type}`)));
            legend.append(allLabel);
            box.append(legend);
            const boxes = [];
            for (const item of group) {
                const row = document.createElement('div');
                row.className = 'anon-row';
                const label = document.createElement('label');
                const check = document.createElement('input');
                check.type = 'checkbox';
                check.checked = !off.has(item.id);
                check.addEventListener('change', () => {
                    if (check.checked) off.delete(item.id); else off.add(item.id);
                    syncAll();
                    renderPreview();
                });
                boxes.push(check);
                const value = document.createElement('span');
                value.className = 'anon-value';
                value.textContent = item.value;
                if (item.variants.length) {
                    const also = document.createElement('small');
                    also.textContent = t('anon.also', { variants: item.variants.join(', ') });
                    value.append(also);
                }
                label.append(check, value);
                const jump = document.createElement('button');
                jump.type = 'button';
                jump.className = 'anon-jump';
                jump.textContent = t('anon.times', { n: item.hits.length });
                jump.title = placeholder(item);
                let next = 0;
                jump.addEventListener('click', () => { showHit(item, next); next = (next + 1) % item.hits.length; });
                row.append(label, jump);
                if (type === 'custom') {
                    const del = document.createElement('button');
                    del.type = 'button';
                    del.className = 'anon-jump';
                    del.textContent = '✕';
                    del.title = t('anon.remove');
                    del.setAttribute('aria-label', del.title);
                    del.addEventListener('click', () => {
                        terms = terms.filter((x) => x.toLowerCase() !== item.value.toLowerCase());
                        refresh();
                    });
                    row.append(del);
                }
                box.append(row);
            }
            all.addEventListener('change', () => {
                for (const item of group) { if (all.checked) off.delete(item.id); else off.add(item.id); }
                boxes.forEach((b) => { b.checked = all.checked; });
                syncAll();
                renderPreview();
            });
            syncAll();
            list.append(box);
        }
    }

    function renderPreview() {
        const top = preview.scrollTop;
        const nodes = Anonymize.segments(text, items).map((part) => {
            if (!part.item) return document.createTextNode(part.text);
            const mark = document.createElement('mark');
            mark.dataset.id = part.item.id;
            mark.textContent = part.text;
            const on = !off.has(part.item.id);
            mark.className = on ? 'on' : 'off';
            if (on) mark.title = placeholder(part.item);
            return mark;
        });
        preview.replaceChildren(...nodes);
        preview.scrollTop = top;
        $('anon-count').textContent = items.length ? t('anon.count', { on: chosen().length, all: items.length }) : '';
    }

    function showHit(item, n) {
        const marks = [...preview.querySelectorAll('mark')].filter((m) => m.dataset.id === item.id);
        const mark = marks[n % marks.length];
        if (!mark) return;
        preview.querySelectorAll('mark.current').forEach((m) => m.classList.remove('current'));
        mark.classList.add('current');
        mark.scrollIntoView({ block: 'center' });
    }

    function addTerm(raw) {
        const term = raw.replace(/\s+/g, ' ').trim();
        if (!term) return false;
        if (terms.some((x) => x.toLowerCase() === term.toLowerCase())) {
            $('anon-count').textContent = t('anon.termTaken', { term }); // een toast valt achter dit venster weg
            return false;
        }
        if (!Anonymize.analyze(text, { terms: [term] }).some((x) => x.type === 'custom')) {
            $('anon-count').textContent = t('anon.termMissing', { term });
            return false;
        }
        terms.push(term);
        refresh();
        return true;
    }

    $('anon-add').addEventListener('submit', (e) => {
        e.preventDefault();
        if (addTerm(termInput.value)) termInput.value = '';
        termInput.focus();
    });

    // Een geselecteerd woord in de tekst komt klaar te staan in het invoerveld
    preview.addEventListener('mouseup', () => {
        const picked = String(window.getSelection()).replace(/\s+/g, ' ').trim();
        if (picked && picked.length <= 200) termInput.value = picked;
    });

    const result = () => Anonymize.apply(text, chosen(), placeholder);

    $('anonymize').addEventListener('click', open);
    $('anon-cancel').addEventListener('click', () => dialog.close());

    $('anon-copy').addEventListener('click', async () => {
        const out = result();
        dialog.close();
        await copyText(out);
        showToast(t('anon.copied'), { duration: 5000 });
    });

    $('anon-open').addEventListener('click', async () => {
        const out = result();
        dialog.close();
        if (!(await mayDiscard())) return;
        currentFileHandle = null;   // nooit over het origineel heen schrijven
        // Kwam het .md uit de Informatiemanagement-tool om te bewerken, dan zou Opslaan en terug het
        // origineel overschrijven. Die knop verdwijnt daarom; Opslaan maakt een nieuw bestand.
        if (linkSession && linkSession.modus === 'bewerk') returnBackBtn.style.display = 'none';
        showEditor(out, `${currentFileName.replace(/\.(md|markdown)$/i, '')} - ${t('anon.suffix')}.md`, { saved: false });
        showToast(t('anon.opened'), { duration: 6000 });
    });

    document.addEventListener('languagechange', () => { if (dialog.open) refresh(); });
})();
