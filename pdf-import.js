/*
 * PDF-import: zet PDF-bestanden in de browser om naar Markdown.
 *
 * Alles gebeurt lokaal in de browser; het document wordt nergens heen gestuurd.
 * Alleen de bibliotheek (pdf.js van Mozilla) wordt bij het eerste gebruik van een CDN geladen.
 *
 * Twee manieren van omzetten:
 *  - Toegankelijke (getagde) PDF's, zoals een PDF die Word met toegankelijkheidslabels maakt:
 *    de opbouw (koppen, lijsten, tabellen, afbeeldingsbeschrijvingen) komt uit de labels.
 *    Kop- en voetteksten en paginanummers zijn daar als 'artefact' gemarkeerd en vallen weg.
 *  - Overige PDF's: de opbouw wordt afgeleid uit lettergrootte en positie. Koppen herkennen we
 *    aan een grotere letter of aan een nummering als "2.1", lijsten aan opsommingstekens,
 *    tabellen aan kolommen die onder elkaar uitlijnen. Kop- en voetteksten die op veel
 *    pagina's terugkomen, paginanummers en de inhoudsopgave worden overgeslagen.
 *
 * Werkt ook in Node (voor tests): require('./pdf-import.js').convertWithLib(data, pdfjsLib, opties)
 *
 * Opties (convertPdf / convertWithLib):
 *   labels.image   woord voor de plaatsaanduiding van een afbeelding, bijv. 'afbeelding' of 'image'
 *   onProgress     functie(pagina, aantalPaginas), wordt per pagina aangeroepen
 *
 * Fouten hebben een .code: 'libs' (bibliotheek niet geladen), 'password', 'invalid', 'noText' (scan).
 */
