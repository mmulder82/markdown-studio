/*
 * Markdown -> Word (.docx), in de browser met de meegeleverde bibliotheek docx (pas geladen als je exporteert).
 * Koppen, lijsten en tabellen worden echte Word-onderdelen, zodat het document toegankelijk is en een
 * inhoudsopgave kan krijgen. Afbeeldingen van internet worden niet opgehaald.
 */
(function (global) {
    'use strict';

    const LIB = 'lib/docx/docx.iife.js';
    const FONT = 'Calibri';
    const MONO = 'Consolas';
    const MAX_IMAGE_WIDTH = 600; // pixels, de breedte van de tekst op A4

    let libPromise = null;
    function loadLib() {
        if (!libPromise) {
            libPromise = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = LIB;
                script.onload = () => resolve(global.docx);
                script.onerror = () => { libPromise = null; reject(new Error('docx niet geladen')); };
                document.head.appendChild(script);
            });
        }
        return libPromise;
    }

    // De tekst in Markdown kan HTML-codes bevatten, zoals &nbsp; of &euro;
    const area = document.createElement('textarea');
    const decode = (s) => String(s).replace(/&(#\d+|#x[\da-f]+|[a-z]\w*);/gi, (m) => { area.innerHTML = m; return area.value; });
    // Tekens die in een Word-bestand niet mogen
    const clean = (s) => decode(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');

    // Voetnoten ([^1] met verderop "[^1]: tekst") kent de Markdown-lezer niet; die halen we er eerst uit.
    function takeFootnotes(markdown) {
        const notes = new Map();
        let fence = null;
        const kept = markdown.replace(/\r\n?/g, '\n').split('\n').filter((line) => {
            const mark = /^ {0,3}(```+|~~~+)/.exec(line);
            if (mark) {
                if (!fence) fence = mark[1];
                else if (line.trim().startsWith(fence)) fence = null;
            }
            const note = !fence && /^\[\^([^\]\s]+)\]:\s*(.*)$/.exec(line);
            if (note) notes.set(note[1], note[2]);
            return !note;
        });
        return { text: kept.join('\n'), notes };
    }

    async function imageData(href) {
        const m = /^data:image\/(png|jpe?g|gif|webp);base64,([\sA-Za-z0-9+/=]+)$/i.exec(String(href || '').trim());
        if (!m) return null;
        let bytes = Uint8Array.from(atob(m[2].replace(/\s/g, '')), (c) => c.charCodeAt(0));
        let type = m[1].toLowerCase().replace('jpeg', 'jpg');
        const bitmap = await createImageBitmap(new Blob([bytes], { type: `image/${m[1].toLowerCase()}` }));
        const { width, height } = bitmap;
        if (type === 'webp') { // kan niet elke versie van Word tonen
            const canvas = document.createElement('canvas');
            canvas.width = width; canvas.height = height;
            canvas.getContext('2d').drawImage(bitmap, 0, 0);
            const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
            bytes = new Uint8Array(await blob.arrayBuffer());
            type = 'png';
        }
        bitmap.close();
        const scale = Math.min(1, MAX_IMAGE_WIDTH / width);
        return { type, data: bytes, transformation: { width: Math.round(width * scale), height: Math.round(height * scale) } };
    }

    async function build(markdown, { title = '', language = 'nl-NL', labels = { image: 'afbeelding' } } = {}) {
        const D = await loadLib();
        const { text, notes } = takeFootnotes(markdown);
        const footnotes = {};
        const noteIds = new Map();
        const numbering = [];

        // Tekst binnen een alinea
        async function inline(tokens, style = {}) {
            const out = [];
            const run = (s, extra) => new D.TextRun({ ...style, ...extra, text: clean(s) });
            for (const tok of tokens || []) {
                switch (tok.type) {
                    case 'strong': out.push(...await inline(tok.tokens, { ...style, bold: true })); break;
                    case 'em': out.push(...await inline(tok.tokens, { ...style, italics: true })); break;
                    case 'del': out.push(...await inline(tok.tokens, { ...style, strike: true })); break;
                    case 'codespan': out.push(run(tok.text, { font: MONO, size: 20 })); break; // text is hier al HTML-tekst
                    case 'br': out.push(new D.TextRun({ break: 1 })); break;
                    case 'link': {
                        const children = await inline(tok.tokens, { ...style, style: 'Hyperlink' });
                        let url = null;
                        try { url = /^(https?:|mailto:|tel:)/i.test(tok.href) ? new URL(decode(tok.href)).href : null; } catch (e) { /* geen geldig adres */ }
                        if (url) out.push(new D.ExternalHyperlink({ link: url, children }));
                        else out.push(...await inline(tok.tokens, style));
                        break;
                    }
                    case 'image': {
                        const alt = clean(tok.text || '');
                        let image = null;
                        try { image = await imageData(tok.href); } catch (e) { console.warn('Afbeelding overgeslagen', e); }
                        if (image) out.push(new D.ImageRun({ ...image, altText: { name: alt || labels.image, title: '', description: alt } }));
                        else out.push(run(`[${labels.image}${alt ? `: ${alt}` : ''}]`, { italics: true }));
                        break;
                    }
                    case 'html': // net als in het voorbeeld: <br> is een nieuwe regel, opmerkingen vallen weg
                        tok.raw.replace(/<!--[\s\S]*?-->/g, '').split(/<br\s*\/?>/i).forEach((s, i) => {
                            if (i) out.push(new D.TextRun({ break: 1 }));
                            if (s) out.push(run(s));
                        });
                        break;
                    case 'escape': out.push(run(tok.raw.slice(1))); break;
                    case 'text':
                        if (tok.tokens) { out.push(...await inline(tok.tokens, style)); break; }
                        // falls through
                    default: {
                        for (const part of String(tok.raw).split(/(\[\^[^\]\s]+\])/)) {
                            const ref = /^\[\^(.+)\]$/.exec(part);
                            if (ref && notes.has(ref[1])) {
                                if (!noteIds.has(ref[1])) {
                                    const id = noteIds.size + 1;
                                    noteIds.set(ref[1], id);
                                    footnotes[id] = { children: [new D.Paragraph({ children: [new D.TextRun(' '), ...await inline(marked.Lexer.lexInline(notes.get(ref[1])))] })] };
                                }
                                out.push(new D.FootnoteReferenceRun(noteIds.get(ref[1])));
                            } else if (part) {
                                part.split('\n').forEach((s, i) => { if (i) out.push(new D.TextRun({ break: 1 })); if (s) out.push(run(s)); });
                            }
                        }
                    }
                }
            }
            return out;
        }

        const indent = (depth) => ({ left: 720 * depth });

        async function list(tok, depth) {
            const out = [];
            let reference = null;
            if (tok.ordered) {
                reference = `lijst-${numbering.length + 1}`;
                const formats = [D.LevelFormat.DECIMAL, D.LevelFormat.LOWER_LETTER, D.LevelFormat.LOWER_ROMAN];
                numbering.push({
                    reference,
                    levels: Array.from({ length: 9 }, (_, level) => ({
                        level, format: formats[level % 3], text: `%${level + 1}.`, alignment: D.AlignmentType.LEFT,
                        start: level === depth ? Number(tok.start) || 1 : 1,
                        style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
                    })),
                });
            }
            const level = Math.min(depth, 8);
            for (const item of tok.items) {
                let first = true;
                const marker = () => {
                    if (!first) return { indent: indent(depth + 1) };
                    first = false;
                    return tok.ordered ? { numbering: { reference, level } } : { bullet: { level } };
                };
                const box = item.task ? [new D.TextRun({ text: item.checked ? '☑ ' : '☐ ', font: 'Segoe UI Symbol' })] : [];
                for (const child of item.tokens) {
                    if (child.type === 'space') continue;
                    if (child.type === 'text' || child.type === 'paragraph') {
                        const start = first ? box : [];
                        out.push(new D.Paragraph({ ...marker(), spacing: { after: 60 }, children: [...start, ...await inline(child.tokens || [child])] }));
                    } else {
                        if (first) out.push(new D.Paragraph({ ...marker(), children: box }));
                        out.push(...await blocks([child], depth + 1));
                    }
                }
                if (first) out.push(new D.Paragraph({ ...marker(), children: box }));
            }
            return out;
        }

        async function table(tok) {
            const align = { center: D.AlignmentType.CENTER, right: D.AlignmentType.RIGHT };
            const cell = async (c, i, head) => new D.TableCell({
                margins: { top: 60, bottom: 60, left: 100, right: 100 },
                shading: head ? { type: D.ShadingType.CLEAR, color: 'auto', fill: 'E8EEF5' } : undefined,
                children: [new D.Paragraph({ alignment: align[tok.align[i]], style: head ? 'Tabelkop' : undefined, spacing: { after: 0 }, children: await inline(c.tokens) })],
            });
            const row = async (cells, head) => new D.TableRow({
                tableHeader: head, cantSplit: true, children: await Promise.all(cells.map((c, i) => cell(c, i, head))),
            });
            const line = { style: D.BorderStyle.SINGLE, size: 4, color: 'BFC5CD' };
            return new D.Table({
                width: { size: 100, type: D.WidthType.PERCENTAGE },
                borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line },
                rows: [await row(tok.header, true), ...await Promise.all(tok.rows.map((r) => row(r, false)))],
            });
        }

        async function blocks(tokens, depth = 0) {
            const out = [];
            const base = depth ? { indent: indent(depth) } : {};
            for (const tok of tokens) {
                switch (tok.type) {
                    case 'space': case 'def': break;
                    case 'heading': out.push(new D.Paragraph({ heading: D.HeadingLevel[`HEADING_${tok.depth}`], children: await inline(tok.tokens) })); break;
                    case 'list': out.push(...await list(tok, depth)); break;
                    case 'table':
                        out.push(await table(tok), new D.Paragraph({ spacing: { after: 60 }, children: [] }));
                        break;
                    case 'code':
                        out.push(new D.Paragraph({
                            style: 'Code', ...base,
                            children: tok.text.split('\n').map((s, i) => new D.TextRun({ text: clean(s.replace(/&/g, '&amp;')), break: i ? 1 : 0 })),
                        }));
                        break;
                    case 'blockquote':
                        for (const inner of tok.tokens) {
                            if (inner.type === 'paragraph') out.push(new D.Paragraph({ style: 'Citaat', children: await inline(inner.tokens) }));
                            else out.push(...await blocks([inner], depth + 1));
                        }
                        break;
                    case 'hr': out.push(new D.Paragraph({ border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: 'BFC5CD', space: 1 } }, children: [] })); break;
                    case 'html': {
                        const children = await inline([{ type: 'html', raw: tok.raw.trim() }]);
                        if (children.length) out.push(new D.Paragraph({ ...base, children }));
                        break;
                    }
                    default: out.push(new D.Paragraph({ ...base, children: await inline(tok.tokens || [tok]) }));
                }
            }
            return out;
        }

        const children = await blocks(marked.lexer(text));
        const heading = (size, before) => ({
            run: { font: FONT, size, bold: true, color: '1D1D1F' }, paragraph: { spacing: { before, after: 100 }, keepNext: true },
        });
        const doc = new D.Document({
            title: title || undefined,
            creator: 'Markdown Studio',
            styles: {
                default: {
                    document: { run: { font: FONT, size: 22, language: { value: language } }, paragraph: { spacing: { after: 140, line: 276 } } },
                    heading1: heading(36, 240), heading2: heading(28, 280), heading3: heading(24, 220),
                    heading4: heading(22, 200), heading5: heading(22, 180), heading6: heading(22, 180),
                },
                paragraphStyles: [
                    { id: 'Code', name: 'Code', basedOn: 'Normal', run: { font: MONO, size: 19 }, paragraph: { spacing: { before: 80, after: 160, line: 252 } } },
                    { id: 'Tabelkop', name: 'Tabelkop', basedOn: 'Normal', run: { bold: true } },
                    { id: 'Citaat', name: 'Citaat', basedOn: 'Normal', run: { italics: true, color: '55555A' }, paragraph: { indent: { left: 400 } } },
                ],
            },
            numbering: { config: numbering },
            footnotes,
            sections: [{
                properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1418, bottom: 1418, left: 1418, right: 1418 } } },
                children,
            }],
        });
        return D.Packer.toBlob(doc);
    }

    global.WordExport = { build };
})(window);
