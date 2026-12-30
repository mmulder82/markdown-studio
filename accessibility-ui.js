/*
 * Het paneel Digitoegankelijkheid checken: rechts naast het document, met de meldingen uit accessibility.js.
 * Het paneel loopt mee terwijl je schrijft. In de opgemaakte weergave lost een knop veel meldingen meteen op.
 */
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const panel = $('a11y-panel');
    const list = $('a11y-results');
    const button = $('a11y-check');
    const title = $('a11y-title');

    let accepted = new Set();  // meldingen die volgens de schrijver kloppen
    let answered = new Set();  // zelf nagekeken vragen
    let made = new Set();      // koppen die met de knop zijn gemaakt
    let findings = [];
    let drawn = '';
    let timer = null;

    const criterion = new Map(Accessibility.CRITERIA.map((c) => [c.id, c]));
    const el = (tag, props = {}, ...children) => {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    };
    const nameOf = (c) => `${c.id} ${c.name[I18n.lang]} (${c.level})`;
    const language = (code) => t(`a11y.lang.${code}`);
    const varsOf = (f) => ({ ...f.vars, ...(f.vars.lang ? { lang: language(f.vars.lang) } : {}), ...(f.vars.app ? { app: language(f.vars.app) } : {}) });

    function run() {
        clearTimeout(timer);
        if (panel.hidden || !documentOpen) return;
        syncVisual();
        const { doc } = VisualEditor.state;
        findings = Accessibility.check(doc, { fileName: currentFileName, untitled: t('file.untitled'), appLang: I18n.lang, made });
        const asked = Accessibility.questions(doc);
        // Alleen opnieuw tekenen als er iets te zien is veranderd, anders springt de toetsenbordfocus weg
        const state = JSON.stringify([I18n.lang, viewMode, [...accepted], asked, findings.map((f) => [f.key, f.vars, f.fix])]);
        if (state !== drawn) { drawn = state; draw(asked); }
    }
    function later() {
        clearTimeout(timer);
        if (!panel.hidden) timer = setTimeout(run, 500);
    }

    function draw(asked) {
        const open = findings.filter((f) => !accepted.has(f.key));
        const errors = open.filter((f) => f.level === 'error');
        const checks = open.filter((f) => f.level === 'check');
        const unfolded = !!list.querySelector('details[open]');
        const top = list.scrollTop;
        list.textContent = '';
        for (const [level, items] of [['error', errors], ['check', checks]]) {
            if (!items.length) continue;
            const ul = el('ul', { className: 'a11y-list' });
            items.forEach((f) => ul.append(card(f)));
            list.append(el('h3', { textContent: `${t(`a11y.group.${level}`)} (${items.length})` }), el('p', { className: 'a11y-hint', textContent: t(`a11y.group.${level}.hint`) }), ul);
        }
        const hidden = findings.length - open.length;
        if (hidden) {
            const back = el('button', { type: 'button', className: 'a11y-text-button', textContent: t('a11y.showAccepted', { n: hidden }) });
            back.addEventListener('click', () => { accepted = new Set(); run(); title.focus(); });
            list.append(back);
        }
        list.append(el('h3', { textContent: t('a11y.self') }), el('p', { className: 'a11y-hint', textContent: t('a11y.self.hint') }));
        for (const q of asked) {
            const box = el('input', { type: 'checkbox', checked: answered.has(q.id) });
            box.addEventListener('change', () => { if (box.checked) answered.add(q.id); else answered.delete(q.id); });
            list.append(el('label', { className: 'a11y-question' }, box, el('span', {}, t(`a11y.q.${q.id}`), el('small', { textContent: q.sc.map((id) => nameOf(criterion.get(id))).join(', ') }))));
        }
        list.append(overview(unfolded));
        list.scrollTop = top;
        const summary = open.length ? t('a11y.summary', { errors: errors.length, checks: checks.length }) : t('a11y.none');
        if ($('a11y-summary').textContent !== summary) $('a11y-summary').textContent = summary;
    }

    function card(f) {
        const li = el('li', { className: `a11y-card ${f.level}` });
        li.append(el('h4', { textContent: t(`a11y.${f.rule}`, varsOf(f)) }));
        if (f.text) li.append(el('p', { className: 'a11y-quote', textContent: f.text.length > 90 ? `${f.text.slice(0, 90)}…` : f.text }));
        li.append(el('p', { textContent: t(`a11y.${f.rule}.help`, varsOf(f)) }));
        li.append(el('p', { className: 'a11y-sc', textContent: f.sc.map((id) => nameOf(criterion.get(id))).join(', ') }));
        const actions = el('div', { className: 'a11y-actions' });
        const act = (label, run, primary) => {
            const b = el('button', { type: 'button', className: `toolbar-button${primary ? ' primary' : ''}`, textContent: label });
            b.setAttribute('aria-label', f.text ? `${label}: ${f.text.slice(0, 60)}` : label);
            b.addEventListener('click', run);
            actions.append(b);
        };
        if (f.fix && (viewMode === 'visual' || f.fix.type === 'appLanguage')) act(t(`a11y.fix.${f.fix.type}`, { level: f.fix.level, lang: f.fix.lang && language(f.fix.lang) }), () => fix(f), true);
        if (f.from !== undefined) act(t('a11y.show'), () => show(f));
        if (f.level === 'check' || f.ignore) act(t(f.ignore ? `a11y.${f.ignore}` : 'a11y.accept'), () => accept(f, li));
        li.append(actions);
        return li;
    }

    // Alle criteria, met eerlijk erbij wat de app wel en niet kan beoordelen
    function overview(unfolded) {
        const box = el('details', { className: 'a11y-all', open: unfolded }, el('summary', { textContent: t('a11y.all', { n: Accessibility.CRITERIA.length }) }));
        for (const kind of ['auto', 'self', 'site', 'none']) {
            const items = Accessibility.CRITERIA.filter((c) => c.kind === kind);
            const ul = el('ul');
            const how = (c) => (kind === 'self' || kind === 'site' ? [el('span', { className: 'a11y-how', textContent: t(`a11y.how.${c.id}`) })] : []);
            items.forEach((c) => ul.append(el('li', {}, nameOf(c), ...how(c))));
            box.append(el('h4', { textContent: `${t(`a11y.kind.${kind}`)} (${items.length})` }));
            if (kind === 'site' || kind === 'none') box.append(el('p', { className: 'a11y-hint', textContent: t(`a11y.kind.${kind}.hint`) }));
            box.append(ul);
        }
        return box;
    }

    function accept(f, li) {
        const n = [...list.querySelectorAll('.a11y-card')].indexOf(li);
        accepted.add(f.key);
        run();
        const next = list.querySelectorAll('.a11y-card')[n];
        (next ? next.querySelector('button') : title).focus();
    }

    // De tekst kan net gewijzigd zijn; zoek de melding dan opnieuw op
    function current(f) {
        run();
        return findings.find((x) => x.key === f.key && x.from === f.from) || findings.find((x) => x.key === f.key);
    }

    function show(f) {
        const now = current(f);
        if (!now) return;
        if (viewMode === 'visual') { VisualEditor.showRange(now.from, now.to); return; }
        const [from, to] = VisualEditor.markdownRange(now.from, now.to);
        scrollEditorTo(from);
        markdownEditor.focus();
        markdownEditor.setSelectionRange(from, to);
    }

    function fix(f) {
        const now = current(f);
        if (!now || !now.fix) return;
        const { type, level } = now.fix;
        if (type === 'appLanguage') { I18n.setLanguage(now.fix.lang); title.focus(); return; }
        VisualEditor.showRange(now.from, now.to);
        if (type === 'image') Ribbon.openImage(true);
        else if (type === 'link') Ribbon.openLink(true);
        else if (type === 'list') VisualEditor.makeList(now.from, now.to, Accessibility.BULLET);
        else {
            if (now.fix.made) made.add(now.text);
            VisualEditor.makeHeading(now.from, type === 'heading' ? level : 0);
        }
        run();
    }

    function toggle(on) {
        panel.hidden = !on;
        button.setAttribute('aria-pressed', String(on));
        if (on) { drawn = ''; run(); title.focus(); } else { clearTimeout(timer); button.focus(); }
    }

    button.addEventListener('click', () => toggle(panel.hidden));
    $('a11y-close').addEventListener('click', () => toggle(false));
    panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); toggle(false); } });
    document.addEventListener('documentchange', (e) => {
        if (e.detail.opened) { accepted = new Set(); answered = new Set(); made = new Set(); drawn = ''; }
        later();
    });
    document.addEventListener('viewchange', later);
    document.addEventListener('languagechange', run);
})();