(function (global) {
    'use strict';

    const PDFJS_VERSION = '6.5.438'; // zelfde versie als de PDF-tool; meegeleverd in lib/ (zie lib/VERSIES.md)
    const PDFJS_BASE = typeof document !== 'undefined' ? new URL('lib/pdfjs-dist/build/', document.baseURI).href : '';

    const DEFAULT_LABELS = { image: 'afbeelding' };

    function importError(code, message) {
        const err = new Error(message);
        err.code = code;
        return err;
    }

    // ------------------------------------------------------------ bibliotheek laden

    let libPromise = null;

    function loadLib() {
        if (!libPromise) {
            libPromise = import(PDFJS_BASE + 'pdf.min.mjs')
                .then((lib) => {
                    lib.GlobalWorkerOptions.workerSrc = PDFJS_BASE + 'pdf.worker.min.mjs';
                    return lib;
                })
                .catch(() => {
                    libPromise = null;
                    throw importError('libs', 'Could not load the PDF library.');
                });
        }
        return libPromise;
    }

    // ------------------------------------------------------------ tekst opschonen

    // Opsommingstekens uit Symbol/Wingdings-lettertypen (privégebied van Unicode) en andere bolletjes
    const PRIVATE_BULLETS = /[\uF0B7\uF0A7\uF076\uF0D8\uF0FC\uF06E\uF0A8\uF0E0\uF02D\uF0D7\uF0A4\uF0B2]/g;
    const BULLET_CHARS = '•●○◦▪▫■□►▶➢➤✓✔‣⁃∙·–—\\-*';
    const BULLET_ONLY = new RegExp(`^[${BULLET_CHARS}]$`);
    const BULLET_START = new RegExp(`^[${BULLET_CHARS}]\\s+`);
    const NUMBER_ONLY = /^(\d{1,3}|[a-z]|[ivx]{1,5})[.)]$/i;
    const NUMBER_START = /^(\d{1,3}|[a-z]|[ivx]{1,5})[.)]\s+/i;

    function normalizeText(s) {
        return String(s)
            .replace(PRIVATE_BULLETS, '•')
            .replace(/[\uE000-\uF8FF]/g, '')      // overige symbolen uit het privégebied (icoontjes)
            .replace(/[\u00A0\u2007\u202F]/g, ' ')
            .replace(/[\u200B\u200C\u200D\uFEFF]/g, '');
    }

    // Spaarzaam escapen: alleen tekens die anders echt als opmaak worden gelezen (zelfde regels als de Word-import).
    function escapeInline(text) {
        return text
            .replace(/\\/g, '\\\\')
            .replace(/([*`])/g, '\\$1')
            .replace(/(^|\W)_|_(?=\W|$)/g, (m) => m.replace('_', '\\_'))
            .replace(/\[([^\]]*)\](?=\()/g, '\\[$1\\]');
    }

    // Een alinea die toevallig begint met iets wat op opmaak lijkt ("# ", "- ", "1. ").
    function escapeBlockStart(text) {
        return text
            .replace(/^(#{1,6}\s|>|[-+]\s|=+\s*$|~~~)/, '\\$1')
            .replace(/^(\d+)([.)])(\s)/, '$1\\$2$3');
    }

    function formatLink(text, url) {
        if (!text) return '';
        const bare = url.replace(/^mailto:/i, '');
        if (text === url || text === bare || text.replace(/\\/g, '') === bare) return `<${url}>`;
        return /[\s()<>]/.test(url) ? `[${text}](<${url}>)` : `[${text}](${url})`;
    }

    const SENTENCE_END = /[.!?:;]["'”’)\]]*$/;
    const TOC_LINE = /(\.{4,}|…{2,}|(\. ){3,}|_{4,})\s*\d+\s*$/;
    const TOC_HEADING = /^(inhoud|inhoudsopgave|inhoudstafel|contents|table of contents)$/i;

    // ------------------------------------------------------------ pagina's uitlezen

    async function readPage(doc, pageNumber, Util) {
        const page = await doc.getPage(pageNumber);
        const vp = page.getViewport({ scale: 1 });
        const tc = await page.getTextContent({ includeMarkedContent: true });
        let tree = null;
        try { tree = await page.getStructTree(); } catch (e) { tree = null; }
        let annotations = [];
        try { annotations = await page.getAnnotations(); } catch (e) { annotations = []; }

        // Links (alleen webadressen en e-mail), omgerekend naar paginacoördinaten (y naar beneden)
        const links = annotations
            .filter((a) => a.subtype === 'Link' && typeof a.url === 'string' && /^(https?:|mailto:)/i.test(a.url))
            .map((a) => {
                const [x1, y1] = vp.convertToViewportPoint(a.rect[0], a.rect[1]);
                const [x2, y2] = vp.convertToViewportPoint(a.rect[2], a.rect[3]);
                return { url: a.url, x1: Math.min(x1, x2), x2: Math.max(x1, x2), y1: Math.min(y1, y2), y2: Math.max(y1, y2) };
            });

        const items = [];
        const stack = [];
        let prev = null;
        let spaceBefore = false;
        for (const it of tc.items) {
            if (it.type === 'beginMarkedContent' || it.type === 'beginMarkedContentProps') {
                const parent = stack[stack.length - 1];
                stack.push({
                    id: it.id || (parent ? parent.id : null),
                    artifact: it.tag === 'Artifact' || !!(parent && parent.artifact),
                });
                continue;
            }
            if (it.type === 'endMarkedContent') { stack.pop(); continue; }
            if (typeof it.str !== 'string') continue;
            const str = normalizeText(it.str);
            if (!str.trim()) { if (str) spaceBefore = true; continue; }

            const m = Util.transform(vp.transform, it.transform);
            const horizontal = m[0] > 0 && Math.abs(m[1]) <= 0.1 * m[0];
            const fs = Math.hypot(m[2], m[3]) || it.height || 10;
            const item = {
                str,
                x: m[4],
                y: m[5],
                xEnd: m[4] + (it.width || 0),
                fs,
                horizontal,
                id: stack.length ? stack[stack.length - 1].id : null,
                artifact: stack.length ? stack[stack.length - 1].artifact : false,
                url: null,
                page: pageNumber,
                spaceBefore,
            };
            spaceBefore = false;
            // Vette tekst wordt soms gemaakt door dezelfde tekst twee keer net naast elkaar te tekenen
            if (prev && prev.str === item.str && Math.abs(prev.x - item.x) < 1.5 && Math.abs(prev.y - item.y) < 1.5) continue;
            items.push(...applyLinks(item, links));
            prev = item;
        }
        page.cleanup();
        return { number: pageNumber, width: vp.width, height: vp.height, items, tree };
    }

    /** Koppelt een link aan een stukje tekst. Valt de link maar over een deel ervan, dan splitsen we
        het stukje op woordgrenzen (de breedte per teken is geschat). */
    function applyLinks(item, links) {
        const w = item.xEnd - item.x;
        if (!links.length || w <= 0) return [item];
        const cy = item.y - item.fs * 0.3;
        for (const l of links) {
            if (cy < l.y1 - 2 || cy > l.y2 + 2) continue;
            const overlap = Math.min(item.xEnd, l.x2) - Math.max(item.x, l.x1);
            if (overlap <= 0) continue;
            if (overlap >= 0.8 * w) return [Object.assign(item, { url: l.url })];
            const cw = w / item.str.length;
            const words = [...item.str.matchAll(/\S+/g)].filter((m) => {
                const c = item.x + (m.index + m[0].length / 2) * cw;
                return c >= l.x1 && c <= l.x2;
            });
            if (!words.length) continue;
            const s = words[0].index;
            const e = words[words.length - 1].index + words[words.length - 1][0].length;
            const part = (a, b, url) => Object.assign({}, item, { str: item.str.slice(a, b), x: item.x + a * cw, xEnd: item.x + b * cw, url });
            const out = [];
            if (s > 0) out.push(part(0, s, null));
            out.push(part(s, e, l.url));
            if (e < item.str.length) out.push(...applyLinks(part(e, item.str.length, null), links));
            return out.filter((p) => p.str.trim());
        }
        return [item];
    }

    // ------------------------------------------------------------ stukjes tekst samenvoegen

    function sameLine(a, b) {
        return Math.abs(a.y - b.y) < 0.5 * Math.min(a.fs, b.fs) && b.x > a.x - a.fs;
    }

    /** Losse stukjes tekst (in leesvolgorde) samenvoegen tot één tekst, met links als Markdown. */
    function joinItems(items) {
        const parts = [];
        let prev = null;
        for (const it of items) {
            let text = it.str;
            if (prev) {
                const last = parts[parts.length - 1];
                const before = parts.slice(-3).map((p) => p.text).join('');
                let sep;
                if (sameLine(prev, it)) {
                    sep = it.spaceBefore || it.x - prev.xEnd > 0.15 * Math.min(it.fs, prev.fs) ? ' ' : '';
                } else if (/\u00AD$/.test(last.text)) {
                    last.text = last.text.replace(/\u00AD$/, '');
                    sep = '';
                } else if (/[-\u2010\u2011]$/.test(last.text) && /^\p{Ll}/u.test(text) && !/^(en|of|tot|t\/m)\b/.test(text)) {
                    // Afgebroken woord aan het eind van de regel: "informatiebe-" + "veiliging" -> "informatiebeveiliging".
                    // Na een hoofdletter, cijfer of losse letter is het een echt streepje: "ICT-beleid", "e-mail".
                    if (/(^|[^\p{L}])\p{L}[-\u2010\u2011]$|[\p{Lu}\d][-\u2010\u2011]$/u.test(before)) sep = '';
                    else { last.text = last.text.slice(0, -1); sep = ''; }
                } else {
                    sep = ' ';
                }
                if (sep === ' ' && (/\s$/.test(last.text) || /^\s/.test(text))) sep = '';
                text = sep + text;
            }
            parts.push({ text, url: it.url });
            prev = it;
        }
        let out = '';
        for (let i = 0; i < parts.length;) {
            const url = parts[i].url;
            let text = '';
            while (i < parts.length && parts[i].url === url) { text += parts[i].text; i++; }
            text = text.replace(/\u00AD/g, '');
            if (!url) { out += escapeInline(text); continue; }
            const lead = /^\s/.test(text) ? ' ' : '';
            const trail = /\s$/.test(text) ? ' ' : '';
            out += lead + formatLink(escapeInline(text.replace(/\s+/g, ' ').trim()), url) + trail;
        }
        return out.replace(/\s+/g, ' ').trim();
    }

    // ------------------------------------------------------------ getagde (toegankelijke) PDF's

    const INLINE_ROLES = new Set(['Span', 'Link', 'Annot', 'Reference', 'BibEntry', 'Quote', 'Em', 'Strong',
        'Sub', 'Ruby', 'RB', 'RT', 'RP', 'Warichu', 'WT', 'WP', 'Code', 'Form']);
    const TRANSPARENT_ROLES = new Set(['NonStruct', 'Private']);
    const SKIP_ROLES = new Set(['Artifact', 'TOC', 'TOCI']);

    function isInlineNode(node) {
        if (node.type === 'content') return true;
        if (node.type) return false;                      // object/annotation: geen tekst
        if (INLINE_ROLES.has(node.role)) return true;
        if (TRANSPARENT_ROLES.has(node.role)) return (node.children || []).every(isInlineNode);
        return false;
    }

    function collectIds(node, out) {
        if (node.type === 'content') { out.push(node.id); return out; }
        for (const c of node.children || []) collectIds(c, out);
        return out;
    }

    function nodeItems(node, byId) {
        const out = [];
        for (const id of collectIds(node, [])) {
            const list = byId.get(id);
            if (list) out.push(...list);
        }
        return out;
    }

    function hasRole(node, roles) {
        if (roles.has(node.role)) return true;
        return (node.children || []).some((c) => hasRole(c, roles));
    }

    /** Zet een structuurelement (en wat eronder hangt) om naar blokken. */
    function renderStruct(node, byId, labels) {
        const role = node.role;
        if (SKIP_ROLES.has(role)) return [];
        const text = () => joinItems(nodeItems(node, byId));

        const heading = /^H([1-6])$/.exec(role);
        if (heading) return block({ type: 'h', level: Number(heading[1]), text: text() });
        if (role === 'H') return block({ type: 'h', level: 2, text: text() });
        if (role === 'Title') return block({ type: 'h', level: 1, text: text() });
        if (role === 'L') return [structList(node, byId, labels)];
        if (role === 'LI') return [structList({ role: 'L', children: [node] }, byId, labels)];
        if (role === 'Table') return [structTable(node, byId, labels)];
        if (role === 'Figure' || role === 'Formula') {
            const t = text();
            if (node.alt) return [{ type: 'fig', alt: node.alt }];
            return t ? block({ type: 'p', text: t }) : [{ type: 'fig', alt: '' }];
        }
        if (role === 'BlockQuote') return [{ type: 'quote', blocks: renderChildren(node, byId, labels) }];
        if (['P', 'Note', 'Caption', 'Lbl', 'LBody'].includes(role) || INLINE_ROLES.has(role)
            || (TRANSPARENT_ROLES.has(role) && isInlineNode(node))) {
            if (hasRole(node, new Set(['L', 'Table', 'Figure']))) return renderChildren(node, byId, labels);
            return paragraph(nodeItems(node, byId), byId.page);
        }
        return renderChildren(node, byId, labels); // Document, Sect, Div, Part, Art, onbekend, ...
    }

    function block(b) { return b.text ? [b] : []; }

    function paragraph(items, page) {
        const table = page && items.length > 3 ? tableFromItems(items, page) : null;
        if (table) return [table];
        return block({ type: 'p', text: joinItems(items), x: items.length ? items[0].x : 0, fs: items.length ? items[0].fs : 10 });
    }

    /** Een 'alinea' die eigenlijk een tabel is (sommige programma's taggen een tabel zonder randen zo). */
    function tableFromItems(items, page) {
        const raw = [];
        let cur = null;
        for (const it of items) {
            const last = cur && cur.items[cur.items.length - 1];
            if (last && sameLine(last, it) && it.x >= last.xEnd - 0.5 * last.fs) cur.items.push(it);
            else { cur = { items: [it] }; raw.push(cur); }
        }
        if (raw.length < 2) return null;
        const lines = repairCells(raw, page.width).map((l) => finishLine(l.items, page));
        const gaps = [];
        for (let i = 1; i < lines.length; i++) if (lines[i].y > lines[i - 1].y) gaps.push(lines[i].y - lines[i - 1].y);
        detectTables(lines, Math.min(median(gaps, lines[0].fs * 1.25), lines[0].fs * 1.5));
        const anchors = lines[0].anchors;
        if (!anchors || !lines.every((l) => (l.tableRow || l.tableCont) && l.anchors === anchors)) return null;
        const rows = [];
        for (const l of lines) {
            if (l.tableRow || !rows.length) rows.push({ lines: [l] });
            else rows[rows.length - 1].lines.push(l);
        }
        return rowsToTable({ anchors, rows });
    }

    /** Kinderen van een container: losse tekst wordt een alinea, blokelementen worden zelf omgezet. */
    function renderChildren(node, byId, labels) {
        const out = [];
        let pending = [];
        const flush = () => {
            if (!pending.length) return;
            const items = [];
            for (const n of pending) items.push(...nodeItems(n, byId));
            out.push(...paragraph(items, byId.page));
            pending = [];
        };
        for (const child of node.children || []) {
            if (child.type && child.type !== 'content') continue;
            if (isInlineNode(child)) { pending.push(child); continue; }
            flush();
            out.push(...renderStruct(child, byId, labels));
        }
        flush();
        return out;
    }

    function structList(node, byId, labels) {
        const items = [];
        for (const li of node.children || []) {
            if (li.type) continue;
            if (li.role === 'L') { // geneste lijst direct in een lijst: hoort bij het vorige punt
                const sub = structList(li, byId, labels);
                if (items.length) items[items.length - 1].sub.push(sub);
                else items.push({ marker: '', text: '', sub: [sub] });
                continue;
            }
            const item = { marker: '', text: '', sub: [] };
            const textItems = [];
            const visit = (n) => {
                for (const c of n.children || []) {
                    if (c.type && c.type !== 'content') continue;
                    if (c.role === 'Lbl') { item.marker = joinItems(nodeItems(c, byId)).replace(/\\/g, ''); continue; }
                    if (c.role === 'L') { item.sub.push(structList(c, byId, labels)); continue; }
                    if (c.role === 'Table') { item.sub.push(structTable(c, byId, labels)); continue; }
                    if (c.role === 'LBody' || (!c.type && !isInlineNode(c) && hasRole(c, new Set(['L'])))) { visit(c); continue; }
                    if (c.role === 'Figure' && c.alt) { item.sub.push({ type: 'fig', alt: c.alt }); continue; }
                    textItems.push(...nodeItems(c, byId));
                }
            };
            visit(li.role === 'LI' ? li : { children: [li] });
            item.text = joinItems(textItems);
            // Opsommingsteken dat in de tekst zelf staat in plaats van in een label
            if (!item.marker) {
                const m = BULLET_START.exec(item.text.replace(/^\\/, '')) || NUMBER_START.exec(item.text);
                if (m) { item.marker = m[0].trim(); item.text = item.text.replace(/^\\/, '').slice(m[0].length); }
            }
            if (item.text || item.sub.length) items.push(item);
        }
        return { type: 'list', items };
    }

    function structTable(node, byId, labels) {
        const rows = [];
        const collectRows = (n) => {
            for (const c of n.children || []) {
                if (c.type) continue;
                if (c.role === 'TR') rows.push(c);
                else if (['THead', 'TBody', 'TFoot'].includes(c.role)) collectRows(c);
            }
        };
        collectRows(node);
        const grid = rows.map((tr) => {
            const cells = [];
            for (const cell of tr.children || []) {
                if (cell.type || (cell.role !== 'TD' && cell.role !== 'TH')) continue;
                const parts = renderChildren(cell, byId, labels).map((b) => blockText(b, labels)).filter(Boolean);
                cells.push(parts.join(' '));
                for (let i = 1; i < (cell.colSpan || 1); i++) cells.push('');
            }
            return cells;
        });
        return { type: 'table', rows: grid };
    }

    /** Platte tekst van een blok (voor in een tabelcel). */
    function blockText(b, labels) {
        if (b.type === 'list') return b.items.map((i) => [i.marker, i.text].filter(Boolean).join(' ')).join(' ');
        if (b.type === 'fig') return imagePlaceholder(b.alt, labels.image);
        if (b.type === 'table') return b.rows.map((r) => r.join(' ')).join(' ');
        if (b.type === 'quote') return b.blocks.map((x) => blockText(x, labels)).join(' ');
        return b.text || '';
    }

    function imagePlaceholder(alt, label) {
        alt = (alt || '').replace(/\s+/g, ' ').trim();
        return alt ? `*[${label}: ${escapeInline(alt)}]*` : `*[${label}]*`;
    }

    /** Getagde PDF bruikbaar? Dan staat (bijna) alle tekst in de structuur en zit er echte opbouw in. */
    function taggedUsable(pages) {
        let total = 0;
        let covered = 0;
        let structured = false;
        const useful = new Set(['P', 'H', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'L', 'Table']);
        for (const p of pages) {
            const ids = new Set(p.tree ? collectIds(p.tree, []) : []);
            if (p.tree && hasRole(p.tree, useful)) structured = true;
            for (const it of p.items) {
                if (it.artifact) continue;
                total += it.str.length;
                if (it.id && ids.has(it.id)) covered += it.str.length;
            }
        }
        return structured && total > 0 && covered / total >= 0.9;
    }

    function convertTagged(pages, labels) {
        return pages.map((p) => {
            const byId = new Map();
            byId.page = p;
            for (const it of p.items) {
                if (it.artifact || !it.id) continue;
                if (!byId.has(it.id)) byId.set(it.id, []);
                byId.get(it.id).push(it);
            }
            return p.tree ? refineTagged(renderStruct(p.tree, byId, labels)) : [];
        });
    }

    const NUMBERED_HEADING = /^\d+(\.\d+)+\.?\s+\p{Lu}/u;

    /** Alinea's die met een opsommingsteken beginnen worden een lijst, "2.1 Doel" wordt een kop. */
    function refineTagged(blocks) {
        const out = [];
        for (const b of blocks) {
            if (b.type === 'p') {
                const plain = b.text.replace(/^\\/, '');
                const m = BULLET_START.exec(plain) || NUMBER_START.exec(plain);
                if (m && plain.length > m[0].length) {
                    const item = { marker: m[0].trim(), x: b.x, fs: b.fs, text: plain.slice(m[0].length) };
                    const last = out[out.length - 1];
                    if (last && last.type === 'rawlist') last.raw.push(item);
                    else out.push({ type: 'rawlist', raw: [item] });
                    continue;
                }
                if (NUMBERED_HEADING.test(plain) && plain.length <= 90 && !/[.,;:]$/.test(plain)) {
                    const depth = plain.split(/\s/)[0].replace(/\.$/, '').split('.').length;
                    out.push({ type: 'h', level: Math.min(6, depth + 1), text: b.text });
                    continue;
                }
            }
            out.push(b);
        }
        return out.map((b) => (b.type === 'rawlist' ? nestList(b.raw) : b));
    }

    // ------------------------------------------------------------ overige PDF's: opbouw afleiden

    function median(values, fallback) {
        if (!values.length) return fallback;
        const s = values.slice().sort((a, b) => a - b);
        return s[Math.floor(s.length / 2)];
    }

    /** Stukjes tekst groeperen tot regels. */
    function buildLines(page) {
        const items = page.items.filter((it) => !it.artifact && it.horizontal);
        const group = (list, strict) => {
            const lines = [];
            let cur = null;
            for (const it of list) {
                const last = cur && cur.items[cur.items.length - 1];
                if (last && sameLine(last, it) && (!strict || it.x >= last.xEnd - 0.5 * last.fs)) cur.items.push(it);
                else { cur = { items: [it] }; lines.push(cur); }
            }
            return lines;
        };
        let lines = repairCells(group(items, true), page.width);
        // Rare leesvolgorde (tekst kriskras op de pagina)? Dan sorteren op positie.
        let upward = 0;
        for (let i = 1; i < lines.length; i++) {
            if (lines[i].items[0].y < lines[i - 1].items[0].y - lines[i - 1].items[0].fs) upward++;
        }
        if (upward > Math.max(3, lines.length * 0.2)) {
            const sorted = items.slice().sort((a, b) => (Math.abs(a.y - b.y) < 0.5 * Math.min(a.fs, b.fs) ? a.x - b.x : a.y - b.y));
            lines = group(sorted, false);
        }
        return lines.map((l) => finishLine(l.items, page));
    }

    /** Tabellen worden vaak cel voor cel getekend: eerst alle regels van cel 1, dan cel 2. Stukken op
        dezelfde hoogte die vlak na elkaar komen, zetten we weer op één regel. */
    function repairCells(lines, pageWidth) {
        const info = (l) => ({ y: l.items[0].y, x: l.items[0].x, xEnd: Math.max(...l.items.map((i) => i.xEnd)), fs: l.items[0].fs });
        for (let i = 0; i < lines.length; i++) {
            for (let k = i + 1; k < lines.length && k <= i + 4; k++) {
                const a = info(lines[i]);
                const b = info(lines[k]);
                if (Math.abs(b.y - a.y) >= 0.5 * Math.min(a.fs, b.fs) || b.x < a.xEnd + 0.9 * a.fs) continue;
                // Twee brede, even brede stukken naast elkaar zijn eerder tekstkolommen dan tabelcellen
                const wa = a.xEnd - a.x;
                const wb = b.xEnd - b.x;
                if (Math.min(wa, wb) > 0.2 * pageWidth && Math.abs(wa - wb) < 0.15 * Math.max(wa, wb)) continue;
                const between = lines.slice(i + 1, k).map(info);
                if (!between.every((m) => m.y > a.y && m.x >= a.x - a.fs && m.xEnd <= b.x + a.fs)) continue;
                lines[i].items.push(...lines[k].items);
                lines.splice(k, 1);
                k--;
            }
        }
        return lines;
    }

    function finishLine(items, page) {
        const line = { page: page.number, pageHeight: page.height, marker: null, ordered: false };
        // Opsommingsteken als los stukje vooraan ("•" of "1." met een tab erachter)
        const first = items[0].str.trim();
        if (items.length > 1 && (BULLET_ONLY.test(first) || NUMBER_ONLY.test(first))) {
            line.marker = first;
            line.ordered = !BULLET_ONLY.test(first);
            line.markerX = items[0].x;
            line.markerItem = items[0];
            items = items.slice(1);
        }
        line.items = items;
        line.x = items[0].x;
        line.xEnd = Math.max(...items.map((i) => i.xEnd));
        line.y = items[0].y;
        // Lettergrootte van de regel: die van de meeste tekens
        const weight = new Map();
        for (const it of items) {
            const k = Math.round(it.fs * 2) / 2;
            weight.set(k, (weight.get(k) || 0) + it.str.length);
        }
        line.fs = [...weight].sort((a, b) => b[1] - a[1])[0][0];
        // Mogelijke kolommen: een duidelijke tussenruimte splitst de regel in cellen. Of het echt een
        // tabel is, blijkt pas als die cellen over meerdere regels onder elkaar uitlijnen (detectTables).
        const gapList = [];
        for (let i = 1; i < items.length; i++) {
            const g = items[i].x - items[i - 1].xEnd;
            if (g > 0.1 * items[i].fs) gapList.push(g);
        }
        // Uitgevulde tekst (alle tussenruimtes ongeveer even groot) is geen tabel
        const justified = gapList.length >= 3 && Math.max(...gapList) < 1.6 * median(gapList, 0);
        const cells = [];
        let cell = null;
        for (const it of items) {
            const last = cell && cell.items[cell.items.length - 1];
            if (last && !justified && it.x - last.xEnd > 0.9 * Math.min(it.fs, last.fs)) cell = null;
            if (!cell) { cell = { x: it.x, items: [] }; cells.push(cell); }
            cell.items.push(it);
        }
        line.cells = cells;
        line.text = joinItems(items);
        if (!line.marker) {
            const raw = items.map((i) => i.str).join('').trimStart();
            const m = BULLET_START.exec(raw) || NUMBER_START.exec(raw);
            if (m && raw.length > m[0].length) {
                line.marker = m[0].trim();
                line.markerInText = true;
                line.ordered = !BULLET_START.test(raw);
                line.markerX = line.x;
            }
        }
        return line;
    }

    // Opsommingsteken toch niet als lijst gebruiken (bijv. bij een genummerde kop als "1. Inleiding").
    function dropMarker(line) {
        if (line.markerItem) {
            line.items = [line.markerItem, ...line.items];
            line.x = line.markerItem.x;
            line.cells = [{ x: line.markerItem.x, items: [line.markerItem] }, ...line.cells];
            line.text = joinItems(line.items);
        }
        line.marker = null;
        line.markerItem = null;
        line.markerInText = false;
    }

    /** Kop- en voetteksten en paginanummers weghalen. */
    function removeHeadersFooters(pagesLines) {
        const PAGE_NO = /^[-–(]?\s*(pagina|page|blz\.?|p\.)?\s*\d{1,4}\s*((van|of|\/|-)\s*\d{1,4})?\s*[-–)]?$/i;
        const inMargin = (l) => l.y < l.pageHeight * 0.1 || l.y > l.pageHeight * 0.9;
        const key = (l) => l.text.replace(/\d+/g, '#').toLowerCase();
        const seen = new Map();
        for (const lines of pagesLines) {
            const keys = new Set(lines.filter(inMargin).map(key));
            for (const k of keys) seen.set(k, (seen.get(k) || 0) + 1);
        }
        const n = pagesLines.length;
        return pagesLines.map((lines) => lines.filter((l) => {
            if (!inMargin(l)) return true;
            if (PAGE_NO.test(l.text.replace(/\\/g, ''))) return false;
            return !(n >= 2 && seen.get(key(l)) >= Math.max(2, Math.ceil(n * 0.5)));
        }));
    }

    function anchorIndex(x, anchors, fs) {
        return anchors.findIndex((a) => x >= a.min - fs && x <= a.max + fs);
    }

    /** Kolomposities die in de meeste regels terugkomen; null als het geen tabel lijkt. */
    function findAnchors(lines) {
        const fs = lines[0].fs;
        const xs = lines.flatMap((l) => l.cells.map((c) => c.x)).sort((a, b) => a - b);
        const groups = [];
        for (const x of xs) {
            const g = groups[groups.length - 1];
            if (g && x - g.max <= fs) { g.max = x; g.n++; } else groups.push({ min: x, max: x, n: 1 });
        }
        const anchors = groups.filter((g) => g.n >= Math.max(2, Math.ceil(lines.length * 0.5)));
        if (anchors.length < 2 || anchors.length > 12) return null;
        for (const l of lines) {
            const hits = l.cells.filter((c) => anchorIndex(c.x, anchors, fs) >= 0).length;
            if (hits < 2 || hits < l.cells.length * 0.8) return null;
        }
        return anchors;
    }

    /** Tabellen herkennen: opeenvolgende regels waarvan de kolommen onder elkaar uitlijnen. */
    function detectTables(lines, lineGap) {
        for (let i = 0; i < lines.length;) {
            const start = lines[i];
            if (start.marker || start.cells.length < 2) { i++; continue; }
            const run = [start];
            for (let j = i + 1; j < lines.length; j++) {
                const n = lines[j];
                const dy = n.y - run[run.length - 1].y;
                if (n.marker || dy <= 0 || dy > lineGap * 3.5) break;
                if (n.cells.length < 2 && dy > lineGap * 1.6) break;
                run.push(n);
            }
            while (run.length && run[run.length - 1].cells.length < 2) run.pop();
            // Uitgevulde alinea met een paar regels van twee woorden: die regels lopen gewoon door in de alinea
            // erboven of eronder (zelfde begin en eind). Dat is geen tabel.
            const sameEdges = (a, b) => a && b && Math.abs(a.x - b.x) < 1 && Math.abs(a.xEnd - b.xEnd) < 1
                && Math.abs(b.y - a.y) <= 1.3 * lineGap;
            const before = lines[i - 1];
            const after = lines[i + run.length];
            if (run.length && (sameEdges(before, run[0]) || sameEdges(run[run.length - 1], after))) { i++; continue; }
            const multi = run.filter((l) => l.cells.length >= 2);
            const anchors = multi.length >= 2 ? findAnchors(multi) : null;
            if (!anchors) { i++; continue; }
            // Een losse regel die niet onder een kolom staat, beëindigt de tabel
            let end = run.length;
            for (let k = 0; k < run.length; k++) {
                if (run[k].cells.length < 2 && anchorIndex(run[k].x, anchors, run[k].fs) < 0) { end = k; break; }
            }
            const table = run.slice(0, end);
            if (table.filter((l) => l.cells.length >= 2).length < 2) { i++; continue; }
            table.forEach((l, k) => {
                l.anchors = anchors;
                // Een nieuwe rij begint in de eerste kolom; anders loopt de vorige rij door
                if (k === 0 || (l.cells.length >= 2 && anchorIndex(l.cells[0].x, anchors, l.fs) === 0)) l.tableRow = true;
                else l.tableCont = true;
            });
            i += table.length;
        }
    }

    /** Breedte van het eerste woord van een regel (geschat). */
    function firstWordWidth(line) {
        const it = line.items[0];
        const m = /^\s*\S+/.exec(it.str);
        const len = m ? m[0].length : it.str.length;
        return (it.xEnd - it.x) * len / Math.max(it.str.length, 1);
    }

    /** Rechterkant van de tekstkolom rond een regel: de langste regel in de buurt die erboven/eronder staat. */
    function setLocalRight(lines, lineGap, bodyFs) {
        const near = (a, b) => b.y - a.y > 0 && b.y - a.y <= 1.6 * lineGap * (a.fs / bodyFs)
            && b.x < a.xEnd && b.xEnd > a.x && Math.abs(b.x - a.x) < 3 * a.fs;
        lines.forEach((l, i) => {
            let right = l.xEnd;
            for (let k = i; k > 0 && i - k < 8 && near(lines[k - 1], lines[k]); k--) right = Math.max(right, lines[k - 1].xEnd);
            for (let k = i; k < lines.length - 1 && k - i < 8 && near(lines[k], lines[k + 1]); k++) right = Math.max(right, lines[k + 1].xEnd);
            l.localRight = right;
        });
    }

    function convertUntagged(pages) {
        let pagesLines = pages.map(buildLines);
        pagesLines = removeHeadersFooters(pagesLines);
        const all = pagesLines.flat();
        if (!all.length) return [];

        // Lettergrootte van de lopende tekst: die met de meeste tekens
        const weight = new Map();
        for (const l of all) weight.set(l.fs, (weight.get(l.fs) || 0) + l.text.length);
        const bodyFs = [...weight].sort((a, b) => b[1] - a[1])[0][0];
        // Gewone regelafstand
        const gaps = [];
        for (let i = 1; i < all.length; i++) {
            const a = all[i - 1];
            const b = all[i];
            const dy = b.y - a.y;
            if (a.page === b.page && a.fs === bodyFs && b.fs === bodyFs && dy > 0 && dy < 2.5 * bodyFs) gaps.push(dy);
        }
        const lineGap = median(gaps, bodyFs * 1.2);

        for (const lines of pagesLines) {
            for (const l of lines) if (l.marker && l.fs >= bodyFs * 1.12) dropMarker(l); // genummerde kop
            detectTables(lines, lineGap);
            setLocalRight(lines, lineGap, bodyFs);
        }

        // Regels samenvoegen tot blokken (alinea, kop, lijstpunt, tabelrij)
        const blocks = [];
        let cur = null;
        for (const line of all) {
            if (TOC_LINE.test(line.text.replace(/\\/g, ''))) {
                if (blocks.length) blocks[blocks.length - 1].beforeToc = true;
                cur = null;
                continue;
            }
            if (line.tableCont) { if (cur && cur.type === 'row') cur.lines.push(line); continue; }
            if (line.tableRow) {
                cur = { type: 'row', lines: [line], anchors: line.anchors, fs: line.fs, page: line.page };
                blocks.push(cur);
                continue;
            }
            if (cur && !line.marker && cur.type !== 'row' && continues(cur, line, bodyFs, lineGap)) {
                cur.lines.push(line);
                continue;
            }
            cur = { type: line.marker ? 'li' : 'p', lines: [line], fs: line.fs, page: line.page };
            blocks.push(cur);
        }

        // Kopniveaus op lettergrootte
        const headingSizes = [...new Set(blocks
            .filter((b) => b.type === 'p' && isHeadingSize(b, bodyFs))
            .map((b) => b.fs))].sort((a, b) => b - a);
        const sizeLevels = [];
        for (const s of headingSizes) {
            if (!sizeLevels.length || sizeLevels[sizeLevels.length - 1] - s > 0.75) sizeLevels.push(s);
        }
        const levelFor = (fs) => {
            let i = sizeLevels.findIndex((s) => fs >= s - 0.75);
            if (i < 0) i = sizeLevels.length - 1;
            return Math.min(6, i + 1);
        };

        const out = [];
        let pageBlocks = [];
        let page = blocks.length ? blocks[0].page : 0;
        for (const b of blocks) {
            if (b.page !== page) { out.push(pageBlocks); pageBlocks = []; page = b.page; }
            const last = pageBlocks[pageBlocks.length - 1];
            if (b.type === 'li') {
                const item = { marker: b.lines[0].marker, x: b.lines[0].markerX, fs: b.fs, text: linesText(b.lines) };
                if (last && last.type === 'rawlist') last.raw.push(item);
                else pageBlocks.push({ type: 'rawlist', raw: [item] });
                continue;
            }
            if (b.type === 'row') {
                if (last && last.type === 'rows' && last.anchors === b.anchors) last.rows.push(b);
                else pageBlocks.push({ type: 'rows', anchors: b.anchors, rows: [b] });
                continue;
            }
            const text = linesText(b.lines);
            if (isHeadingSize(b, bodyFs)) {
                pageBlocks.push({ type: 'h', level: levelFor(b.fs), text, beforeToc: b.beforeToc });
            } else if (b.lines.length === 1 && NUMBERED_HEADING.test(text) && text.length <= 90 && !/[.,;:]$/.test(text)) {
                // Genummerde kop in de gewone letter, zoals "2.1 Doel": niveau volgt de nummering
                const depth = text.split(/\s/)[0].replace(/\.$/, '').split('.').length;
                pageBlocks.push({ type: 'h', level: Math.min(6, Math.max(sizeLevels.length, 1) + depth - 1), text });
            } else {
                pageBlocks.push({ type: 'p', text, beforeToc: b.beforeToc });
            }
        }
        out.push(pageBlocks);

        // Lijsten nesten (op inspringing) en tabelrijen omzetten naar een tabel
        return out.map((list) => list.map((b) => {
            if (b.type === 'rawlist') return nestList(b.raw);
            if (b.type === 'rows') return rowsToTable(b);
            return b;
        }));
    }

    function isHeadingSize(b, bodyFs) {
        if (b.fs < bodyFs * 1.12 || b.lines.length > 3) return false;
        const text = b.lines.map((l) => l.text).join(' ');
        return text.length <= 150 && /\p{L}/u.test(text);
    }

    function continues(cur, line, bodyFs, lineGap) {
        const prev = cur.lines[cur.lines.length - 1];
        if (Math.abs(line.fs - cur.fs) > 0.15 * cur.fs) return false;
        if (line.page !== prev.page) {
            if (isHeadingSize(cur, bodyFs)) return false;
            return !SENTENCE_END.test(prev.text) && /^\p{Ll}/u.test(line.text);
        }
        const dy = line.y - prev.y;
        if (dy <= 0) {
            // Volgende tekstkolom: de alinea loopt bovenaan rechts door
            return line.x > prev.x + 3 * line.fs && !SENTENCE_END.test(prev.text) && /^\p{Ll}/u.test(line.text);
        }
        if (dy > lineGap * (cur.fs / bodyFs) * 1.45) return false;
        if (cur.type === 'li' && line.x < cur.lines[0].x - 0.6 * line.fs) return false;
        // Had het eerste woord nog op de vorige regel gepast? Dan begint hier een nieuwe alinea of een nieuw punt.
        if (prev.localRight - prev.xEnd > firstWordWidth(line) + 0.5 * line.fs) return false;
        return true;
    }

    /** Tekst van een blok regels, zonder het opsommingsteken vooraan. */
    function linesText(lines) {
        let text = joinItems(lines.flatMap((l) => l.items));
        const first = lines[0];
        if (first.marker && first.markerInText) {
            const plain = text.replace(/^\\/, '');
            if (plain.startsWith(first.marker)) text = plain.slice(first.marker.length).trim();
        }
        return text;
    }

    /** Lijstpunten nesten op inspringing van het opsommingsteken. */
    function nestList(raw) {
        const root = { type: 'list', items: [] };
        const stack = [{ x: raw[0].x, list: root }];
        for (const it of raw) {
            const tol = 0.5 * it.fs;
            while (stack.length > 1 && it.x < stack[stack.length - 1].x - tol) stack.pop();
            let top = stack[stack.length - 1];
            if (it.x > top.x + tol && top.list.items.length) {
                const parent = top.list.items[top.list.items.length - 1];
                const sub = { type: 'list', items: [] };
                parent.sub.push(sub);
                top = { x: it.x, list: sub };
                stack.push(top);
            }
            top.list.items.push({ marker: it.marker, text: it.text, sub: [] });
        }
        return root;
    }

    /** Herkende tabelrijen (met eventuele vervolgregels in een cel) naar een tabel. */
    function rowsToTable(b) {
        const anchors = b.anchors;
        const rows = b.rows.map((row) => {
            const r = anchors.map(() => []);
            for (const line of row.lines) {
                for (const c of line.cells) {
                    let i = anchorIndex(c.x, anchors, line.fs);
                    if (i < 0) {
                        i = 0;
                        anchors.forEach((a, k) => { if (Math.abs(a.min - c.x) < Math.abs(anchors[i].min - c.x)) i = k; });
                    }
                    r[i].push(...c.items);
                }
            }
            return r.map((items) => joinItems(items));
        });
        return { type: 'table', rows };
    }

    // ------------------------------------------------------------ blokken naar Markdown

    /** Blokken over paginagrenzen heen samenvoegen (doorlopende alinea's, tabellen en lijsten). */
    function mergePages(pageBlocks) {
        const out = [];
        for (const blocks of pageBlocks) {
            blocks.forEach((b, i) => {
                const prev = out[out.length - 1];
                if (i === 0 && prev) {
                    if (prev.type === 'p' && b.type === 'p' && !SENTENCE_END.test(prev.text) && /^\p{Ll}/u.test(b.text)) {
                        prev.text = joinText(prev.text, b.text);
                        return;
                    }
                    if (prev.type === 'table' && b.type === 'table' && prev.rows[0] && b.rows[0]
                        && prev.rows[0].length === b.rows[0].length) {
                        const same = b.rows[0].join('|') === prev.rows[0].join('|');
                        prev.rows.push(...(same ? b.rows.slice(1) : b.rows));
                        return;
                    }
                    if (prev.type === 'list' && b.type === 'list') {
                        prev.items.push(...b.items);
                        return;
                    }
                }
                out.push(b);
            });
        }
        return out;
    }

    /** Twee stukken tekst aan elkaar, met dezelfde regels voor afbreekstreepjes als binnen een alinea. */
    function joinText(a, b) {
        if (/[-‐‑]$/.test(a) && /^\p{Ll}/u.test(b) && !/^(en|of|tot|t\/m)\b/.test(b)) {
            if (/(^|[^\p{L}])\p{L}[-‐‑]$|[\p{Lu}\d][-‐‑]$/u.test(a)) return a + b;
            return a.slice(0, -1) + b;
        }
        return a + ' ' + b;
    }

    /** Inhoudsopgave weglaten: regels met puntjes en een paginanummer, en het kopje erboven. */
    function dropToc(blocks) {
        const isToc = (b) => b.type === 'p' && TOC_LINE.test(b.text.replace(/\\/g, ''));
        const out = [];
        for (let i = 0; i < blocks.length; i++) {
            const b = blocks[i];
            if (isToc(b)) continue;
            if (b.type === 'h' && TOC_HEADING.test(b.text.replace(/[:.]$/, '')) && (b.beforeToc || (blocks[i + 1] && isToc(blocks[i + 1])))) continue;
            out.push(b);
        }
        return out;
    }

    function renderBlocks(blocks, labels) {
        return blocks.map((b) => renderBlock(b, labels, '')).filter(Boolean).join('\n\n');
    }

    function renderBlock(b, labels, indent) {
        switch (b.type) {
            case 'h': return '#'.repeat(b.level) + ' ' + b.text;
            case 'p': return indent + escapeBlockStart(b.text);
            case 'fig': return indent + imagePlaceholder(b.alt, labels.image);
            case 'quote': return renderBlocks(b.blocks, labels).split('\n').map((l) => '> ' + l).join('\n');
            case 'list': return renderListMd(b, labels, indent);
            case 'table': return renderTableMd(b);
            default: return '';
        }
    }

    function renderListMd(list, labels, indent) {
        const lines = [];
        let n = 0;
        for (const it of list.items) {
            n++;
            const marker = (it.marker || '').replace(/\\/g, '');
            const num = /^(\d+)[.)]$/.exec(marker);
            let prefix;
            if (num) prefix = num[1] + '. ';
            else if (marker && NUMBER_ONLY.test(marker)) prefix = '- ' + marker + ' ';
            else prefix = '- ';
            lines.push(indent + prefix + it.text);
            for (const sub of it.sub) lines.push(renderBlock(sub, labels, indent + '    '));
        }
        return lines.join('\n');
    }

    function renderTableMd(t) {
        let grid = t.rows.filter((r) => r.some((c) => c));
        const cols = Math.max(0, ...grid.map((r) => r.length));
        grid = grid.map((r) => r.concat(Array(cols - r.length).fill('')));
        const keep = [...Array(cols).keys()].filter((i) => grid.some((r) => r[i]));
        grid = grid.map((r) => keep.map((i) => r[i].replace(/\|/g, '\\|')));
        if (!grid.length || !keep.length) return '';
        if (keep.length === 1) return grid.map((r) => r[0]).join('\n\n'); // opmaaktabel met één kolom
        const line = (r) => '| ' + r.join(' | ') + ' |';
        return [line(grid[0]), '|' + ' --- |'.repeat(keep.length), ...grid.slice(1).map(line)].join('\n');
    }

    function cleanMarkdown(md) {
        return md
            .replace(/[ \t]+$/gm, '')
            .replace(/(\S)[ \t]{2,}/g, '$1 ')
            .replace(/\n{3,}/g, '\n\n')
            .trim() + '\n';
    }

    // ------------------------------------------------------------ publieke functies

    /** data: Uint8Array of ArrayBuffer met de PDF; pdfjsLib: de geladen pdf.js-module. */
    async function convertWithLib(data, pdfjsLib, options = {}) {
        const labels = Object.assign({}, DEFAULT_LABELS, options.labels);
        const task = pdfjsLib.getDocument({
            data: data instanceof Uint8Array ? data : new Uint8Array(data),
            verbosity: 0,
            stopAtErrors: false,
        });
        let doc;
        try {
            doc = await task.promise;
        } catch (err) {
            task.destroy();
            if (err && err.name === 'PasswordException') {
                throw importError('password', 'This PDF is protected with a password.');
            }
            throw importError('invalid', 'This file could not be read. Is it a valid PDF?');
        }
        try {
            const pages = [];
            for (let n = 1; n <= doc.numPages; n++) {
                if (options.onProgress) options.onProgress(n, doc.numPages);
                pages.push(await readPage(doc, n, pdfjsLib.Util));
            }
            const chars = pages.reduce((s, p) => s + p.items.reduce((t, i) => t + i.str.trim().length, 0), 0);
            if (chars < 20) throw importError('noText', 'This PDF contains no text (scanned document?).');
            const emptyPages = pages.filter((p) => !p.items.some((i) => !i.artifact && i.str.trim())).length;

            const tagged = taggedUsable(pages);
            const pageBlocks = tagged ? convertTagged(pages, labels) : convertUntagged(pages);
            const blocks = dropToc(mergePages(pageBlocks));
            const markdown = cleanMarkdown(renderBlocks(blocks, labels));
            return { markdown, pageCount: doc.numPages, emptyPages, tagged };
        } finally {
            task.destroy();
        }
    }

    /** Zet een File/Blob (.pdf) om naar Markdown. */
    async function convertPdf(file, options = {}) {
        const lib = await loadLib();
        const data = new Uint8Array(await file.arrayBuffer());
        try {
            return await convertWithLib(data, lib, options);
        } catch (err) {
            if (err && err.code) throw err;
            console.error(err);
            throw importError('invalid', 'This file could not be read. Is it a valid PDF?');
        }
    }

    const api = { convertPdf, convertWithLib, PDFJS_VERSION, _intern: { readPage, buildLines } };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else global.PdfImport = api;
})(typeof window !== 'undefined' ? window : globalThis);
