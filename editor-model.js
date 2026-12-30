/*
 * Het hart van de opgemaakte weergave: Markdown -> document -> Markdown.
 *
 * De Markdown blijft altijd de bron. Van elk blok (alinea, lijst, tabel …) onthouden we de letterlijke
 * Markdown. Alleen een blok dat je echt wijzigt, wordt opnieuw geschreven; de rest van het bestand blijft
 * teken voor teken hetzelfde. Na het schrijven lezen we een blok terug om te controleren dat het klopt,
 * zodat er alleen backslashes in de tekst komen waar dat echt nodig is.
 */
(function (global) {
    'use strict';

    const PM = global.PM;

    /* ---- Voetnoten: [^1] in de tekst en "[^1]: uitleg" op een eigen regel ---- */
    marked.use({
        extensions: [
            {
                name: 'footnoteDef', level: 'block',
                start(src) { const m = /(?:^|\n) {0,3}\[\^[^\]\s]+\]:/.exec(src); return m ? m.index + (m[0][0] === '\n' ? 1 : 0) : undefined; },
                tokenizer(src) {
                    const m = /^ {0,3}\[\^([^\]\s]+)\]:[ \t]*([^\n]*)(?:\n|$)/.exec(src);
                    if (!m) return undefined;
                    return { type: 'footnoteDef', raw: m[0], label: m[1], text: m[2], tokens: this.lexer.inlineTokens(m[2], []) };
                },
                renderer(tok) { return `<p class="footnote-def"><sup>${esc(tok.label)}</sup> ${this.parser.parseInline(tok.tokens)}</p>\n`; },
            },
            {
                name: 'footnoteRef', level: 'inline',
                start(src) { const i = src.indexOf('[^'); return i < 0 ? undefined : i; },
                tokenizer(src) {
                    const m = /^\[\^([^\]\s]+)\](?!\()/.exec(src);
                    return m ? { type: 'footnoteRef', raw: m[0], label: m[1] } : undefined;
                },
                renderer(tok) { return `<sup class="footnote-ref">${esc(tok.label)}</sup>`; },
            },
        ],
    });
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const BR = /^<br\s*\/?>$/i;

    /* ---- Welke onderdelen een document kan hebben: precies wat Markdown kent ---- */
    const bold = (v) => /^(bold(er)?|[6-9]00)$/.test(v) && null;
    const tables = PM.tableNodes({
        tableGroup: 'block',
        cellContent: 'paragraph',
        cellAttributes: {
            align: {
                default: null,
                getFromDOM: (dom) => { const a = dom.style.textAlign || dom.getAttribute('align'); return /^(left|center|right)$/.test(a) ? a : null; },
                setDOMAttr: (value, attrs) => { if (value) attrs.style = `${attrs.style || ''}text-align: ${value};`; },
            },
        },
    });
    const schema = new PM.Schema({
        nodes: {
            doc: { content: 'block+' },
            paragraph: { content: 'inline*', group: 'block', parseDOM: [{ tag: 'p' }], toDOM: () => ['p', 0] },
            heading: {
                attrs: { level: { default: 1 } }, content: 'inline*', group: 'block', defining: true,
                parseDOM: [1, 2, 3, 4, 5, 6].map((level) => ({ tag: `h${level}`, attrs: { level } })),
                toDOM: (node) => [`h${node.attrs.level}`, 0],
            },
            blockquote: { content: 'block+', group: 'block', defining: true, parseDOM: [{ tag: 'blockquote' }], toDOM: () => ['blockquote', 0] },
            code_block: {
                attrs: { params: { default: '' } }, content: 'text*', marks: '', group: 'block', code: true, defining: true,
                parseDOM: [{ tag: 'pre', preserveWhitespace: 'full' }], toDOM: () => ['pre', ['code', { spellcheck: 'false' }, 0]],
            },
            horizontal_rule: { group: 'block', parseDOM: [{ tag: 'hr' }], toDOM: () => ['hr'] },
            bullet_list: {
                attrs: { marker: { default: '-' }, tight: { default: true } }, content: 'list_item+', group: 'block',
                parseDOM: [{ tag: 'ul' }], toDOM: (node) => ['ul', node.attrs.tight ? { class: 'tight' } : {}, 0],
            },
            ordered_list: {
                attrs: { order: { default: 1 }, delim: { default: '.' }, tight: { default: true } }, content: 'list_item+', group: 'block',
                parseDOM: [{ tag: 'ol', getAttrs: (dom) => ({ order: dom.hasAttribute('start') ? Math.max(0, +dom.getAttribute('start') || 1) : 1 }) }],
                toDOM: (node) => ['ol', { ...(node.attrs.order === 1 ? {} : { start: node.attrs.order }), ...(node.attrs.tight ? { class: 'tight' } : {}) }, 0],
            },
            list_item: {
                attrs: { checked: { default: null } }, content: 'paragraph block*', defining: true,
                parseDOM: [{ tag: 'li', getAttrs: (dom) => {
                    const box = dom.querySelector(':scope > input[type=checkbox], :scope > p > input[type=checkbox], :scope > label input[type=checkbox]');
                    if (dom.dataset.checked) return { checked: dom.dataset.checked === 'true' };
                    return { checked: box ? box.checked || box.hasAttribute('checked') : null };
                } }],
                toDOM: (node) => ['li', node.attrs.checked === null ? {} : { 'data-checked': String(node.attrs.checked) }, 0],
            },
            ...tables,
            // Onderdelen die je in de opgemaakte weergave ziet staan, maar in de Markdown bewerkt (zoals HTML)
            raw_block: { attrs: { raw: {} }, group: 'block', atom: true, selectable: true, toDOM: (node) => ['pre', { class: `raw-block${/^(<!--|\[\/\/\]:)/.test(node.attrs.raw) ? ' comment' : ''}`, title: t('visual.raw') }, node.attrs.raw] },
            footnote_def: {
                attrs: { label: {} }, content: 'inline*', group: 'block', defining: true,
                parseDOM: [{ tag: 'p.footnote-def', priority: 60, contentElement: 'span', getAttrs: (dom) => ({ label: dom.dataset.label || '1' }) }],
                toDOM: (node) => ['p', { class: 'footnote-def', 'data-label': node.attrs.label }, ['sup', { contenteditable: 'false' }, node.attrs.label], ['span', 0]],
            },
            text: { group: 'inline' },
            hard_break: { inline: true, group: 'inline', selectable: false, linebreakReplacement: true, attrs: { kind: { default: 'hard' } }, parseDOM: [{ tag: 'br' }], toDOM: () => ['br'] },
            image: {
                inline: true, group: 'inline', draggable: true,
                attrs: { src: {}, alt: { default: '' }, title: { default: '' }, ref: { default: null } },
                parseDOM: [{ tag: 'img[src]', getAttrs: (dom) => {
                    const src = dom.getAttribute('src');
                    return isSafeUrl(src, { image: true }) ? { src, alt: dom.getAttribute('alt') || '', title: dom.getAttribute('title') || '' } : false;
                } }],
                toDOM: (node) => ['img', { src: isSafeUrl(node.attrs.src, { image: true }) ? node.attrs.src : '', alt: node.attrs.alt, ...(node.attrs.title ? { title: node.attrs.title } : {}) }],
            },
            footnote_ref: {
                inline: true, group: 'inline', atom: true, attrs: { label: {} },
                parseDOM: [{ tag: 'sup.footnote-ref', getAttrs: (dom) => ({ label: dom.textContent }) }],
                toDOM: (node) => ['sup', { class: 'footnote-ref' }, node.attrs.label],
            },
            html_inline: { inline: true, group: 'inline', atom: true, attrs: { raw: {} }, toDOM: (node) => ['code', { class: `raw-inline${/^<!--/.test(node.attrs.raw) ? ' comment' : ''}` }, node.attrs.raw] },
        },
        marks: {
            link: {
                attrs: { href: {}, title: { default: '' }, ref: { default: null } }, inclusive: false,
                parseDOM: [{ tag: 'a[href]', getAttrs: (dom) => {
                    const href = dom.getAttribute('href');
                    return isSafeUrl(href) && !/^#_/.test(href) ? { href, title: dom.getAttribute('title') || '' } : false;
                } }],
                toDOM: (mark) => ['a', { ...(isSafeUrl(mark.attrs.href) ? { href: mark.attrs.href } : {}), title: mark.attrs.title || mark.attrs.href, rel: 'noopener noreferrer' }, 0],
            },
            strong: {
                parseDOM: [{ tag: 'strong' }, { tag: 'b', getAttrs: (dom) => (/^(normal|400)$/.test(dom.style.fontWeight) ? false : null) }, { style: 'font-weight', getAttrs: (v) => (bold(v) === null ? null : false) }],
                toDOM: () => ['strong', 0],
            },
            em: { parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style=italic' }], toDOM: () => ['em', 0] },
            strike: { parseDOM: [{ tag: 's' }, { tag: 'del' }, { tag: 'strike' }, { style: 'text-decoration=line-through' }], toDOM: () => ['del', 0] },
            code: { code: true, parseDOM: [{ tag: 'code' }], toDOM: () => ['code', { spellcheck: 'false' }, 0] },
        },
    });
    const N = schema.nodes;
    const M = schema.marks;

    /* ---- Lezen ---- */
    const area = document.createElement('textarea');
    const decode = (s) => String(s).replace(/&(#\d+|#x[\da-f]+|[a-z]\w*);/gi, (m) => { area.innerHTML = m; return area.value; });
    const key = (label) => String(label).toLowerCase().replace(/\s+/g, ' ').trim();

    function lex(text, links) {
        const lexer = new marked.Lexer({ ...marked.defaults });
        if (links) for (const [k, d] of links) lexer.tokens.links[k] = { href: d.href, title: d.title };
        return lexer.lex(text);
    }

    function inlineNodes(tokens, marks = []) {
        const out = [];
        const text = (s) => { if (s) out.push(schema.text(s, marks)); };
        const add = (mark) => mark.addToSet(marks);
        for (const tok of tokens || []) {
            switch (tok.type) {
                case 'strong': out.push(...inlineNodes(tok.tokens, add(M.strong.create()))); break;
                case 'em': out.push(...inlineNodes(tok.tokens, add(M.em.create()))); break;
                case 'del': out.push(...inlineNodes(tok.tokens, add(M.strike.create()))); break;
                case 'codespan': { const s = decode(tok.text).replace(/\n/g, ' '); if (s) out.push(schema.text(s, add(M.code.create()))); break; }
                case 'br': out.push(N.hard_break.create({ kind: /^( {2,}|\\)/.test(tok.raw) ? 'hard' : 'soft' }, null, marks)); break;
                case 'link': {
                    const m = /\]\[([^\]]*)\]$/.exec(tok.raw);
                    const ref = m ? m[1] || tok.raw.slice(1, tok.raw.indexOf('][')) : /^\[[\s\S]*\]$/.test(tok.raw) ? tok.raw.slice(1, -1) : null;
                    out.push(...inlineNodes(tok.tokens, add(M.link.create({ href: decode(tok.href), title: decode(tok.title || ''), ref }))));
                    break;
                }
                case 'image': {
                    const m = /\]\[([^\]]*)\]$/.exec(tok.raw);
                    const ref = m ? m[1] || tok.raw.slice(2, tok.raw.indexOf('][')) : /^!\[[^\]]*\]$/.test(tok.raw) ? tok.raw.slice(2, -1) : null;
                    out.push(N.image.create({ src: decode(tok.href), alt: decode(tok.text || ''), title: decode(tok.title || ''), ref }, null, marks));
                    break;
                }
                case 'footnoteRef': out.push(N.footnote_ref.create({ label: tok.label }, null, marks)); break;
                case 'html': out.push(BR.test(tok.raw) ? N.hard_break.create({ kind: 'html' }, null, marks) : N.html_inline.create({ raw: tok.raw }, null, marks)); break;
                case 'escape': text(tok.raw.slice(1)); break;
                case 'text':
                    if (tok.tokens) { out.push(...inlineNodes(tok.tokens, marks)); break; }
                    text(decode(tok.text)); break;
                default: text(decode(tok.raw));
            }
        }
        return out;
    }

    function blockNodes(tokens) {
        const out = [];
        for (const tok of tokens) {
            switch (tok.type) {
                case 'space': case 'def': break;
                case 'heading': out.push(N.heading.create({ level: tok.depth }, inlineNodes(tok.tokens))); break;
                case 'hr': out.push(N.horizontal_rule.create()); break;
                case 'code': out.push(N.code_block.create({ params: tok.lang || '' }, tok.text ? schema.text(tok.text) : null)); break;
                case 'blockquote': { const inner = blockNodes(tok.tokens); out.push(N.blockquote.create(null, inner.length ? inner : [N.paragraph.create()])); break; }
                case 'list': {
                    const items = tok.items.map((item) => {
                        const inner = blockNodes(item.tokens);
                        if (!inner.length || inner[0].type !== N.paragraph) inner.unshift(N.paragraph.create());
                        return N.list_item.create({ checked: item.task ? !!item.checked : null }, inner);
                    });
                    const mark = /^\s*([-+*]|\d+([.)]))/.exec(tok.raw) || [];
                    if (tok.ordered) out.push(N.ordered_list.create({ order: tok.start === '' ? 1 : Number(tok.start), delim: mark[2] || '.', tight: !tok.loose }, items));
                    else out.push(N.bullet_list.create({ marker: mark[1] || '-', tight: !tok.loose }, items));
                    break;
                }
                case 'table': {
                    const row = (cells, type) => N.table_row.create(null, cells.map((c, i) => type.create({ align: tok.align[i] || null }, N.paragraph.create(null, inlineNodes(c.tokens)))));
                    out.push(N.table.create(null, [row(tok.header, N.table_header), ...tok.rows.map((r) => row(r, N.table_cell))]));
                    break;
                }
                case 'footnoteDef': out.push(N.footnote_def.create({ label: tok.label }, inlineNodes(tok.tokens))); break;
                case 'html': out.push(N.raw_block.create({ raw: tok.raw.replace(/^\n+|\n+$/g, '') })); break;
                default: out.push(N.paragraph.create(null, inlineNodes(tok.tokens || [tok])));
            }
        }
        return out;
    }

    /* Leest een heel bestand: per blok het onderdeel, de letterlijke Markdown en wat ertussen staat. */
    function readBlocks(source) {
        const src = source.replace(/\r\n?/g, '\n');
        const front = /^---[ \t]*\n(?=[^\n]*:)[\s\S]*?\n(?:---|\.\.\.)[ \t]*(?=\n|$)/.exec(src);
        const lead = front ? front[0].length : 0;
        const body = src.slice(lead);
        const tokens = lex(body);
        // marked zet tabs vooraan een regel om in spaties; per regel zoeken we de echte tekst weer op
        const shown = body.replace(/^( *)(\t+)/gm, (m, a, tabs) => a + '    '.repeat(tabs.length));
        const same = shown === body;
        const starts = [0];
        if (!same) for (let i = body.indexOf('\n'); i >= 0; i = body.indexOf('\n', i + 1)) starts.push(i + 1);
        const toBody = (pos) => {
            if (same) return pos;
            let line = 0;
            for (let i = shown.indexOf('\n'); i >= 0 && i < pos; i = shown.indexOf('\n', i + 1)) line++;
            const lineStart = shown.lastIndexOf('\n', pos - 1) + 1;
            const end = shown.indexOf('\n', pos) < 0 ? shown.length : shown.indexOf('\n', pos);
            const realEnd = line + 1 < starts.length ? starts[line + 1] - 1 : body.length;
            return pos === lineStart ? starts[line] : realEnd - (end - pos);
        };
        const items = [];
        const defs = new Map();
        if (front) items.push({ node: N.raw_block.create({ raw: front[0] }), from: 0, to: lead });
        let pos = 0;
        let reliable = true;
        const add = (tok, node, at, size) => {
            const skip = /^\n*/.exec(tok.raw)[0].length;
            items.push({ node, from: lead + toBody(at + skip), to: lead + toBody(at + size) });
        };
        // marked geeft verwijzingen ([naam]: adres) niet terug; die lezen we hier zelf
        const { tokenizer } = new marked.Lexer({ ...marked.defaults });
        const readDefs = (until) => {
            for (;;) {
                const blank = /^\s*\n/.exec(shown.slice(pos, pos + 200));
                if (blank) pos += blank[0].length;
                const def = pos < until && /^ {0,3}\[/.test(shown.substr(pos, 5)) && tokenizer.def(shown.slice(pos));
                if (!def) return;
                const size = def.raw.replace(/\n+$/, '').length;
                const raw = body.slice(toBody(pos), toBody(pos + size));
                // [//]: # (tekst) is een opmerking; de Informatiemanagement-app zet er kenmerken van stappen in
                if (def.tag === '//') add(def, N.raw_block.create({ raw }), pos, size);
                else if (!defs.has(def.tag)) defs.set(def.tag, { label: def.tag, href: def.href, title: def.title || '', raw });
                pos += def.raw.length;
            }
        };
        for (const tok of tokens) {
            if (!shown.startsWith(tok.raw, pos)) {
                readDefs(shown.length);
                if (!shown.startsWith(tok.raw, pos)) {
                    const found = shown.indexOf(tok.raw, pos);
                    if (found < 0) { reliable = false; break; }
                    pos = found;
                }
            }
            if (tok.type !== 'space') add(tok, blockNodes([tok])[0], pos, tok.raw.replace(/\n+$/, '').length);
            pos += tok.raw.length;
        }
        if (reliable) readDefs(shown.length);
        if (!reliable) return { src, defs, items: blockNodes(tokens).map((node) => ({ node, raw: null })), head: '', tail: '' };
        const blocks = items.map((it, i) => ({
            node: it.node,
            raw: src.slice(it.from, it.to),
            from: it.from,
            before: src.slice(i ? items[i - 1].to : 0, it.from),
            after: src.slice(it.to, i + 1 < items.length ? items[i + 1].from : src.length),
        }));
        return { src, defs, items: blocks };
    }

    /* ---- Schrijven ---- */
    const URLISH = /(?:https?:\/\/|\bwww\.)[^\s<>]+/gi;
    function escapeText(s, level, urls = true, auto = true) {
        if (!level) return s;
        const all = (t) => (level === 1 ? t.replace(/[\\`*<]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\$&')
            : t.replace(/[\\`*_[\]<>~#]/g, '\\$&').replace(/&(?=#?\w+;)/g, '\\&'));
        let out = '';
        let at = 0;
        if (urls) for (const m of s.matchAll(URLISH)) { out += all(s.slice(at, m.index)) + m[0]; at = m.index + m[0].length; }
        out += all(s.slice(at));
        // Een adres dat aan een ander onderdeel vastzit, mag niet vanzelf een koppeling worden
        return auto ? out : out.replace(/(https?|ftp)(?=:\/\/)/gi, '$1\\').replace(/www(?=\.)/gi, '$&\\');
    }
    const escapeLines = (s) => s.replace(/(^|\n)([ \t]*)(?:([#>+=~|:-])|(\d+)([.)]))/g, (m, nl, sp, c, nr, d) => (c ? `${nl}${sp}\\${c}` : `${nl}${sp}${nr}\\${d}`));

    const dest = (href) => (/[\s()<>]/.test(href) || !href ? `<${href.replace(/[<>\n]/g, encodeURIComponent)}>` : href);
    const titlePart = (title) => (title ? ` "${title.replace(/["\\]/g, '\\$&')}"` : '');
    const fence = (text, char, min) => char.repeat(Math.max(min, ...[...text.matchAll(new RegExp(`${char}+`, 'g'))].map((m) => m[0].length + 1)));

    function codeSpan(text) {
        const ticks = [...text.matchAll(/`+/g)].map((m) => m[0].length);
        let n = 1;
        while (ticks.includes(n)) n++;
        const pad = /^`|`$/.test(text) || (/^ .* $/.test(text) && text.trim()) ? ' ' : '';
        return '`'.repeat(n) + pad + text + pad + '`'.repeat(n);
    }

    // De schrijver houdt bij welke verwijzingen (zoals ingebedde afbeeldingen) er zijn.
    class Writer {
        constructor(defs) { this.defs = defs; this.cache = new WeakMap(); }

        refFor(src) {
            for (const d of this.defs.values()) if (d.href === src) return d.label;
            let n = 1;
            while (this.defs.has(`img-${n}`)) n++;
            const label = `img-${n}`;
            this.defs.set(label, { label, href: src, title: null, raw: `[${label}]: ${src}` });
            return label;
        }

        validRef(ref, href) { const d = ref !== null && this.defs.get(key(ref)); return d && decode(d.href) === href; }

        inline(content, { level = 0, em = '*', punct = false, urls = true, auto = true, plain = false, cell = false, flat = false } = {}) {
            const nodes = trimBreaks(content);
            // Hoe lang loopt een opmaak door? De langste gaat als eerste open.
            const run = (i, mark) => { let j = i; while (j < nodes.length && mark.isInSet(nodes[j].marks)) j++; return j - i; };
            const rank = { link: 0, strong: 1, em: 2, strike: 3, code: 4 };
            const wrap = { strong: '**', em, strike: '~~' };
            let out = '';
            let active = [];
            let held = '';      // spaties die pas ná het sluiten van de opmaak mogen
            const open = (mark, at) => {
                if (mark.type === M.link) { active.push({ mark, at: out.length }); out += '['; } else { active.push({ mark }); out += wrap[mark.type.name]; }
            };
            const close = () => {
                const { mark, at } = active.pop();
                if (mark.type === M.link) {
                    const label = out.slice(at + 1);
                    const { href, title, ref } = mark.attrs;
                    if (this.validRef(ref, href)) out += key(ref) === key(label) ? ']' : `][${ref}]`;
                    else if (level < 2 && !title && !cell && (label === href && /^https?:\/\//i.test(href))) out = out.slice(0, at) + label;
                    else if (level < 2 && !title && (href === `mailto:${label}` || href === `http://${label}`)) out = out.slice(0, at) + label;
                    else out += `](${dest(href)}${titlePart(title)})`;
                } else out += wrap[mark.type.name];
            };
            for (let i = 0; i <= nodes.length; i++) {
                const node = nodes[i];
                const marks = node ? node.marks.filter((m) => m.type !== M.code && (!plain || m.type === M.link)) : [];
                const isBreak = node && node.type === N.hard_break;
                let keep = 0;
                while (keep < active.length && active[keep].mark.isInSet(marks)) keep++;
                if (active.length > keep && punct) { // leestekens aan de rand buiten de opmaak zetten
                    const m = /(?:\\[\p{P}\p{S}]|(?<!\\)(?![*_~`)\]\\])[\p{P}\p{S}])+$/u.exec(out);
                    if (m && active[active.length - 1].mark.type !== M.link) { out = out.slice(0, m.index); held = m[0] + held; }
                }
                while (active.length > keep) close();
                if (!node) break;
                let text = node.isText ? node.text.replace(/\u200b/g, '').replace(/\n/g, ' ') : null;
                const code = node.isText && M.code.isInSet(node.marks);
                const fresh = marks.filter((m) => !active.some((a) => a.mark.eq(m)));
                if (text !== null && !code) {
                    if (fresh.length) { const m = /^\s*/.exec(text)[0]; held += m; text = text.slice(m.length); }
                    if (fresh.length && punct) { const m = /^[\p{P}\p{S}]*/u.exec(text)[0]; held += escapeText(m, level, urls, auto); text = text.slice(m.length); }
                    if (!text) continue;
                }
                out += held; held = '';
                fresh.sort((a, b) => run(i, b) - run(i, a) || rank[a.type.name] - rank[b.type.name]).forEach((m) => open(m));
                if (isBreak) {
                    const next = nodes[i + 1];
                    const prev = nodes[i - 1];
                    const double = (next && next.type === N.hard_break) || (prev && prev.type === N.hard_break);
                    if (flat) out += ' ';
                    else if (cell || double || node.attrs.kind === 'html') out += '<br>';
                    else out += node.attrs.kind === 'soft' ? '\n' : '  \n';
                } else if (node.type === N.image) {
                    const { src, alt, title, ref } = node.attrs;
                    const a = alt.replace(/[[\]\\]/g, '\\$&').replace(/\s+/g, ' ');
                    if (this.validRef(ref, src)) out += `![${a}][${ref}]`;
                    else if (/^data:/i.test(src)) out += `![${a}][${this.refFor(src)}]`;
                    else out += `![${a}](${dest(src)}${titlePart(title)})`;
                } else if (node.type === N.footnote_ref) out += `[^${node.attrs.label}]`;
                else if (node.type === N.html_inline) out += node.attrs.raw;
                else if (code) out += codeSpan(text);
                else {
                    const m = /\s*$/.exec(text)[0];
                    held = m; // zie boven
                    out += escapeText(text.slice(0, text.length - m.length), level, urls, auto).replace(/[()]/g, (c) => (level > 1 && active.some((a) => a.mark.type === M.link) ? `\\${c}` : c))
                        // marked haalt in de tekst van een koppeling de \ voor [ weg en leest dan alsnog een voetnoot
                        .replace(/\\\[\^/g, (x) => (active.some((a) => a.mark.type === M.link) ? '\\[&#94;' : x));
                }
            }
            out += held;
            out = out.replace(/[ \t]+$/, '').replace(/^\s+/, '');
            if (level) out = escapeLines(out);
            return cell ? out.replace(/\\?\|/g, '\\|').replace(/\n/g, ' ') : out;
        }

        // Tekst van één alinea: probeer het zo schoon mogelijk en lees het terug ter controle.
        text(node, prefix = '', opts = {}) {
            const id = `${prefix}|${opts.cell ? 1 : 0}`;
            let known = this.cache.get(node);
            if (!known) this.cache.set(node, known = {});
            if (id in known) return known[id];
            const wanted = canon(node.content, opts);
            // Kan een opmaak niet in Markdown (zoals halfvet midden in een woord met leestekens), dan gaat de tekst voor
            const words = canon(node.content, { ...opts, bare: true });
            let best = '';
            let second = null;
            let done = false;
            for (const attempt of ATTEMPTS) {
                best = this.inline(node.content, { ...attempt, ...opts });
                if (!best) break;
                const tokens = lex(prefix + (opts.cell ? best.replace(/\\\|/g, '|') : best), this.defs);
                let found = blockNodes(tokens);
                if (found.length === 1 && prefix === '- ' && found[0].type === N.bullet_list && found[0].childCount === 1 && found[0].firstChild.childCount === 1 && found[0].firstChild.attrs.checked === null) found = [found[0].firstChild.firstChild];
                const type = prefix.startsWith('#') ? N.heading : prefix.startsWith('[^') ? N.footnote_def : N.paragraph;
                done = found.length === 1 && found[0].type === type;
                if (done && canon(found[0].content, opts) === wanted) break;
                if (done && second === null && canon(found[0].content, { ...opts, bare: true }) === words) second = best;
                done = false;
            }
            return (known[id] = done || second === null ? best : second);
        }

        list(node, avoid) {
            const ordered = node.type === N.ordered_list;
            const { tight } = node.attrs;
            let mark = ordered ? node.attrs.delim : node.attrs.marker;
            if (avoid === mark) mark = ordered ? (mark === '.' ? ')' : '.') : (mark === '-' ? '*' : '-');
            const items = [];
            node.forEach((item, _, i) => {
                const lead = ordered ? `${node.attrs.order + i}${mark} ` : `${mark} `;
                const box = item.attrs.checked === null ? '' : item.attrs.checked ? '[x] ' : '[ ] ';
                const first = this.text(item.firstChild, '- ');
                const rest = [];
                item.forEach((child, __, j) => { if (j) rest.push(child); });
                let text = box + first;
                const more = this.blocks(rest);
                if (more) {
                    const kind = rest.find((c) => !isEmpty(c));
                    const near = tight && (kind.type === N.code_block || ((kind.type === N.bullet_list || (kind.type === N.ordered_list && kind.attrs.order === 1)) && !/^([-+*]|\d+[.)])\s*(\n|$)/.test(more)));
                    text += (text ? (near ? '\n' : '\n\n') : '') + more;
                }
                const pad = ' '.repeat(lead.length);
                items.push((lead + text.replace(/\n(?!\n|$)/g, `\n${pad}`)).replace(/[ \t]+$/, ''));
            });
            return { md: items.join(tight ? '\n' : '\n\n'), mark };
        }

        table(node) {
            const map = PM.TableMap.get(node);
            const rows = [];
            for (let r = 0; r < map.height; r++) {
                const cells = [];
                for (let c = 0; c < map.width; c++) {
                    const at = map.map[r * map.width + c];
                    const rect = map.findCell(at);
                    const cell = node.nodeAt(at);
                    cells.push(rect.left === c && rect.top === r ? this.text(cell.firstChild, '', { cell: true }) : '');
                }
                rows.push(`| ${cells.join(' | ')} |`);
            }
            const line = [];
            for (let c = 0; c < map.width; c++) line.push({ left: ':---', center: ':---:', right: '---:' }[node.nodeAt(map.map[c]).attrs.align] || '---');
            rows.splice(1, 0, `| ${line.join(' | ')} |`);
            return rows.join('\n');
        }

        block(node, avoid) {
            switch (node.type) {
                case N.heading: { const h = '#'.repeat(node.attrs.level); return `${h} ${this.text(node, `${h} `, { flat: true })}`.trim(); }
                case N.horizontal_rule: return '---';
                case N.code_block: {
                    const mark = fence(node.textContent, '`', 3);
                    return `${mark}${node.attrs.params.replace(/`/g, '')}\n${node.textContent}${node.textContent ? '\n' : ''}${mark}`;
                }
                case N.blockquote: return this.blocks(node.content.content).split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');
                case N.bullet_list: case N.ordered_list: return this.list(node, avoid).md;
                case N.table: return this.table(node);
                case N.raw_block: return node.attrs.raw;
                case N.footnote_def: return `[^${node.attrs.label}]: ${this.text(node, `[^${node.attrs.label}]: `, { flat: true })}`.trim();
                default: return this.text(node);
            }
        }

        // Blokken binnen een citaat of lijst
        blocks(nodes) {
            const out = [];
            let last = null;
            for (const node of nodes) {
                if (isEmpty(node)) continue;
                const avoid = last && last.type === node.type ? last.mark : null;
                const md = this.block(node, avoid);
                last = { type: node.type, mark: markOf(md) };
                out.push(md);
            }
            return out.join('\n\n');
        }
    }
    const ATTEMPTS = [{ level: 0 }, { level: 1 }, { level: 0, em: '_' }, { level: 2 }, { level: 2, em: '_' }, { level: 2, urls: false }, { level: 2, urls: false, auto: false }, { level: 2, urls: false, auto: false, punct: true }, { level: 2, urls: false, auto: false, plain: true }];
    const isEmpty = (node) => (node.type === N.paragraph || node.type === N.heading) && !node.childCount
        || (node.type === N.paragraph && !node.textContent.trim() && !hasAtoms(node));
    const hasAtoms = (node) => { let yes = false; node.forEach((c) => { if (!c.isText && c.type !== N.hard_break) yes = true; }); return yes; };
    const markOf = (md) => { const m = /^\s*(?:([-+*])|\d+([.)]))(?:\s|$)/.exec(md); return m ? m[1] || m[2] : null; };

    // Regeleinden aan het begin of eind van een alinea bestaan in Markdown niet
    function trimBreaks(content) {
        const nodes = [];
        content.forEach((n) => nodes.push(n));
        const blank = (n) => n && (n.type === N.hard_break || (n.isText && !n.text.trim()));
        while (blank(nodes[nodes.length - 1])) nodes.pop();
        while (blank(nodes[0])) nodes.shift();
        return nodes;
    }

    // Vergelijkbare vorm van een stuk tekst: verschillen die je niet ziet, tellen niet mee.
    function canon(content, { flat = false, bare = false } = {}) {
        const parts = [];
        trimBreaks(content).forEach((node) => {
            const marks = bare ? '' : node.marks.map((m) => (m.type === M.link ? `link:${m.attrs.href}|${m.attrs.title}` : m.type.name)).sort().join(',');
            if (node.isText) {
                for (const piece of node.text.replace(/\u200b/g, '').split(/(\s+)/)) if (piece) parts.push(/^\s/.test(piece) ? [' ', !bare && M.code.isInSet(node.marks) ? 'code' : ''] : [piece, marks]);
            } else if (node.type === N.hard_break) parts.push([flat ? ' ' : '\n', '']);
            else parts.push([`<${node.type.name}:${node.attrs.src || node.attrs.label || node.attrs.raw}|${(node.attrs.alt || '').replace(/\s+/g, ' ')}|${node.attrs.title || ''}>`, marks]);
        });
        const out = [];
        for (const [s, m] of parts) {
            const last = out[out.length - 1];
            if (last && last[1] === m) last[0] += s; else out.push([s, m]);
        }
        while (out.length && !out[0][0].trimStart()) out.shift();
        while (out.length && !out[out.length - 1][0].trimEnd()) out.pop();
        if (out.length) { out[0][0] = out[0][0].trimStart(); out[out.length - 1][0] = out[out.length - 1][0].trimEnd(); }
        return out.map(([s, m]) => `${m}\u0001${s}`).join('\u0002').replace(/[\u0001\u0002]? *\n */g, (x) => x.replace(/ /g, ''));
    }

    /* Een geopend document: koppelt de onderdelen aan hun letterlijke Markdown. */
    class Source {
        constructor() { this.defs = new Map(); this.known = new WeakMap(); this.byText = new Map(); this.written = new WeakMap(); this.loose = []; this.head = ''; this.tail = ''; this.writer = new Writer(this.defs); }

        parse(markdown) {
            const { src, defs, items } = readBlocks(markdown);
            this.byText = new Map();
            for (const [k, d] of defs) this.defs.set(k, d);
            this.used = null;
            this.loose = [...defs.values()].filter((d) => !this.references(src, d));
            this.writer.cache = new WeakMap();
            this.written = new WeakMap();
            this.head = items.length ? items[0].before || '' : '';
            this.tail = items.length ? items[items.length - 1].after || '' : src;
            this.items = items;
            items.forEach((it, i) => {
                if (it.raw === null) return;
                it.prev = items[i - 1] || null;
                this.known.set(it.node, it);
                const id = textKey(it.node);
                if (!this.byText.has(id)) this.byText.set(id, []);
                this.byText.get(id).push(it);
            });
            const nodes = items.map((it) => it.node);
            return schema.topNodeType.create(null, nodes.length ? nodes : [N.paragraph.create()]);
        }

        // Na het verwerken van een wijziging in de Markdown: bestaande onderdelen aan de nieuwe tekst koppelen
        adopt(doc) {
            this.items.forEach((it, i) => {
                if (it.raw !== null && i < doc.childCount && doc.child(i).eq(it.node)) this.known.set(doc.child(i), it);
            });
        }

        // Na ongedaan maken is het onderdeel een kopie; dan zoeken we de oorspronkelijke Markdown op inhoud terug
        original(node) {
            const it = this.known.get(node);
            if (it && it.raw !== null && (this.byText.get(textKey(node)) || []).includes(it)) return it;
            const same = (this.byText.get(textKey(node)) || []).find((c) => c.node.eq(node));
            if (same) this.known.set(node, same);
            return same || null;
        }

        references(md, def) {
            const label = def.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return new RegExp(`\\[${label}\\](?!:)|[^\\n ] *\\[${label}\\]`, 'i').test(md);
        }

        serialize(doc) {
            const parts = []; // { md, it }
            let last = null;
            this.offsets = []; // waar elk blok in de Markdown begint
            let size = (this.items.length ? this.head : '').length;
            doc.forEach((node, _, index) => {
                this.offsets[index] = size;
                const it = this.original(node);
                if (isEmpty(node) && !it) return;
                const list = node.type === N.bullet_list || node.type === N.ordered_list;
                const neighbours = last && it && last.it && it.prev === last.it;
                const avoid = list && !neighbours && last && last.type === node.type ? markOf(last.md) : null;
                let md;
                if (it && !(avoid && markOf(it.raw) === avoid)) md = it.raw;
                else if (avoid) { md = this.writer.block(node, avoid); } else {
                    md = this.written.get(node);
                    if (md === undefined) this.written.set(node, md = this.writer.block(node));
                }
                if (!md && node.type !== N.raw_block) return;
                let gap = '';
                if (last) {
                    if (neighbours) gap = it.before;
                    else {
                        gap = it && it.prev ? it.before : last.it && last.it.after && last.it !== this.items[this.items.length - 1] ? last.it.after : '\n\n';
                        const heading = last.type === N.heading || /^#/.test(md);
                        if (last.type !== N.heading) gap = apart(gap);
                        if (!/\n[ \t]*\n/.test(gap) && !(heading && gap.includes('\n'))) gap = '\n\n';
                    }
                }
                last = { md, it, type: node.type };
                parts.push(gap, md);
                this.offsets[index] = size + gap.length;
                size += gap.length + md.length;
            });
            if (!last) return '';
            const first = this.items.length ? this.head : '';
            let out = first + parts.join('') + (!this.items.length ? '' : last.it === this.items[this.items.length - 1] || last.type === N.heading ? this.tail : apart(this.tail));
            // Verwijzingen die nog nodig zijn maar nergens meer staan, komen onderaan
            const missing = [...this.defs.values()].filter((d) => !out.includes(d.raw) && (this.loose.includes(d) || this.references(out, d)));
            if (missing.length) out = `${out.replace(/\n*$/, '')}\n\n${missing.map((d) => d.raw).join('\n')}\n`;
            return out;
        }

        // Een los stuk (kopiëren): zonder het oorspronkelijke bestand
        fragment(nodes) { return this.writer.blocks(nodes); }
    }
    // Na een nieuw blok hoort een lege regel, anders wordt wat volgt er een deel van
    const apart = (gap) => (/^\n[ \t]*[^\s]/.test(gap) ? `\n${gap}` : gap);
    const textKey = (node) => `${node.type.name}|${node.nodeSize}|${node.textContent.slice(0, 120)}`;

    global.EditorModel = { schema, Source, lex, blockNodes, isEmpty, BR };
})(window);
