/*
 * De opgemaakte weergave (WYSIWYG). Gebruikt ProseMirror (lib/prosemirror) voor het bewerken en
 * editor-model.js voor het lezen en schrijven van Markdown. Elke wijziging komt meteen als Markdown
 * in het tekstvak terecht; de rest van de app leest altijd die Markdown.
 */
(function (global) {
    'use strict';

    const PM = global.PM;
    const { schema, Source, lex, blockNodes } = global.EditorModel;
    const N = schema.nodes;
    const M = schema.marks;

    let view = null;
    let source = new Source();
    let hooks = { change() {}, update() {}, editImage() {}, editLink() {}, imageFile() {}, remoteAllowed: () => false };

    const ancestor = (state, test) => {
        const { $from } = state.selection;
        for (let d = $from.depth; d > 0; d--) if (test($from.node(d))) return { node: $from.node(d), pos: $from.before(d), depth: d };
        return null;
    };
    const isList = (node) => node.type === N.bullet_list || node.type === N.ordered_list;
    const inCell = (state) => PM.isInTable(state);

    /* ---- Opdrachten achter de knoppen ---- */

    // Alle lijstitems in de selectie (het binnenste niveau per regel)
    function selectedItems(state) {
        const found = new Map();
        const { from, to } = state.selection;
        state.doc.nodesBetween(from, to, (node, pos, parent) => {
            if (!node.isTextblock) return true;
            const $pos = state.doc.resolve(pos);
            if ($pos.depth && $pos.parent.type === N.list_item) found.set($pos.before(), $pos.parent);
            return false;
        });
        return [...found].map(([pos, node]) => ({ pos, node }));
    }

    const joinLists = (command) => PM.autoJoin(command, (a, b) => a.type === b.type && isList(a) && (a.lastChild.attrs.checked === null) === (b.firstChild.attrs.checked === null));
    const kindOf = (list, item) => (item.attrs.checked !== null ? 'task' : list.type === N.ordered_list ? 'ordered' : 'bullet');

    // Opsomming, nummering of takenlijst aan, uit of omzetten
    function toggleList(kind) {
        const type = kind === 'ordered' ? N.ordered_list : N.bullet_list;
        const checked = kind === 'task' ? false : null;
        return (state, dispatch, v) => {
            const list = ancestor(state, isList);
            const items = selectedItems(state);
            if (!list || !items.length) {
                // Een kop wordt eerst gewone tekst, want een kop in een lijst leest in Markdown niet prettig
                if (state.selection.$from.parent.type === N.heading) {
                    if (dispatch) { PM.setBlockType(N.paragraph)(state, dispatch); toggleList(kind)(v.state, dispatch, v); }
                    return true;
                }
                const wrap = (s, d, w) => PM.wrapInList(type)(s, d && ((tr) => {
                    if (checked !== null) tr.doc.nodesBetween(tr.selection.from, tr.selection.to, (node, pos) => {
                        if (node.type === N.list_item && node.attrs.checked === null) tr.setNodeMarkup(pos, null, { checked });
                    });
                    d(tr);
                }), w);
                return joinLists(wrap)(state, dispatch, v);
            }
            if (items.every(({ pos, node }) => kindOf(state.doc.resolve(pos).parent, node) === kind)) return PM.liftListItem(N.list_item)(state, dispatch, v);
            if (dispatch) {
                const { tr } = state;
                const lists = new Set();
                for (const { pos, node } of items) {
                    const $pos = state.doc.resolve(pos);
                    if ((node.attrs.checked === null) !== (checked === null)) tr.setNodeMarkup(pos, null, { checked });
                    if ($pos.parent.type !== type && !lists.has($pos.before())) {
                        lists.add($pos.before());
                        tr.setNodeMarkup($pos.before(), type, { tight: $pos.parent.attrs.tight });
                    }
                }
                dispatch(tr.scrollIntoView());
            }
            return true;
        };
    }

    const toggleQuote = (state, dispatch) => {
        const quote = ancestor(state, (n) => n.type === N.blockquote);
        if (!quote) return PM.wrapIn(N.blockquote)(state, dispatch);
        const { $from, $to } = state.selection;
        const range = $from.blockRange($to, (n) => n.type === N.blockquote);
        const target = range && PM.liftTarget(range);
        if (target === null || target === undefined) return false;
        if (dispatch) dispatch(state.tr.lift(range, target).scrollIntoView());
        return true;
    };

    const clearFormat = (state, dispatch) => {
        const { from, to, empty } = state.selection;
        if (dispatch) {
            const { tr } = state;
            if (empty) tr.setStoredMarks([]);
            else Object.values(M).filter((m) => m !== M.link).forEach((m) => tr.removeMark(from, to, m));
            state.doc.nodesBetween(from, to, (node, pos) => {
                if (node.type === N.heading) tr.setNodeMarkup(pos, N.paragraph, {});
            });
            dispatch(tr);
        }
        return true;
    };

    // Een blok na het huidige blok zetten (of in plaats van een lege alinea)
    function insertBlock(node, select) {
        return (state, dispatch) => {
            if (inCell(state)) return false;
            const { $from } = state.selection;
            const depth = $from.depth;
            if (dispatch) {
                const { tr } = state;
                let at;
                const block = depth ? $from.node(depth) : null;
                if (block && block.type === N.paragraph && !block.childCount && $from.node(depth - 1).canReplaceWith($from.index(depth - 1), $from.indexAfter(depth - 1), node.type)) {
                    at = $from.before(depth);
                    tr.replaceWith(at, $from.after(depth), node);
                } else {
                    at = depth ? $from.after(depth) : state.selection.to;
                    const mapped = PM.insertPoint(tr.doc, at, node.type);
                    if (mapped === null) return false;
                    at = mapped;
                    tr.insert(at, node);
                }
                const after = at + node.nodeSize;
                if (select === 'inside') tr.setSelection(PM.TextSelection.near(tr.doc.resolve(at + 1)));
                else {
                    if (after >= tr.doc.content.size) tr.insert(after, N.paragraph.create());
                    tr.setSelection(PM.TextSelection.near(tr.doc.resolve(after), 1));
                }
                dispatch(tr.scrollIntoView());
            }
            return true;
        };
    }

    function insertTable(rows, cols) {
        const row = (type) => N.table_row.create(null, Array.from({ length: cols }, () => type.createAndFill()));
        return insertBlock(N.table.create(null, Array.from({ length: rows }, (_, i) => row(i ? N.table_cell : N.table_header))), 'inside');
    }

    // Na het verwijderen van een rij of kolom blijft de cursor in de tabel
    const stayInTable = (command) => (state, dispatch, v) => {
        if (!inCell(state)) return false;
        const rect = PM.selectedRect(state);
        return command(state, dispatch && ((tr) => {
            const table = tr.doc.nodeAt(rect.tableStart - 1);
            if (table && table.type === N.table) {
                const map = PM.TableMap.get(table);
                const cell = map.map[Math.min(rect.top, map.height - 1) * map.width + Math.min(rect.left, map.width - 1)];
                tr.setSelection(PM.TextSelection.near(tr.doc.resolve(rect.tableStart + cell + 1)));
            }
            dispatch(tr);
        }), v);
    };

    const alignColumn = (align) => (state, dispatch) => {
        if (!inCell(state)) return false;
        if (dispatch) {
            const rect = PM.selectedRect(state);
            const { tr } = state;
            for (let c = rect.left; c < rect.right; c++) {
                const pos = rect.map.map[c];
                const cell = rect.table.nodeAt(pos);
                tr.setNodeMarkup(rect.tableStart + pos, null, { ...cell.attrs, align });
            }
            dispatch(tr); // de rest van de kolom volgt de kopregel, zie tidyTables
        }
        return true;
    };
    const columnAlign = (state) => { if (!inCell(state)) return null; const r = PM.selectedRect(state); return r.table.nodeAt(r.map.map[r.left]).attrs.align; };

    function insertFootnote(state, dispatch) {
        if (!state.selection.$from.parent.inlineContent || state.selection.$from.parent.type === N.code_block || state.selection.$from.parent.type === N.footnote_def) return false;
        if (dispatch) {
            const used = new Set();
            state.doc.descendants((n) => { if (n.attrs.label) used.add(n.attrs.label); });
            let n = 1;
            while (used.has(String(n))) n++;
            const label = String(n);
            const { tr } = state;
            tr.insert(state.selection.to, N.footnote_ref.create({ label }));
            // De uitleg komt onderaan, na de laatste andere voetnoot of tekst
            let at = tr.doc.content.size;
            const last = tr.doc.lastChild;
            if (last.type === N.paragraph && !last.childCount && tr.doc.childCount > 1) at -= last.nodeSize;
            tr.insert(at, N.footnote_def.create({ label }));
            tr.setSelection(PM.TextSelection.create(tr.doc, at + 1));
            dispatch(tr.scrollIntoView());
        }
        return true;
    }

    const lineBreak = (state, dispatch) => {
        if (state.selection.$from.parent.type === N.heading || state.selection.$from.parent.type === N.footnote_def) return true;
        if (dispatch) dispatch(state.tr.replaceSelectionWith(N.hard_break.create({ kind: inCell(state) ? 'html' : 'hard' })).scrollIntoView());
        return true;
    };

    const setBlock = (type, attrs) => (state, dispatch) => PM.setBlockType(type, attrs)(state, dispatch);
    const commands = {
        undo: PM.undo,
        redo: PM.redo,
        bold: PM.toggleMark(M.strong),
        italic: PM.toggleMark(M.em),
        strike: PM.toggleMark(M.strike),
        code: PM.toggleMark(M.code),
        clear: clearFormat,
        paragraph: setBlock(N.paragraph),
        ...Object.fromEntries([1, 2, 3, 4].map((level) => [`h${level}`, setBlock(N.heading, { level })])),
        bullet: toggleList('bullet'),
        ordered: toggleList('ordered'),
        task: toggleList('task'),
        indent: PM.sinkListItem(N.list_item),
        outdent: PM.liftListItem(N.list_item),
        quote: toggleQuote,
        codeblock: (state, dispatch) => {
            const { $from, empty } = state.selection;
            if ($from.parent.type === N.code_block) return PM.setBlockType(N.paragraph)(state, dispatch);
            if (empty && $from.parent.childCount) return insertBlock(N.code_block.create(), 'inside')(state, dispatch);
            return PM.setBlockType(N.code_block)(state, dispatch);
        },
        rule: insertBlock(N.horizontal_rule.create()),
        footnote: insertFootnote,
        rowBefore: (s, d) => (inCell(s) && PM.selectedRect(s).top === 0 ? false : PM.addRowBefore(s, d)), // boven de kopregel kan in Markdown niet
        rowAfter: PM.addRowAfter,
        colBefore: PM.addColumnBefore,
        colAfter: PM.addColumnAfter,
        rowDelete: stayInTable(PM.deleteRow),
        colDelete: stayInTable(PM.deleteColumn),
        tableDelete: PM.deleteTable,
        alignLeft: alignColumn('left'),
        alignCenter: alignColumn('center'),
        alignRight: alignColumn('right'),
    };

    const markOn = (state, type) => {
        const { from, to, empty, $from } = state.selection;
        return empty ? !!type.isInSet(state.storedMarks || $from.marks()) : state.doc.rangeHasMark(from, to, type);
    };
    const listKind = (state) => {
        const item = ancestor(state, (n) => n.type === N.list_item);
        return item ? kindOf(state.doc.resolve(item.pos).parent, item.node) : null;
    };
    const active = {
        bold: (s) => markOn(s, M.strong),
        italic: (s) => markOn(s, M.em),
        strike: (s) => markOn(s, M.strike),
        code: (s) => markOn(s, M.code),
        link: (s) => markOn(s, M.link),
        paragraph: (s) => s.selection.$from.parent.type === N.paragraph,
        ...Object.fromEntries([1, 2, 3, 4].map((level) => [`h${level}`, (s) => s.selection.$from.parent.type === N.heading && s.selection.$from.parent.attrs.level === level])),
        bullet: (s) => listKind(s) === 'bullet',
        ordered: (s) => listKind(s) === 'ordered',
        task: (s) => listKind(s) === 'task',
        quote: (s) => !!ancestor(s, (n) => n.type === N.blockquote),
        codeblock: (s) => s.selection.$from.parent.type === N.code_block,
        alignLeft: (s) => columnAlign(s) === 'left',
        alignCenter: (s) => columnAlign(s) === 'center',
        alignRight: (s) => columnAlign(s) === 'right',
    };

    /* ---- Typen als in Markdown: "# ", "- ", "**vet**" ---- */
    const markRule = (re, type) => new PM.InputRule(re, (state, match, start, end) => {
        const text = match[match.length - 1];
        const full = match[0];
        const from = start + full.indexOf(match[1]);
        if (state.doc.rangeHasMark(from, end, M.code)) return null;
        const marks = state.doc.resolve(from + 1).marks();
        return state.tr.replaceWith(from, end, schema.text(text, type.create().addToSet(marks))).removeStoredMark(type);
    });
    const rules = PM.inputRules({ rules: [
        PM.textblockTypeInputRule(/^(#{1,6})\s$/, N.heading, (m) => ({ level: m[1].length })),
        PM.wrappingInputRule(/^\s*([-+*])\s$/, N.bullet_list, null, (m, node) => node.type === N.bullet_list),
        PM.wrappingInputRule(/^(\d+)[.)]\s$/, N.ordered_list, (m) => ({ order: +m[1] }), (m, node) => node.childCount + node.attrs.order === +m[1]),
        PM.wrappingInputRule(/^\s*>\s$/, N.blockquote),
        PM.textblockTypeInputRule(/^```$/, N.code_block),
        new PM.InputRule(/^\[([ xX])\]\s$/, (state, m, start, end) => {
            const { $from } = state.selection;
            if ($from.depth < 2 || $from.node(-1).type !== N.list_item || $from.index(-1)) return null;
            return state.tr.delete(start, end).setNodeMarkup($from.before(-1), null, { checked: m[1] !== ' ' });
        }),
        new PM.InputRule(/^---$/, (state, m, start) => {
            const $pos = state.doc.resolve(start);
            if ($pos.parent.type !== N.paragraph || $pos.depth !== 1) return null;
            const at = $pos.before();
            const tr = state.tr.replaceWith(at, $pos.after(), [N.horizontal_rule.create(), N.paragraph.create()]);
            return tr.setSelection(PM.TextSelection.create(tr.doc, at + 2));
        }),
        markRule(/(?:^|[^*])(\*\*([^*\s](?:[^*]*[^*\s])?)\*\*)$/, M.strong),
        markRule(/(?:^|[^*])(\*([^*\s](?:[^*]*[^*\s])?)\*)$/, M.em),
        markRule(/(?:^|[^\p{L}\p{N}_])(_([^_\s](?:[^_]*[^_\s])?)_)$/u, M.em),
        markRule(/(?:^|[^~])(~~([^~\s](?:[^~]*[^~\s])?)~~)$/, M.strike),
        markRule(/(?:^|[^`])(`([^`]+)`)$/, M.code),
    ] });

    const splitItem = (state, dispatch, v) => {
        const item = ancestor(state, (n) => n.type === N.list_item);
        return PM.splitListItem(N.list_item, item && item.node.attrs.checked !== null ? { checked: false } : undefined)(state, dispatch, v);
    };
    // Tab in de laatste cel maakt een nieuwe rij, net als in Word
    const nextCell = (state, dispatch, v) => {
        if (!inCell(state)) return false;
        if (PM.goToNextCell(1)(state, dispatch, v)) return true;
        if (dispatch) { PM.addRowAfter(state, dispatch); PM.goToNextCell(1)(v.state, dispatch, v); }
        return true;
    };
    const keys = {
        'Mod-z': PM.undo, 'Shift-Mod-z': PM.redo, 'Mod-y': PM.redo,
        'Mod-b': commands.bold, 'Mod-i': commands.italic, 'Shift-Mod-x': commands.strike,
        'Mod-k': () => { hooks.editLink(); return true; },
        'Mod-Alt-0': commands.paragraph, 'Mod-Alt-1': commands.h1, 'Mod-Alt-2': commands.h2, 'Mod-Alt-3': commands.h3, 'Mod-Alt-4': commands.h4,
        'Shift-Mod-7': commands.ordered, 'Shift-Mod-8': commands.bullet,
        Enter: PM.chainCommands((s, d) => inCell(s) && lineBreak(s, d), splitItem, PM.newlineInCode),
        'Shift-Enter': PM.chainCommands(PM.exitCode, lineBreak),
        'Mod-Enter': PM.exitCode,
        Tab: PM.chainCommands(nextCell, PM.sinkListItem(N.list_item), (s) => !!ancestor(s, (n) => n.type === N.list_item)),
        'Shift-Tab': PM.chainCommands(PM.goToNextCell(-1), PM.liftListItem(N.list_item)),
        Backspace: PM.undoInputRule,
    };

    /* ---- Tabellen netjes houden: één kopregel, en uitlijning per kolom ---- */
    const tidyTables = new PM.Plugin({
        appendTransaction(trs, old, state) {
            if (!trs.some((tr) => tr.docChanged)) return null;
            const { tr } = state;
            state.doc.descendants((node, pos) => {
                if (node.isTextblock) return false;
                if (node.type !== N.table) return true;
                const aligns = [];
                node.forEach((row, rowPos, r) => {
                    row.forEach((cell, cellPos, c) => {
                        if (!r) aligns[c] = cell.attrs.align;
                        const type = r ? N.table_cell : N.table_header;
                        const align = aligns[c] || null;
                        if (cell.type !== type || cell.attrs.align !== align) tr.setNodeMarkup(pos + 1 + rowPos + 1 + cellPos, type, { ...cell.attrs, align });
                    });
                });
                return false;
            });
            return tr.docChanged ? tr : null;
        },
    });

    // Onder een tabel, codeblok of lijn moet je altijd verder kunnen typen
    const needsTail = (doc) => ![N.paragraph, N.heading, N.bullet_list, N.ordered_list, N.footnote_def].includes(doc.lastChild.type);
    const tail = new PM.Plugin({
        appendTransaction(trs, old, state) {
            return trs.some((tr) => tr.docChanged) && needsTail(state.doc) ? state.tr.insert(state.doc.content.size, N.paragraph.create()) : null;
        },
    });

    const placeholder = new PM.Plugin({
        props: {
            attributes: () => ({ 'aria-label': t('editor.visualLabel'), 'aria-multiline': 'true', role: 'textbox' }),
            decorations(state) {
                const { doc } = state;
                if (doc.childCount > 1 || doc.firstChild.type !== N.paragraph || doc.firstChild.childCount) return null;
                return PM.DecorationSet.create(doc, [PM.Decoration.node(0, doc.firstChild.nodeSize, { class: 'placeholder', 'data-placeholder': t('editor.placeholder') })]);
            },
        },
    });

    /* ---- Weergave van taken en afbeeldingen ---- */
    function itemView(node, v, getPos) {
        const dom = document.createElement('li');
        if (node.attrs.checked === null) return { dom, contentDOM: dom, update: (n) => n.type === N.list_item && n.attrs.checked === null };
        dom.className = 'task';
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.contentEditable = 'false';
        box.checked = node.attrs.checked;
        box.setAttribute('aria-label', t('visual.task'));
        box.addEventListener('mousedown', (e) => e.preventDefault());
        box.addEventListener('change', () => v.dispatch(v.state.tr.setNodeMarkup(getPos(), null, { checked: box.checked })));
        const contentDOM = document.createElement('div');
        dom.append(box, contentDOM);
        return {
            dom, contentDOM,
            update(n) { if (n.type !== N.list_item || n.attrs.checked === null) return false; box.checked = n.attrs.checked; return true; },
            stopEvent: (e) => e.target === box,
            ignoreMutation: (m) => m.type !== 'selection' && !contentDOM.contains(m.target),
        };
    }
    function imageView(node) {
        const { src, alt, title } = node.attrs;
        let dom;
        if (!isSafeUrl(src, { image: true }) || (isRemoteUrl(src) && !hooks.remoteAllowed())) {
            dom = document.createElement('span');
            dom.className = isRemoteUrl(src) ? 'remote-image' : 'missing-image';
            dom.textContent = alt || t('word.imageLabel');
        } else {
            dom = document.createElement('img');
            dom.src = src;
            dom.alt = alt;
        }
        dom.title = title || alt || '';
        return { dom };
    }
    const nodeViews = () => ({ list_item: itemView, image: imageView });

    /* ---- Plakken ---- */
    // Lijsten uit Word staan op het klembord als losse alinea's met een bolletje of nummer ervoor
    function wordLists(html) {
        if (!/mso-list/i.test(html)) return html;
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const level = (p) => { const m = /mso-list:[^;"']*level(\d+)/i.exec(p.getAttribute('style') || ''); return m ? +m[1] : 0; };
        let stack = [];
        let last = null;
        for (const p of [...doc.querySelectorAll('p')]) {
            const depth = level(p);
            if (!depth) { stack = []; last = null; continue; }
            if (last && last.nextElementSibling !== p) stack = [];
            const bullet = [...p.querySelectorAll('span')].find((s) => /mso-list:\s*ignore/i.test(s.getAttribute('style') || ''));
            const mark = bullet ? bullet.textContent.trim() : '';
            if (bullet) bullet.remove();
            const li = doc.createElement('li');
            const inner = doc.createElement('p');
            inner.append(...p.childNodes);
            li.append(inner);
            while (stack.length > depth) stack.pop();
            if (!stack.length) {
                const list = doc.createElement(/^\(?[0-9a-z]{1,3}[.)]/i.test(mark) ? 'ol' : 'ul');
                p.replaceWith(list);
                stack.push(list);
                last = list;
            } else {
                while (stack.length < depth) {
                    const list = doc.createElement(/^\(?[0-9a-z]{1,3}[.)]/i.test(mark) ? 'ol' : 'ul');
                    stack[stack.length - 1].lastElementChild.append(list);
                    stack.push(list);
                }
                p.remove();
            }
            stack[stack.length - 1].append(li);
        }
        return doc.body.innerHTML;
    }

    function textSlice(text) {
        const nodes = blockNodes(lex(text.replace(/\r\n?/g, '\n')));
        if (!nodes.length) return PM.Slice.empty;
        const open = (n) => (n.type === N.paragraph ? 1 : 0);
        return new PM.Slice(PM.Fragment.from(nodes), open(nodes[0]), open(nodes[nodes.length - 1]));
    }

    function handlePaste(v, event, slice) {
        const file = [...(event.clipboardData ? event.clipboardData.files : [])].find((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.type));
        const html = event.clipboardData ? event.clipboardData.getData('text/html') : '';
        if (file && !/<(p|table|h\d|li)\b/i.test(html)) { hooks.imageFile(file); return true; }
        const { state } = v;
        const text = event.clipboardData ? event.clipboardData.getData('text/plain').trim() : '';
        if (!state.selection.empty && state.selection instanceof PM.TextSelection && /^https?:\/\/\S+$/i.test(text) && state.selection.$from.sameParent(state.selection.$to) && state.selection.$from.parent.type !== N.code_block) {
            v.dispatch(state.tr.addMark(state.selection.from, state.selection.to, M.link.create({ href: text })));
            return true;
        }
        // In een tabelcel past alleen tekst: alinea's worden regels
        let hasTable = false;
        slice.content.descendants((n) => { if (n.type.spec.tableRole) hasTable = true; });
        if (inCell(state) && !hasTable && !(state.selection instanceof PM.CellSelection)) {
            const inline = [];
            const add = (nodes) => { if (inline.length && nodes.length) inline.push(N.hard_break.create({ kind: 'html' })); inline.push(...nodes); };
            slice.content.descendants((n) => {
                if (n.isInline) { inline.push(n); return false; }
                if (!n.isTextblock) return true;
                add(n.type === N.code_block ? n.textContent.split('\n').flatMap((l, i) => [...(i ? [N.hard_break.create({ kind: 'html' })] : []), ...(l ? [schema.text(l, [M.code.create()])] : [])]) : n.content.content);
                return false;
            });
            v.dispatch(state.tr.replaceSelection(new PM.Slice(PM.Fragment.from(inline), 0, 0)).scrollIntoView());
            return true;
        }
        return false;
    }

    function plugins() {
        return [
            rules,
            PM.keymap(keys),
            PM.keymap(PM.baseKeymap),
            PM.history(),
            PM.dropCursor({ color: false, class: 'drop-cursor' }),
            PM.gapCursor(),
            tidyTables,
            tail,
            placeholder,
            PM.tableEditing(),
        ];
    }

    function newState(markdown) {
        source = new Source();
        let doc = source.parse(markdown);
        if (needsTail(doc)) doc = doc.copy(doc.content.addToEnd(N.paragraph.create()));
        return PM.EditorState.create({ doc, plugins: plugins(), selection: PM.Selection.findFrom(doc.resolve(0), 1, true) || PM.Selection.atStart(doc) });
    }

    const api = {
        mount(host, given) {
            hooks = { ...hooks, ...given };
            view = new PM.EditorView({ mount: host }, {
                state: newState(''),
                nodeViews: nodeViews(),
                handlePaste,
                transformPastedHTML: wordLists,
                clipboardTextParser: textSlice,
                clipboardTextSerializer: (slice) => {
                    const { content } = slice;
                    const first = content.firstChild;
                    if (!first) return '';
                    if (first.isInline) return source.fragment([N.paragraph.create(null, content)]);
                    if (content.childCount === 1 && first.type === N.code_block) return first.textContent;
                    if (first.type.spec.tableRole && first.type !== N.table) return content.textBetween(0, content.size, '\n');
                    return source.fragment(content.content);
                },
                handleDOMEvents: {
                    click(v, e) {
                        const a = e.target.closest && e.target.closest('a[href]');
                        if (!a) return false;
                        e.preventDefault();
                        if (e.metaKey || e.ctrlKey) window.open(a.href, '_blank', 'noopener,noreferrer');
                        return true;
                    },
                },
                handleDoubleClickOn(v, pos, node) {
                    if (node.type === N.image) { hooks.editImage(); return true; }
                    return false;
                },
                dispatchTransaction(tr) {
                    view.updateState(view.state.apply(tr));
                    if (tr.docChanged && !tr.getMeta('sync')) hooks.change(source.serialize(view.state.doc));
                    hooks.update();
                },
            });
            return view;
        },
        get view() { return view; },
        get state() { return view.state; },

        // Een ander document
        load(markdown) { view.updateState(newState(markdown)); hooks.update(); },

        // Dezelfde tekst, elders gewijzigd (in de Markdown-weergave): alleen het verschil verwerken, zodat
        // ongedaan maken blijft werken
        update(markdown) {
            const next = source.parse(markdown);
            const old = view.state.doc;
            let start = 0;
            while (start < old.childCount && start < next.childCount && old.child(start).eq(next.child(start))) start++;
            let end = 0;
            // De lege alinea onderaan (om verder te typen) staat niet in de Markdown
            const oldLast = old.childCount - (old.childCount - start > 0 && EditorModel.isEmpty(old.lastChild) && !EditorModel.isEmpty(next.lastChild) ? 1 : 0);
            while (oldLast - end > start && next.childCount - end > start && old.child(oldLast - 1 - end).eq(next.child(next.childCount - 1 - end))) end++;
            const at = (i) => { let p = 0; for (let k = 0; k < i; k++) p += old.child(k).nodeSize; return p; };
            const nodes = [];
            for (let i = start; i < next.childCount - end; i++) nodes.push(next.child(i));
            const from = at(start);
            const to = at(oldLast - end);
            if (from !== to || nodes.length) {
                const tr = view.state.tr;
                if (!nodes.length && from === 0 && to === old.content.size) nodes.push(N.paragraph.create());
                tr.replace(from, to, new PM.Slice(PM.Fragment.from(nodes), 0, 0));
                view.dispatch(tr.setMeta('sync', true));
            }
            source.adopt(view.state.doc);
        },

        run(name) {
            const command = commands[name];
            if (!command) return false;
            const done = command(view.state, view.dispatch, view);
            view.focus();
            return done;
        },
        can: (name) => !commands[name] || commands[name](view.state, undefined, view),
        isActive: (name) => !!active[name] && active[name](view.state),
        inTable: () => inCell(view.state),
        insertTable(rows, cols) { insertTable(rows, cols)(view.state, view.dispatch); view.focus(); },

        // De koppeling waar de cursor in staat, met de tekst ervan
        currentLink() {
            const { state } = view;
            const { from, to, empty, $from } = state.selection;
            const mark = M.link.isInSet(empty ? $from.marks() : (state.doc.nodeAt(from) || { marks: [] }).marks) || (empty && $from.nodeBefore && M.link.isInSet($from.nodeBefore.marks));
            if (!mark) return { from, to, href: '', text: state.doc.textBetween(from, to, ' ') };
            let start = $from.start();
            let range = null;
            $from.parent.forEach((n) => {
                const end = start + n.nodeSize;
                if (mark.isInSet(n.marks)) range = range && range.to === start ? { from: range.from, to: end } : (range && range.to >= from ? range : { from: start, to: end });
                start = end;
            });
            return { ...range, href: mark.attrs.href, title: mark.attrs.title, text: state.doc.textBetween(range.from, range.to, ' '), mark };
        },
        setLink({ from, to, text: before, mark, title }, href, text) {
            const { state } = view;
            const { tr } = state;
            if (!href) { if (mark) tr.removeMark(from, to, M.link); } else {
                const label = text || href;
                if (label !== before || from === to) {
                    const marks = state.doc.resolve(from === to ? from : from + 1).marks().filter((m) => m.type !== M.link);
                    tr.replaceWith(from, to, schema.text(label, marks));
                    to = from + label.length;
                }
                tr.removeMark(from, to, M.link).addMark(from, to, M.link.create({ href, title: title || '' }));
                tr.setSelection(PM.TextSelection.create(tr.doc, to)).removeStoredMark(M.link);
            }
            view.dispatch(tr.scrollIntoView());
            view.focus();
        },
        canLink: () => view.state.selection.$from.parent.inlineContent && view.state.selection.$from.parent.type !== N.code_block && view.state.selection.$from.sameParent(view.state.selection.$to),

        currentImage() { const n = view.state.selection.node; return n && n.type === N.image ? n.attrs : null; },
        setImage(attrs) {
            const { state } = view;
            const node = N.image.create({ title: '', ref: null, ...attrs });
            view.dispatch(state.tr.replaceSelectionWith(node, true).scrollIntoView());
            view.focus();
        },

        refresh() { view.setProps({ nodeViews: nodeViews() }); },
        hasRemoteImages: () => !!view.dom.querySelector('.remote-image'),

        // Van en naar de plek in de Markdown, zodat je bij het wisselen op dezelfde plek blijft
        markdownOffset() {
            source.serialize(view.state.doc);
            const { $from } = view.state.selection;
            return source.offsets[$from.index(0)] ?? 0;
        },
        goToOffset(offset) {
            let index = 0;
            (source.items || []).forEach((it, i) => { if ((it.from ?? 0) <= offset) index = i; });
            const { doc } = view.state;
            index = Math.min(index, doc.childCount - 1);
            let pos = 0;
            for (let i = 0; i < index; i++) pos += doc.child(i).nodeSize;
            view.dispatch(view.state.tr.setSelection(PM.Selection.findFrom(doc.resolve(pos), 1, true) || PM.Selection.atEnd(doc)).setMeta('sync', true));
            const dom = view.nodeDOM(pos);
            if (index && dom && dom.scrollIntoView) dom.scrollIntoView({ block: 'center' });
        },
        focus() { view.focus(); },

        // Een plek aanwijzen: selecteren en in het midden van het scherm zetten
        showRange(from, to) {
            const { doc } = view.state;
            const node = doc.nodeAt(from);
            const single = node && from + node.nodeSize === to && !node.isText;
            const selection = single && (node.isAtom || !node.childCount) && !node.isTextblock ? PM.NodeSelection.create(doc, from)
                : PM.TextSelection.between(doc.resolve(from), doc.resolve(to));
            view.dispatch(view.state.tr.setSelection(selection));
            view.focus();
            const { node: dom, offset } = view.domAtPos(selection.from);
            const target = view.nodeDOM(selection.from) || dom.childNodes[offset] || dom;
            const box = target.nodeType === 1 ? target : target.parentElement;
            if (box) box.scrollIntoView({ block: 'center' });
        },
        // Dezelfde plek in de Markdown. Binnen een blok zoeken we op de tekst; lukt dat niet, dan het hele blok.
        markdownRange(from, to) {
            const { doc } = view.state;
            const markdown = source.serialize(doc);
            const index = doc.resolve(from).index(0);
            const start = source.offsets[index] ?? 0;
            const end = index + 1 < doc.childCount ? source.offsets[index + 1] ?? markdown.length : markdown.length;
            const block = markdown.slice(start, end).trimEnd();
            const node = doc.nodeAt(from);
            const blockPos = doc.resolve(from).posAtIndex(index, 0);
            const wanted = node && node.type === N.image ? `![${node.attrs.alt}]` : doc.textBetween(from, to, '\n').split('\n')[0];
            if (from > blockPos && wanted) {
                // Het hoeveelste voorkomen in dit blok is het?
                let nth = 0;
                if (node && node.type === N.image) doc.nodesBetween(blockPos, from, (n, pos) => { if (pos >= blockPos && pos < from && n.type === N.image && n.attrs.alt === node.attrs.alt) nth++; });
                else nth = doc.textBetween(blockPos, from, '\n').split(wanted).length - 1;
                let at = block.indexOf(wanted);
                while (nth-- > 0 && at >= 0) at = block.indexOf(wanted, at + wanted.length);
                if (at >= 0) return [start + at, start + at + wanted.length];
            }
            return [start, start + block.length];
        },
        // Een alinea of kop omzetten naar een kopniveau (0 = gewone tekst). Vet hoort niet in een kop.
        makeHeading(pos, level) {
            const { state } = view;
            const node = state.doc.nodeAt(pos);
            const tr = state.tr.setNodeMarkup(pos, level ? N.heading : N.paragraph, level ? { level } : null);
            if (level && node.type === N.paragraph) tr.removeMark(pos, pos + node.nodeSize, M.strong);
            view.dispatch(tr);
        },
        // Alinea's met losse opsommingstekens omzetten naar een echte lijst
        makeList(from, to, marker) {
            const { state } = view;
            const items = [];
            state.doc.nodesBetween(from, to, (node) => {
                if (node.type !== N.paragraph) return true;
                let line = [];
                const close = () => { if (line.some((n) => !n.isText || n.text.trim())) items.push(line); line = []; };
                node.forEach((n) => { if (n.type === N.hard_break) close(); else line.push(n); });
                close();
                return false;
            });
            const nodes = items.map((line) => {
                const text = line.filter((n) => n.isText).map((n) => n.text).join('');
                let cut = (marker.exec(text) || [''])[0].length;
                const content = [];
                for (const n of line) {
                    if (!cut || !n.isText) { content.push(n); continue; }
                    const skip = Math.min(cut, n.text.length);
                    cut -= skip;
                    if (skip < n.text.length) content.push(n.cut(skip));
                }
                return N.list_item.create(null, N.paragraph.create(null, content));
            });
            view.dispatch(state.tr.replaceWith(from, to, N.bullet_list.create(null, nodes)));
        },
    };

    global.VisualEditor = api;
})(window);
