/*
 * Het lint: tabbladen, knoppen, het menu Bestand en de vensters voor koppelingen, afbeeldingen en tabellen.
 * In de opgemaakte weergave bedienen de knoppen de editor; in de Markdown-weergave zetten ze de tekens in de tekst.
 */
(function (global) {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
    const buttons = [...document.querySelectorAll('[data-cmd]')];
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
    let current = 'file';

    /* ---- Tabbladen ---- */
    const nameOf = (tab) => tab.id.slice(4);
    function openTab(name, { focus = false } = {}) {
        if (name !== 'file' && !documentOpen) name = 'file';
        current = name;
        for (const tab of tabs) {
            const on = nameOf(tab) === name;
            tab.setAttribute('aria-selected', String(on));
            tab.tabIndex = on ? 0 : -1;
            if (on && focus) tab.focus();
            if (nameOf(tab) !== 'file') $(tab.getAttribute('aria-controls')).hidden = !on;
        }
        $('ribbon').hidden = name === 'file';
        $('backstage').hidden = name !== 'file';
        $('workspace').hidden = name === 'file';
        closePicker();
        update();
    }
    const usable = (tab) => !tab.hidden && !tab.disabled;
    tabs.forEach((tab) => {
        // Klik je op een tabblad, dan blijft de cursor in de tekst staan
        tab.addEventListener('mousedown', (e) => { if (nameOf(tab) !== 'file') e.preventDefault(); });
        tab.addEventListener('click', () => openTab(nameOf(tab)));
        tab.addEventListener('keydown', (e) => {
            const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (!step) return;
            e.preventDefault();
            const list = tabs.filter(usable);
            openTab(nameOf(list[(list.indexOf(tab) + step + list.length) % list.length]), { focus: true });
        });
    });
    $('back-to-doc').addEventListener('click', () => { openTab('start'); focusEditor(); });

    /* ---- Knoppen in de Markdown-weergave ---- */
    const area = $('markdown-editor');
    function replaceText(from, to, text, selFrom, selTo) {
        area.focus();
        area.setSelectionRange(from, to);
        // Zo blijft ongedaan maken van de browser werken
        if (!(text ? document.execCommand('insertText', false, text) : document.execCommand('delete'))) {
            area.setRangeText(text, from, to, 'end');
            area.dispatchEvent(new Event('input', { bubbles: true }));
        }
        area.setSelectionRange(selFrom ?? from + text.length, selTo ?? selFrom ?? from + text.length);
    }
    function wrap(mark) {
        const { selectionStart: a, selectionEnd: b, value } = area;
        const n = mark.length;
        const text = value.slice(a, b);
        const single = mark === '*';
        const outside = value.slice(a - n, a) === mark && value.slice(b, b + n) === mark
            && !(single && value.slice(a - 2, a) === '**' && value.slice(a - 3, a) !== '***');
        if (outside) replaceText(a - n, b + n, text, a - n, b - n);
        else replaceText(a, b, mark + text + mark, a + n, b + n);
    }
    function lines(change) {
        const { value } = area;
        const from = value.lastIndexOf('\n', area.selectionStart - 1) + 1;
        let to = value.indexOf('\n', area.selectionEnd);
        if (to < 0) to = value.length;
        const text = change(value.slice(from, to).split('\n')).join('\n');
        replaceText(from, to, text, from + (area.selectionStart === area.selectionEnd ? text.length : 0), from + text.length);
    }
    const LIST = /^(\s*)(?:[-+*] \[[ xX]\] |[-+*] |\d+[.)] )/;
    const listLines = (re, make) => lines((all) => {
        const on = all.every((l) => re.test(l) || !l.trim());
        let n = 0;
        return all.map((l) => (l.trim() || all.length === 1 ? (on ? l.replace(LIST, '$1') : l.replace(LIST, '$1').replace(/^(\s*)/, (m) => m + make(++n))) : l));
    });
    function insertText(text, selFrom, selTo) {
        const { selectionEnd: at, value } = area;
        const end = value.indexOf('\n', at) < 0 ? value.length : value.indexOf('\n', at);
        const empty = !value.slice(value.lastIndexOf('\n', at - 1) + 1, end).trim();
        const lead = !value.slice(0, end).trim() ? '' : empty ? (/\n[ \t]*\n[ \t]*$/.test(value.slice(0, end)) ? '' : '\n') : '\n\n';
        const trail = /^\n[ \t]*(\n|$)/.test(value.slice(end)) || end === value.length ? '\n' : '\n\n';
        const start = end + lead.length;
        replaceText(end, end, lead + text + trail, selFrom === undefined ? undefined : start + selFrom, selTo === undefined ? undefined : start + selTo);
    }
    const tableText = (rows, cols) => {
        const row = (s) => `|${` ${s} |`.repeat(cols)}`;
        return [row('   '), row('---'), ...Array(rows - 1).fill(row('   '))].join('\n');
    };
    const heading = (n) => () => lines((all) => all.map((l) => `${n ? `${'#'.repeat(n)} ` : ''}${l.replace(/^ {0,3}#{1,6}\s+/, '')}`));
    const inMarkdown = {
        undo: () => { area.focus(); document.execCommand('undo'); },
        redo: () => { area.focus(); document.execCommand('redo'); },
        bold: () => wrap('**'), italic: () => wrap('*'), strike: () => wrap('~~'), code: () => wrap('`'),
        paragraph: heading(0), h1: heading(1), h2: heading(2), h3: heading(3), h4: heading(4),
        bullet: () => listLines(/^\s*[-+*] (?!\[[ xX]\] )/, () => '- '),
        ordered: () => listLines(/^\s*\d+[.)] /, (n) => `${n}. `),
        task: () => listLines(/^\s*[-+*] \[[ xX]\] /, () => '- [ ] '),
        indent: () => lines((all) => all.map((l) => `  ${l}`)),
        outdent: () => lines((all) => all.map((l) => l.replace(/^ {1,2}|^\t/, ''))),
        quote: () => lines((all) => (all.every((l) => /^>/.test(l)) ? all.map((l) => l.replace(/^> ?/, '')) : all.map((l) => `> ${l}`.trimEnd()))),
        codeblock: () => insertText('```\n\n```', 4),
        rule: () => insertText('---'),
        footnote: () => {
            let n = 1;
            while (area.value.includes(`[^${n}]`)) n++;
            replaceText(area.selectionEnd, area.selectionEnd, `[^${n}]`);
            const end = area.value.replace(/\n+$/, '').length;
            const text = `${/\n\[\^[^\]\s]+\]:[^\n]*$/.test(area.value.slice(0, end)) ? '\n' : '\n\n'}[^${n}]: `;
            replaceText(end, area.value.length, text);
        },
    };

    /* ---- Knoppen ---- */
    const special = {
        link: (visual) => openLink(visual),
        image: (visual) => openImage(visual),
        table: () => togglePicker(),
    };
    buttons.forEach((button) => {
        const cmd = button.dataset.cmd;
        button.addEventListener('mousedown', (e) => e.preventDefault()); // de cursor blijft in de tekst
        button.addEventListener('click', () => {
            const visual = viewMode === 'visual';
            if (special[cmd]) special[cmd](visual);
            else if (visual) VisualEditor.run(cmd);
            else if (inMarkdown[cmd]) inMarkdown[cmd]();
        });
    });

    function update() {
        const visual = documentOpen && viewMode === 'visual';
        const inTable = visual && VisualEditor.inTable();
        const tableTab = $('tab-table');
        if (tableTab.hidden === inTable) {
            tableTab.hidden = !inTable;
            if (!inTable && current === 'table') { openTab('start'); return; }
        }
        for (const button of buttons) {
            const cmd = button.dataset.cmd;
            let on = false;
            let can = documentOpen;
            if (visual) {
                on = VisualEditor.isActive(cmd);
                can = cmd === 'link' ? VisualEditor.canLink() : cmd === 'image' ? !VisualEditor.isActive('codeblock') : cmd === 'table' ? !inTable : VisualEditor.can(cmd);
            } else if (cmd === 'clear') can = false;
            button.disabled = !can && !on;
            if (button.hasAttribute('aria-pressed')) button.setAttribute('aria-pressed', String(on));
        }
        for (const [id, mode] of [['view-visual', 'visual'], ['view-markdown', 'markdown'], ['view-split', 'split']]) $(id).setAttribute('aria-pressed', String(viewMode === mode));
        document.querySelectorAll('#view-switch button').forEach((b) => b.setAttribute('aria-pressed', String(viewMode === b.dataset.view)));
        $('wide-toggle').disabled = !visual;
        countWords();
    }

    let countTimer = null;
    function countWords() {
        clearTimeout(countTimer);
        countTimer = setTimeout(() => {
            const text = WordImport.stripEmbeddedImages(area.value, '').replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, ' ');
            const n = (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) || []).length;
            $('word-count').textContent = t(n === 1 ? 'status.word' : 'status.words', { n: n.toLocaleString(I18n.locale) });
        }, 200);
    }

    /* ---- Weergave ---- */
    $('view-visual').addEventListener('click', () => setViewMode('visual'));
    $('view-markdown').addEventListener('click', () => setViewMode('markdown'));
    $('view-split').addEventListener('click', () => setViewMode('split'));
    document.querySelectorAll('#view-switch button').forEach((b) => {
        b.addEventListener('mousedown', (e) => e.preventDefault());
        b.addEventListener('click', () => { if (current === 'file') openTab('start'); setViewMode(b.dataset.view); });
    });
    const WIDE_KEY = 'mdstudio.wide';
    const setWide = (on) => { $('visual-editor').classList.toggle('wide', on); $('wide-toggle').setAttribute('aria-pressed', String(on)); };
    try { setWide(localStorage.getItem(WIDE_KEY) === '1'); } catch (e) { /* geen opslag beschikbaar */ }
    $('wide-toggle').addEventListener('click', () => {
        const on = !$('visual-editor').classList.contains('wide');
        setWide(on);
        try { localStorage.setItem(WIDE_KEY, on ? '1' : '0'); } catch (e) { /* geen opslag beschikbaar */ }
    });

    /* ---- Tabel: kies het aantal rijen en kolommen ---- */
    const picker = $('table-picker');
    const grid = $('table-grid');
    const ROWS = 8;
    const COLS = 8;
    for (let r = 1; r <= ROWS; r++) for (let c = 1; c <= COLS; c++) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.dataset.r = r;
        cell.dataset.c = c;
        cell.tabIndex = -1;
        grid.append(cell);
    }
    const cells = [...grid.children];
    let size = [3, 3];
    function markSize(r, c) {
        size = [r, c];
        cells.forEach((cell) => {
            cell.classList.toggle('on', cell.dataset.r <= r && cell.dataset.c <= c);
            cell.setAttribute('aria-label', t('table.size', { rows: cell.dataset.r, cols: cell.dataset.c }));
        });
        $('table-size').textContent = t('table.size', { rows: r, cols: c });
    }
    function togglePicker() {
        if (!picker.hidden) { closePicker(); return; }
        const box = $('table-button').getBoundingClientRect();
        picker.style.left = `${Math.max(8, Math.min(box.left, innerWidth - 250))}px`;
        picker.style.top = `${box.bottom + 6}px`;
        picker.hidden = false;
        $('table-button').setAttribute('aria-expanded', 'true');
        markSize(3, 3);
        cells[2 * COLS + 2].focus();
    }
    function closePicker() {
        picker.hidden = true;
        $('table-button').setAttribute('aria-expanded', 'false');
    }
    grid.addEventListener('mouseover', (e) => { if (e.target.dataset.r) markSize(+e.target.dataset.r, +e.target.dataset.c); });
    grid.addEventListener('click', (e) => {
        if (!e.target.dataset.r) return;
        const [r, c] = [+e.target.dataset.r, +e.target.dataset.c];
        closePicker();
        if (viewMode === 'visual') VisualEditor.insertTable(r, c); else insertText(tableText(r, c), 2);
    });
    picker.addEventListener('keydown', (e) => {
        const step = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
        if (e.key === 'Escape' || e.key === 'Tab') { closePicker(); $('table-button').focus(); e.preventDefault(); return; }
        if (!step) return;
        e.preventDefault();
        const r = Math.min(ROWS, Math.max(1, size[0] + step[0]));
        const c = Math.min(COLS, Math.max(1, size[1] + step[1]));
        markSize(r, c);
        cells[(r - 1) * COLS + c - 1].focus();
    });
    document.addEventListener('pointerdown', (e) => { if (!picker.hidden && !e.target.closest('#table-picker, #table-button')) closePicker(); });

    /* ---- Koppeling ---- */
    const linkDialog = $('link-dialog');
    let linkRange = null;
    function openLink(visual = viewMode === 'visual') {
        if (visual && !VisualEditor.canLink()) return;
        linkRange = visual ? VisualEditor.currentLink() : { from: area.selectionStart, to: area.selectionEnd, text: area.value.slice(area.selectionStart, area.selectionEnd), href: '' };
        $('link-text').value = linkRange.text;
        $('link-href').value = linkRange.href;
        $('link-error').textContent = '';
        $('link-remove').hidden = !linkRange.href;
        linkDialog.showModal();
        (linkRange.text ? $('link-href') : $('link-text')).focus();
    }
    // "voorbeeld.nl" wordt https://voorbeeld.nl en "naam@voorbeeld.nl" een mailadres
    function fullAddress(value) {
        const href = value.trim();
        if (/^[^\s@/:]+@[^\s@/]+\.[a-z]{2,}$/i.test(href)) return `mailto:${href}`;
        if (/^(www\.|[a-z0-9-]+(\.[a-z0-9-]+)*\.(nl|com|org|net|eu|be|de|gov|io|info)(\/|$|\?))/i.test(href)) return `https://${href}`;
        return href;
    }
    $('link-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const href = fullAddress($('link-href').value);
        if (!href || !isSafeUrl(href)) { $('link-error').textContent = t('linkDialog.invalid'); $('link-href').focus(); return; }
        const text = $('link-text').value.trim();
        linkDialog.close();
        if (viewMode === 'visual') VisualEditor.setLink(linkRange, href, text);
        else replaceText(linkRange.from, linkRange.to, `[${(text || href).replace(/[[\]]/g, '\\$&')}](${/[\s()]/.test(href) ? `<${href}>` : href})`);
    });
    $('link-remove').addEventListener('click', () => { linkDialog.close(); VisualEditor.setLink(linkRange, ''); });
    $('link-cancel').addEventListener('click', () => { linkDialog.close(); focusEditor(); });

    /* ---- Afbeelding ---- */
    const imageDialog = $('image-dialog');
    let imageData = null;
    let imageAttrs = null;
    function openImage(visual = viewMode === 'visual') {
        imageAttrs = visual ? VisualEditor.currentImage() : null;
        imageData = imageAttrs && /^data:/i.test(imageAttrs.src) ? imageAttrs.src : null;
        $('image-src').value = imageAttrs && !imageData ? imageAttrs.src : '';
        $('image-alt').value = imageAttrs ? imageAttrs.alt : '';
        $('image-name').textContent = imageData ? t('imageDialog.embedded') : '';
        $('image-error').textContent = '';
        if (!imageDialog.open) imageDialog.showModal();
        if (imageAttrs) $('image-alt').focus();
    }
    // Grote foto's verkleinen: de afbeelding komt in het .md-bestand zelf te staan
    async function readImage(file) {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
        let blob = file;
        if ((scale < 1 || file.size > 1500000) && file.type !== 'image/gif') {
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(bitmap.width * scale);
            canvas.height = Math.round(bitmap.height * scale);
            canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            const smaller = await new Promise((resolve) => canvas.toBlob(resolve, file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85));
            if (smaller && smaller.size < file.size) blob = smaller;
        }
        bitmap.close();
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
        });
    }
    async function takeImage(file) {
        try {
            imageData = await readImage(file);
            $('image-src').value = '';
            $('image-name').textContent = file.name;
            $('image-error').textContent = '';
            $('image-alt').focus();
        } catch (e) {
            console.error(e);
            $('image-error').textContent = t('imageDialog.unreadable');
        }
    }
    $('image-pick').addEventListener('click', () => $('image-input').click());
    $('image-input').addEventListener('change', (e) => { const file = e.target.files[0]; if (file) takeImage(file); e.target.value = ''; });
    $('image-src').addEventListener('input', () => { if ($('image-src').value) { imageData = null; $('image-name').textContent = ''; } });
    $('image-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const src = imageData || fullAddress($('image-src').value);
        if (!src || !isSafeUrl(src, { image: true })) { $('image-error').textContent = t('imageDialog.invalid'); return; }
        const alt = $('image-alt').value.replace(/\s+/g, ' ').trim();
        imageDialog.close();
        if (viewMode === 'visual') {
            VisualEditor.setImage({ src, alt, title: imageAttrs ? imageAttrs.title : '', ref: imageAttrs && imageAttrs.src === src ? imageAttrs.ref : null });
            return;
        }
        const label = alt.replace(/[[\]]/g, '\\$&');
        if (!imageData) { replaceText(area.selectionStart, area.selectionEnd, `![${label}](${/[\s()]/.test(src) ? `<${src}>` : src})`); return; }
        let n = 1;
        while (area.value.includes(`[img-${n}]`)) n++;
        replaceText(area.selectionStart, area.selectionEnd, `![${label}][img-${n}]`);
        const at = area.selectionEnd;
        const end = area.value.replace(/\n+$/, '').length;
        replaceText(end, area.value.length, `${/\n\[[^\]\n]+\]:[^\n]*$/.test(area.value.slice(0, end)) ? '\n' : '\n\n'}[img-${n}]: ${imageData}\n`, at);
    });
    $('image-cancel').addEventListener('click', () => { imageDialog.close(); focusEditor(); });
    // Geplakt of in het document gesleept
    async function imageFile(file) { openImage(); imageAttrs = null; await takeImage(file); }

    // Sneltoetsen in de knopteksten in de schrijfwijze van deze computer
    function shortcuts() {
        document.querySelectorAll('.top [title]').forEach((el) => {
            el.title = el.title.replace('Mod+', isMac ? '⌘' : 'Ctrl+').replace('Alt+', isMac ? '⌥' : 'Alt+').replace('Shift+', isMac ? '⇧' : 'Shift+');
        });
    }

    global.Ribbon = {
        openTab, update, openLink, openImage, imageFile, shortcuts,
        get tab() { return current; },
        // Een document is geopend of gesloten
        documentChanged() {
            tabs.forEach((tab) => { tab.disabled = nameOf(tab) !== 'file' && !documentOpen; });
            for (const id of ['quick', 'save-file', 'save-actions', 'back-to-doc', 'view-switch']) $(id).hidden = !documentOpen;
        },
    };
})(window);
