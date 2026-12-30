// State management
let currentFileHandle = null; // File System Access API handle
let currentFileModified = null; // wijzigingstijd bij openen of opslaan, om te zien of een ander het bestand intussen wijzigde
let currentFileName = t('file.untitled');
let currentContent = '';

// Check if File System Access API is supported
const supportsFileSystemAccess = 'showOpenFilePicker' in window;

// DOM elements
const dropZone = document.getElementById('drop-zone');
const content = document.getElementById('content');
const fileInput = document.getElementById('file-input');
const openFileBtn = document.getElementById('open-file');
const newFileBtn = document.getElementById('new-file');
const themeToggle = document.getElementById('theme-toggle');
const recentList = document.getElementById('recent-list');
const visualPane = document.getElementById('visual-pane');
const editorPane = document.getElementById('editor-pane');
const previewPane = document.getElementById('preview-pane');
const markdownEditor = document.getElementById('markdown-editor');
const fileNameDisplay = document.getElementById('file-name');
const saveFileBtn = document.getElementById('save-file');
const importWordBtn = document.getElementById('import-word');
const wordInput = document.getElementById('word-input');
const copyMarkdownBtn = document.getElementById('copy-markdown');
const toast = document.getElementById('toast');
const includeImagesCheckbox = document.getElementById('include-images');
const langToggle = document.getElementById('lang-toggle');
const saveLabel = document.getElementById('save-label');
const remoteBar = document.getElementById('remote-bar');

// Weergaven: 'visual' (opgemaakt), 'markdown' en 'split' (Markdown met voorbeeld ernaast)
let viewMode = 'visual';
let documentOpen = false;
let visualText = ''; // de Markdown die de opgemaakte weergave laat zien

// Configure marked.js for better rendering
marked.setOptions({
    breaks: true,
    gfm: true,
    highlight: function(code, lang) {
        if (lang && hljs.getLanguage(lang)) {
            try {
                return hljs.highlight(code, { language: lang }).value;
            } catch (err) {
                console.error(err);
            }
        }
        return hljs.highlightAuto(code).value;
    }
});

// Veiligheid: een Markdown-bestand (of een Word-document dat hier wordt omgezet) kan ruwe HTML
// bevatten. Die tonen we als tekst en voeren we nooit uit. Links en afbeeldingen mogen alleen
// naar veilige adressen wijzen (geen javascript: e.d.).
function escapeHtml(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function isSafeUrl(href, { image = false } = {}) {
    const url = String(href || '').trim();
    if (/^(#|\/|\.\/|\.\.\/)/.test(url)) return true;              // anker of relatief pad
    if (/^(https?:|mailto:|tel:)/i.test(url)) return true;
    if (image && /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(url)) return true;
    return !/^[a-z][a-z0-9+.-]*:/i.test(url);                          // relatief zonder protocol
}
// Een afbeelding van internet verraadt aan die website dat je het document opent. Daarom pas na een klik.
let allowRemoteImages = false;
function isRemoteUrl(href) {
    try {
        const url = new URL(String(href || '').trim(), location.href);
        return /^https?:$/.test(url.protocol) && url.origin !== location.origin;
    } catch (e) { return false; }
}
marked.use({
    renderer: {
        // HTML blijft zichtbaar als tekst, op twee dingen na: <br> is een nieuwe regel (zo staan
        // regeleinden in een tabelcel) en een opmerking (<!-- … -->) hoort niet in beeld.
        html(html) {
            const text = (typeof html === 'object' ? html.text : html).replace(/<!--[\s\S]*?-->/g, '');
            return escapeHtml(text).replace(/&lt;br\s*\/?&gt;/gi, '<br>');
        },
        link(href, title, text) {
            if (!isSafeUrl(href)) return text;
            const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
            const target = /^\s*#/.test(href) ? '' : ' target="_blank"'; // het document blijft in dit venster staan
            return `<a href="${escapeHtml(href)}"${titleAttr}${target} rel="noopener noreferrer">${text}</a>`;
        },
        image(href, title, text) {
            if (!isSafeUrl(href, { image: true })) return escapeHtml(text || '');
            if (!allowRemoteImages && isRemoteUrl(href)) {
                return `<span class="remote-image">${escapeHtml(text || t('word.imageLabel'))}</span>`;
            }
            const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
            return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text || '')}"${titleAttr}>`;
        },
    },
});

// Weergave: volgt de computer, totdat je zelf iets anders kiest
const THEME_KEY = 'mdstudio.theme';
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

function storedTheme() {
    try {
        const own = localStorage.getItem(THEME_KEY);
        if (own) return own;
        return localStorage.getItem('theme') === 'dark' ? 'dark' : null; // keuze uit een oudere versie
    } catch (e) { return null; }
}

function applyTheme() {
    const dark = (storedTheme() || (systemDark.matches ? 'dark' : 'light')) === 'dark';
    document.body.classList.toggle('dark-mode', dark);
    document.body.classList.toggle('light-mode', !dark);
    document.querySelector('.sun').style.display = dark ? 'none' : 'block';
    document.querySelector('.moon').style.display = dark ? 'block' : 'none';
    document.getElementById('highlight-light').disabled = dark;
    document.getElementById('highlight-dark').disabled = !dark;
}
systemDark.addEventListener('change', applyTheme);

themeToggle.addEventListener('click', () => {
    const next = document.body.classList.contains('dark-mode') ? 'light' : 'dark';
    try {
        localStorage.removeItem('theme');
        // Kies je wat de computer al heeft, dan volgt de app die weer
        if (next === (systemDark.matches ? 'dark' : 'light')) localStorage.removeItem(THEME_KEY);
        else localStorage.setItem(THEME_KEY, next);
    } catch (e) { /* geen opslag beschikbaar */ }
    applyTheme();
});

// Laat het document van de opgemaakte weergave gelijklopen met het tekstvak
function syncVisual() {
    if (markdownEditor.value === visualText) return;
    VisualEditor.update(markdownEditor.value);
    visualText = markdownEditor.value;
}

// Wisselen van weergave. De Markdown in het tekstvak is altijd de bron.
function setViewMode(mode) {
    const before = viewMode;
    const offset = !documentOpen ? 0 : before === 'visual' ? VisualEditor.markdownOffset() : markdownEditor.selectionStart;
    viewMode = mode;
    visualPane.hidden = mode !== 'visual';
    editorPane.hidden = mode === 'visual';
    previewPane.hidden = mode !== 'split';
    if (documentOpen && mode !== before) {
        if (mode === 'visual') {
            syncVisual();
            VisualEditor.goToOffset(offset);
        } else {
            if (mode === 'split') updatePreview();
            if (before === 'visual') scrollEditorTo(offset);
        }
        focusEditor();
    }
    updateRemoteBar();
    Ribbon.update();
    document.dispatchEvent(new CustomEvent('viewchange'));
}

// Voor onderdelen die meelopen met de tekst, zoals Digitoegankelijkheid checken
function documentChanged(opened = false) {
    document.dispatchEvent(new CustomEvent('documentchange', { detail: { opened } }));
}

function focusEditor() {
    if (viewMode === 'visual') VisualEditor.focus(); else markdownEditor.focus();
}

// Een tekstvak kan niet zelf naar een plek in de tekst; een onzichtbare kopie meet hoe hoog die staat
function scrollEditorTo(offset) {
    markdownEditor.setSelectionRange(offset, offset);
    const copy = document.createElement('div');
    const style = getComputedStyle(markdownEditor);
    for (const name of ['font', 'letterSpacing', 'lineHeight', 'padding', 'tabSize']) copy.style[name] = style[name];
    Object.assign(copy.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', width: `${markdownEditor.clientWidth}px` });
    copy.textContent = markdownEditor.value.slice(0, offset);
    document.body.append(copy);
    markdownEditor.scrollTop = Math.max(0, copy.offsetHeight - markdownEditor.clientHeight / 3);
    copy.remove();
}

function updateRemoteBar() {
    remoteBar.hidden = !documentOpen || !(viewMode === 'visual' ? VisualEditor.hasRemoteImages() : viewMode === 'split' && content.querySelector('.remote-image'));
}

VisualEditor.mount(document.getElementById('visual-editor'), {
    change(markdown) {
        markdownEditor.value = markdown;
        visualText = markdownEditor.value;
        updateUnsaved();
        updateRemoteBar();
        documentChanged();
    },
    update() { if (documentOpen) Ribbon.update(); },
    editLink: () => Ribbon.openLink(true),
    editImage: () => Ribbon.openImage(true),
    imageFile: (file) => Ribbon.imageFile(file),
    remoteAllowed: () => allowRemoteImages,
});

// Markdown rendering
function updatePreview() {
    currentContent = markdownEditor.value;
    content.innerHTML = marked.parse(currentContent);
    updateRemoteBar();
    content.querySelectorAll('pre code').forEach((block) => hljs.highlightElement(block));
}

document.getElementById('remote-show').addEventListener('click', () => {
    allowRemoteImages = true; // alleen voor dit document
    VisualEditor.refresh();
    if (viewMode === 'split') updatePreview();
    updateRemoteBar();
});

// Niet-opgeslagen werk. savedContent is de tekst zoals die het laatst is geopend of opgeslagen;
// null = nog nergens opgeslagen (net omgezet uit Word of PDF, of een geanonimiseerde kopie).
let savedContent = '';
const unsavedBadge = document.getElementById('unsaved');

function hasUnsavedWork() {
    return documentOpen && markdownEditor.value !== savedContent;
}

function updateUnsaved() {
    unsavedBadge.hidden = !hasUnsavedWork();
}

function markSaved(text) {
    savedContent = text;
    updateUnsaved();
}

// Eigen vraagvenster. Geeft true als de tweede knop (doorgaan) is gekozen.
const askDialog = document.getElementById('discard-dialog');
function ask({ title, text, stay, go }) {
    if (askDialog.open) return Promise.resolve(false);
    document.getElementById('discard-title').textContent = title;
    document.getElementById('discard-text').textContent = text;
    document.getElementById('discard-cancel').textContent = stay;
    document.getElementById('discard-ok').textContent = go;
    askDialog.returnValue = '';
    askDialog.showModal();
    return new Promise((resolve) => {
        askDialog.addEventListener('close', () => resolve(askDialog.returnValue === 'ok'), { once: true });
    });
}
document.getElementById('discard-ok').addEventListener('click', () => askDialog.close('ok'));
document.getElementById('discard-cancel').addEventListener('click', () => askDialog.close(''));

// Vraag of niet-opgeslagen werk weg mag. Geeft true als er niets te verliezen is of als het mag.
function mayDiscard() {
    if (!hasUnsavedWork()) return Promise.resolve(true);
    return ask({ title: t('discard.title'), text: t('discard.text', { name: currentFileName }), stay: t('discard.stay'), go: t('discard.go') });
}

// Tabblad sluiten of verversen: de browser toont dan zijn eigen vraag
window.addEventListener('beforeunload', (e) => {
    if (!hasUnsavedWork()) return;
    e.preventDefault();
    e.returnValue = '';
});

// Een document tonen, met de cursor aan het begin
function showEditor(markdown = '', fileName = t('file.untitled'), { saved = true } = {}) {
    documentOpen = true;
    allowRemoteImages = false;
    markdownEditor.value = markdown;
    currentContent = markdown;
    markSaved(saved ? markdownEditor.value : null); // het tekstvak zet regeleinden om, dus daarmee vergelijken
    currentFileName = fileName;
    fileNameDisplay.textContent = fileName;
    document.title = `${fileName} – ${t('app.name')}`;

    visualText = markdownEditor.value;
    VisualEditor.load(visualText);
    Ribbon.documentChanged();
    Ribbon.openTab('start');
    setViewMode('visual');
    content.textContent = '';

    markdownEditor.setSelectionRange(0, 0);
    markdownEditor.scrollTop = 0;
    visualPane.scrollTop = 0;
    previewPane.scrollTop = 0;
    focusEditor();
    documentChanged(true);
}

// Recent geopend. De browser bewaart een verwijzing naar het bestand (geen inhoud), zodat het met één klik
// weer opent. Kan de browser dat niet (Safari, Firefox), dan opent een klik de bestandskiezer.
const RECENT_MAX = 10;
let recentFiles = [];

function recentStore(mode, action) {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open('markdown-studio', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('recent', { keyPath: 'id' });
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('recent', mode);
            const request = action(tx.objectStore('recent'));
            tx.oncomplete = () => { db.close(); resolve(request && request.result); };
            tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
        };
    });
}

async function loadRecentFiles() {
    try {
        localStorage.removeItem('recentFiles'); // lijst uit een oudere versie, zonder verwijzingen
        recentFiles = (await recentStore('readonly', (store) => store.getAll())).sort((a, b) => b.date.localeCompare(a.date));
    } catch (e) { recentFiles = []; }
    renderRecentFiles();
}

async function sameFile(entry, name, handle) {
    if (!entry.handle || !handle) return !entry.handle && !handle && entry.name === name;
    try { return await entry.handle.isSameEntry(handle); } catch (e) { return false; }
}

// Alleen bestanden die echt op de computer staan; een bestand zonder verwijzing is niet terug te vinden.
async function addToRecentFiles(name, handle = null) {
    if (supportsFileSystemAccess && !handle) return;
    const old = [];
    for (const entry of recentFiles) if (await sameFile(entry, name, handle)) old.push(entry.id);
    const entry = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name, date: new Date().toISOString(), handle };
    try {
        await recentStore('readwrite', (store) => {
            old.forEach((id) => store.delete(id));
            recentFiles.filter((f) => !old.includes(f.id)).slice(RECENT_MAX - 1).forEach((f) => store.delete(f.id));
            return store.put(entry);
        });
    } catch (e) { console.error(e); }
    await loadRecentFiles();
}

async function forgetRecentFile(id) {
    try { await recentStore('readwrite', (store) => store.delete(id)); } catch (e) { console.error(e); }
    await loadRecentFiles();
}

async function openRecentFile(entry) {
    if (!entry.handle) { openFileBtn.click(); return; }
    try {
        if (entry.handle.requestPermission && await entry.handle.requestPermission({ mode: 'read' }) !== 'granted') {
            showToast(t('recent.denied', { name: entry.name }), { error: true, duration: 6000 });
            return;
        }
        await handleFile(await entry.handle.getFile(), entry.handle);
    } catch (err) {
        console.error(err);
        if (err.name === 'NotFoundError') await forgetRecentFile(entry.id);
        showToast(t(err.name === 'NotFoundError' ? 'recent.missing' : 'alert.readError', { name: entry.name }), { error: true, duration: 6000 });
    }
}

function renderRecentFiles() {
    recentList.innerHTML = '';

    if (recentFiles.length === 0) {
        const li = document.createElement('li');
        li.className = 'empty';
        li.textContent = t('sidebar.recentEmpty');
        recentList.appendChild(li);
        return;
    }

    recentFiles.forEach((file) => {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'recent-file-item';
        button.title = file.name;

        const fileName = document.createElement('span');
        fileName.className = 'file-name';
        fileName.textContent = file.name;

        const fileDate = document.createElement('span');
        fileDate.className = 'file-date';
        fileDate.textContent = formatDate(file.date);

        button.append(fileName, fileDate);
        button.addEventListener('click', () => openRecentFile(file));
        li.append(button);
        recentList.append(li);
    });
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return t('date.justNow');
    if (diffMins < 60) return t('date.minutes', { n: diffMins });
    if (diffHours < 24) return t('date.hours', { n: diffHours });
    if (diffDays < 7) return t('date.days', { n: diffDays });

    return date.toLocaleDateString(I18n.locale, { day: 'numeric', month: 'short' });
}

// Korte melding onderin beeld
let toastTimer = null;
function showToast(message, { error = false, duration = 3000 } = {}) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.toggle('error', error);
    toast.classList.add('visible');
    if (duration) {
        toastTimer = setTimeout(() => toast.classList.remove('visible'), duration);
    }
}

function formatSize(bytes) {
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    while (bytes >= 1024 && i < units.length - 1) { bytes /= 1024; i++; }
    return `${bytes.toLocaleString(I18n.locale, { maximumFractionDigits: i ? 1 : 0 })} ${units[i]}`;
}

// Word-document (.docx) omzetten naar Markdown en openen in de editor. Geeft true terug als het lukte.
let isImporting = false;
async function importWordFile(file, handle = null) {
    if (isImporting) return false;
    isImporting = true;
    showToast(t('word.converting', { name: file.name }), { duration: 0 });
    try {
        const { markdown, imageCount } = await WordImport.convertDocx(file, {
            includeImages: includeImagesCheckbox.checked,
            labels: { image: t('word.imageLabel'), images: t('word.imagesHeading') },
        });
        const mdName = file.name.replace(/\.docx?$/i, '') + '.md';

        currentFileHandle = null; // opslaan maakt een nieuw .md-bestand
        showEditor(markdown, mdName, { saved: false });
        addToRecentFiles(file.name, handle);

        const textLength = WordImport.stripEmbeddedImages(markdown, t('word.imageLabel')).length;
        const chars = textLength.toLocaleString(I18n.locale);
        if (imageCount) {
            const size = formatSize(new Blob([markdown]).size);
            showToast(t('word.convertedImages', { chars, images: imageCount, size }), { duration: 6000 });
        } else {
            showToast(t('word.converted', { chars }), { duration: 5000 });
        }
        return true;
    } catch (err) {
        console.error(err);
        const key = `word.error.${err.code || 'generic'}`;
        showToast(t(key) === key ? t('word.error.generic') : t(key), { error: true, duration: 7000 });
        return false;
    } finally {
        isImporting = false;
    }
}

// PDF omzetten naar Markdown en openen in de editor. Geeft true terug als het lukte.
async function importPdfFile(file, handle = null) {
    if (isImporting) return false;
    isImporting = true;
    showToast(t('word.converting', { name: file.name }), { duration: 0 });
    try {
        const { markdown, pageCount, emptyPages, tagged } = await PdfImport.convertPdf(file, {
            labels: { image: t('word.imageLabel') },
            onProgress: (page, pages) => {
                if (pages > 1) showToast(t('pdf.progress', { name: file.name, page, pages }), { duration: 0 });
            },
        });
        const mdName = file.name.replace(/\.pdf$/i, '') + '.md';

        currentFileHandle = null; // opslaan maakt een nieuw .md-bestand
        showEditor(markdown, mdName, { saved: false });
        addToRecentFiles(file.name, handle);

        const chars = markdown.length.toLocaleString(I18n.locale);
        let message = t(tagged ? 'pdf.convertedTagged' : 'pdf.converted', { chars, pages: pageCount });
        if (emptyPages) message += ' ' + t('pdf.emptyPages', { n: emptyPages });
        showToast(message, { duration: 7000 });
        return true;
    } catch (err) {
        console.error(err);
        const key = `pdf.error.${err.code || 'generic'}`;
        showToast(t(key) === key ? t('pdf.error.generic') : t(key), { error: true, duration: 8000 });
        return false;
    } finally {
        isImporting = false;
    }
}

function isWordFile(file) {
    return /\.docx?$/i.test(file.name);
}

function isPdfFile(file) {
    return /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
}

// Word of PDF: de juiste omzetting kiezen
function importDocument(file, handle = null) {
    return isPdfFile(file) ? importPdfFile(file, handle) : importWordFile(file, handle);
}

function isMarkdownFile(file) {
    return /\.(md|markdown)$/i.test(file.name);
}

// Een bestand openen of omzetten. Met een handle schrijft Opslaan een .md terug naar hetzelfde bestand.
async function handleFile(file, handle = null) {
    if (!isWordFile(file) && !isPdfFile(file) && !isMarkdownFile(file)) {
        showToast(t('alert.wrongType'), { error: true, duration: 6000 });
        return;
    }
    if (!(await mayDiscard())) return;
    if (!isMarkdownFile(file)) {
        await importDocument(file, handle);
        return;
    }
    let markdown;
    try {
        markdown = await file.text();
    } catch (err) {
        console.error(err);
        showToast(t('alert.readError'), { error: true, duration: 6000 });
        return;
    }
    currentFileHandle = handle; // zonder handle nooit over het bestand schrijven dat hiervoor open was
    currentFileModified = file.lastModified;
    showEditor(markdown, file.name);
    addToRecentFiles(file.name, handle);
}

const MD_TYPES = () => [{ description: t('picker.markdown'), accept: { 'text/markdown': ['.md', '.markdown'] } }];

async function writeTo(handle, text) {
    const writable = await handle.createWritable();
    await writable.write(text);
    await writable.close();
    currentFileModified = (await handle.getFile()).lastModified;
}

// Opslaan in het geopende bestand. Is er nog geen bestand, dan kies je map en naam.
async function saveFile() {
    if (!currentFileHandle) return saveFileAs();
    const handle = currentFileHandle;
    const text = markdownEditor.value;
    try {
        let onDisk = null;
        try { onDisk = (await handle.getFile()).lastModified; } catch (e) { if (e.name !== 'NotFoundError') throw e; }
        if (onDisk !== null && currentFileModified !== null && onDisk !== currentFileModified) {
            const overwrite = await ask({ title: t('changed.title'), text: t('changed.text', { name: currentFileName }), stay: t('dialog.cancel'), go: t('changed.go') });
            if (!overwrite) return false;
        }
        await writeTo(handle, text);
    } catch (err) {
        // Niet gelukt: het document blijft op "niet opgeslagen" staan en je kiest zelf een andere plek
        console.error('Error saving file:', err);
        if (await ask({ title: t('saveFailed.title'), text: t('saveFailed.text', { name: currentFileName }), stay: t('dialog.cancel'), go: t('toolbar.saveAs') })) return saveFileAs();
        return false;
    }
    if (handle === currentFileHandle) markSaved(text);
    showSaveSuccess();
    addToRecentFiles(currentFileName, handle);
    return true;
}

function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// Opslaan als nieuw bestand. Browsers zonder bestandstoegang (Safari, Firefox) downloaden het.
async function saveFileAs() {
    const text = markdownEditor.value;
    if (typeof window.showSaveFilePicker === 'function') {
        try {
            const handle = await window.showSaveFilePicker({ suggestedName: currentFileName, types: MD_TYPES() });
            await writeTo(handle, text);
            currentFileHandle = handle;
            currentFileName = handle.name;
            fileNameDisplay.textContent = handle.name;
            document.title = `${handle.name} – ${t('app.name')}`;
            markSaved(text);
            showSaveSuccess();
            addToRecentFiles(handle.name, handle);
            return true;
        } catch (err) {
            if (err.name === 'AbortError') return false;
            console.error('Error saving file:', err);
            showToast(t('saveFailed.title'), { error: true, duration: 6000 });
            return false;
        }
    }
    download(new Blob([text], { type: 'text/markdown' }), currentFileName);
    markSaved(text);
    showToast(t('save.downloaded', { name: currentFileName }), { duration: 5000 });
    return true;
}

// Show save success feedback
function showSaveSuccess() {
    saveLabel.textContent = t('toolbar.saved');
    setTimeout(() => {
        saveLabel.textContent = t('toolbar.save');
    }, 2000);
}

// Bestand kiezen. Zonder File System Access API via het gewone keuzevenster van de browser.
async function pickFile(types, fallbackInput) {
    if (!supportsFileSystemAccess) {
        fallbackInput.click();
        return;
    }
    try {
        const [handle] = await window.showOpenFilePicker({ types, multiple: false });
        await handleFile(await handle.getFile(), handle);
    } catch (err) {
        if (err.name === 'AbortError') return;
        console.error('Error opening file:', err);
        showToast(t('alert.readError'), { error: true, duration: 6000 });
    }
}

// Event listeners
newFileBtn.addEventListener('click', async () => {
    if (!(await mayDiscard())) return;
    currentFileHandle = null;
    currentFileModified = null;

    showEditor('', t('file.untitled'));
});

openFileBtn.addEventListener('click', () => {
    pickFile(MD_TYPES(), fileInput);
});

fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        handleFile(file);
    }
    fileInput.value = ''; // zelfde bestand later opnieuw kunnen kiezen
});

saveFileBtn.addEventListener('click', () => {
    saveFile();
});

// Opslaan als…: Markdown, Word of afdrukken
const backToDocument = () => { Ribbon.openTab('start'); focusEditor(); };
document.getElementById('save-as-md').addEventListener('click', async () => { if (await saveFileAs()) backToDocument(); });
document.getElementById('save-as-word').addEventListener('click', async () => { if (await exportWord()) backToDocument(); });
document.getElementById('save-as-print').addEventListener('click', () => { backToDocument(); window.print(); });

// Bij het afdrukken krijgt een PDF de naam van het document, zonder de naam van de app
const baseName = () => currentFileName.replace(/\.(md|markdown)$/i, '');
let titleBeforePrint = '';
window.addEventListener('beforeprint', () => {
    updatePreview();
    titleBeforePrint = document.title;
    if (documentOpen) document.title = baseName();
});
window.addEventListener('afterprint', () => { document.title = titleBeforePrint; });

// Een kopie als Word-document. Het Markdown-bestand blijft het document waar je in werkt.
async function exportWord() {
    const name = `${baseName()}.docx`;
    try {
        const blob = await WordExport.build(markdownEditor.value, { title: baseName(), language: I18n.locale, labels: { image: t('word.imageLabel') } });
        if (typeof window.showSaveFilePicker === 'function') {
            const handle = await window.showSaveFilePicker({
                suggestedName: name,
                types: [{ description: t('saveAs.word'), accept: { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] } }],
            });
            const writable = await handle.createWritable();
            await writable.write(blob);
            await writable.close();
            showToast(t('saveAs.done', { name: handle.name }), { duration: 5000 });
        } else {
            download(blob, name);
            showToast(t('save.downloaded', { name }), { duration: 5000 });
        }
        return true;
    } catch (err) {
        if (err.name === 'AbortError') return false;
        console.error(err);
        showToast(t('saveAs.wordFailed'), { error: true, duration: 7000 });
        return false;
    }
}

importWordBtn.addEventListener('click', () => {
    pickFile([{
        description: t('picker.documents'),
        accept: {
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
            'application/pdf': ['.pdf'],
        },
    }], wordInput);
});

wordInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        handleFile(file);
    }
    wordInput.value = ''; // zelfde bestand later opnieuw kunnen kiezen
});

// Markdown kopiëren (bijv. om in een AI-chat te plakken).
// Ingebedde afbeeldingen gaan er altijd uit: base64-data is voor een AI-chat alleen ruis.
function copyWithFallback(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    document.body.removeChild(area);
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
    } catch (err) {
        copyWithFallback(text); // browsers zonder Clipboard API
    }
}

copyMarkdownBtn.addEventListener('click', async () => {
    let text = markdownEditor.value;
    const withoutImages = WordImport.hasEmbeddedImages(text);
    if (withoutImages) {
        text = WordImport.stripEmbeddedImages(text, t('word.imageLabel'));
    }
    await copyText(text);
    const label = copyMarkdownBtn.querySelector('span');
    label.textContent = t('toolbar.copied');
    setTimeout(() => { label.textContent = t('toolbar.copy'); }, 1500);
    const found = Anonymize.analyze(Anonymize.prepare(text)).length;
    if (found) {
        showToast(t('anon.copyHint', { n: found }), { duration: 7000 });
    } else if (withoutImages) {
        showToast(t('copy.withoutImages'), { duration: 5000 });
    }
});

// Optie: afbeeldingen meenemen bij Word-import (onthouden in de browser)
try {
    includeImagesCheckbox.checked = localStorage.getItem('includeImages') === 'true';
} catch (e) { /* geen opslag beschikbaar */ }
includeImagesCheckbox.addEventListener('change', () => {
    try { localStorage.setItem('includeImages', includeImagesCheckbox.checked); } catch (e) { /* negeren */ }
});

// Taal wisselen (Nederlands / English)
langToggle.addEventListener('click', () => {
    I18n.setLanguage(I18n.lang === 'nl' ? 'en' : 'nl');
});

document.addEventListener('languagechange', () => {
    renderRecentFiles();
    fileNameDisplay.textContent = documentOpen ? currentFileName : t('app.name');
    document.title = documentOpen ? `${currentFileName} – ${t('app.name')}` : t('app.name');
    if (documentOpen) VisualEditor.refresh();
    Ribbon.shortcuts();
    Ribbon.update();
});

// Live preview (bij grote documenten, bijv. met ingebedde afbeeldingen, iets vertraagd)
let previewTimer = null;
markdownEditor.addEventListener('input', () => {
    updateUnsaved();
    Ribbon.update();
    documentChanged();
    clearTimeout(previewTimer);
    if (viewMode !== 'split') return;
    if (markdownEditor.value.length > 200000) {
        previewTimer = setTimeout(updatePreview, 300);
    } else {
        updatePreview();
    }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Cmd/Ctrl + S to save
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (document.querySelector('dialog[open]')) return;
        if (documentOpen) {
            if (e.shiftKey) { saveFileAs(); return; }
            // Vanuit de Informatiemanagement-tool geopend: Cmd/Ctrl+S schrijft terug naar de tool
            if (linkSession && returnBackBtn.style.display !== 'none' && !returnBackBtn.disabled) returnBackBtn.click();
            else saveFile();
        }
    }

    // Cmd/Ctrl + E wisselt tussen opgemaakt en Markdown
    if ((e.metaKey || e.ctrlKey) && e.key === 'e') {
        e.preventDefault();
        if (documentOpen && !document.querySelector('dialog[open]')) {
            if (Ribbon.tab === 'file') Ribbon.openTab('start');
            setViewMode(viewMode === 'visual' ? 'markdown' : 'visual');
        }
    }

    // Vet, cursief en koppeling in de Markdown-weergave (de opgemaakte weergave regelt dit zelf)
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.target === markdownEditor) {
        const cmd = { b: 'bold', i: 'italic', k: 'link' }[e.key.toLowerCase()];
        if (cmd) { e.preventDefault(); document.querySelector(`[data-cmd="${cmd}"]`).click(); }
    }

    // Esc sluit het menu Bestand
    if (e.key === 'Escape' && documentOpen && Ribbon.tab === 'file' && !document.querySelector('dialog[open]')) backToDocument();
});

// Drag and drop functionality
dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
});

// Slepen: de verwijzing naar het bestand moet meteen worden opgevraagd, daarna kan het niet meer
async function handleDrop(e) {
    dropZone.classList.remove('drag-over');
    if (e.defaultPrevented) return; // tekst of een afbeelding binnen de editor verplaatst
    e.preventDefault();
    const item = Array.from(e.dataTransfer.items || []).find((i) => i.kind === 'file');
    const file = item ? item.getAsFile() : e.dataTransfer.files[0];
    if (!file) return;
    if (documentOpen && Ribbon.tab !== 'file' && /^image\/(png|jpeg|gif|webp)$/.test(file.type)) { Ribbon.imageFile(file); return; }
    let handle = null;
    if (item && supportsFileSystemAccess && typeof item.getAsFileSystemHandle === 'function') {
        try { handle = await item.getAsFileSystemHandle(); } catch (err) { /* dan opslaan als nieuw bestand */ }
        if (handle && handle.kind !== 'file') return;
    }
    handleFile(file, handle);
}

// Overal in het venster neerzetten
document.addEventListener('dragover', (e) => {
    e.preventDefault();
});
document.addEventListener('drop', handleDrop);

/* ---- Koppeling met de Informatiemanagement-tool ----
   De tracker opent deze pagina als <adres>/markdown-studio/#koppeling=<kenmerk> in een nieuw tabblad of in de
   geïnstalleerde app, en stuurt het Word-document of de PDF mee. Met Terugzetten gaat de Markdown als nieuwe
   bijlage terug. Berichten gaan over een BroadcastChannel met dat eenmalige, geheime kenmerk in de naam, dus
   alleen tussen vensters op precies hetzelfde websiteadres (zelfde origin) die het kennen. Zolang de tracker open
   is, houdt hij een Web Lock met dezelfde naam vast. Een tracker van vóór 4.72.3 opent #koppeling zonder kenmerk
   en praat via window.opener. Het bestand verlaat de browser niet. */
const returnBackBtn = document.getElementById('return-back');
const returnBackLabel = document.getElementById('return-back-label');
let linkSession = null; // { id } zodra de tracker een bestand heeft gestuurd
let linkWaitTimer = null;
let linkReplyTimer = null;
let trackerWindow = null; // { send(bericht), isOpen() }

function connectTracker(onMessage) {
    const id = (/^#koppeling=([\w-]{16,64})$/.exec(location.hash) || [])[1];
    if (id) {
        const name = 'im-koppeling-' + id;
        const channel = new BroadcastChannel(name);
        channel.onmessage = (ev) => onMessage(ev.data);
        return {
            send: (message) => channel.postMessage(message),
            isOpen: async () => !navigator.locks || (await navigator.locks.query()).held.some((lock) => lock.name === name),
        };
    }
    const opener = location.hash === '#koppeling' ? window.opener : null;
    if (!opener) return null;
    window.addEventListener('message', (ev) => {
        if (ev.origin === location.origin && ev.source === opener) onMessage(ev.data);
    });
    return { send: (message) => opener.postMessage(message, location.origin), isOpen: async () => !opener.closed };
}

function initTrackerLink() {
    trackerWindow = connectTracker(async (d) => {
        if (!d || typeof d !== 'object' || d.versie !== 1) return;

        if (d.type === 'im:open') {
            clearTimeout(linkWaitTimer);
            const b = Array.isArray(d.bestanden) ? d.bestanden[0] : null;
            if (!b || !(b.bytes instanceof ArrayBuffer) || typeof b.naam !== 'string') return;
            linkSession = { id: d.sessie, modus: d.modus === 'bewerk' ? 'bewerk' : 'nieuw' };
            await handleLinkedFile(new File([b.bytes], b.naam));
        } else if (d.type === 'im:ontvangen' && linkSession && d.sessie === linkSession.id) {
            clearTimeout(linkReplyTimer);
            returnBackBtn.disabled = false;
            setReturnLabel();
            if (d.ok) {
                markSaved(linkSession.sent);
                const key = d.vervangen ? 'link.saved' : 'link.done';
                showToast(t(key, { name: d.bestandsnaam || currentFileName }), { duration: 3000 });
                // Terug naar de Informatiemanagement-tool: dit venster sluiten. Zonder window.opener kiest de
                // browser of de computer zelf welk venster naar voren komt.
                setTimeout(() => {
                    try { window.opener && window.opener.focus(); } catch (_) { /* geblokkeerd */ }
                    window.close();
                }, 800);
            } else showToast(t('link.error', { error: d.fout || '?' }), { error: true, duration: 7000 });
        }
    });
    if (!trackerWindow) return;
    showToast(t('link.waiting'), { duration: 0 });
    linkWaitTimer = setTimeout(() => showToast(t('link.noReply'), { error: true, duration: 8000 }), 15000);
    trackerWindow.send({ type: 'mdstudio:klaar', versie: 1 });
}

function setReturnLabel() {
    const bewerk = linkSession && linkSession.modus === 'bewerk';
    returnBackLabel.textContent = t(bewerk ? 'toolbar.saveBack' : 'toolbar.returnBack');
    returnBackBtn.title = t(bewerk ? 'toolbar.saveBackTitle' : 'toolbar.returnBackTitle');
}

async function handleLinkedFile(file) {
    if (isWordFile(file) || isPdfFile(file)) {
        if (!(await importDocument(file))) return; // omzetten mislukt: niets om terug te zetten
    } else if (isMarkdownFile(file)) {
        // Bestaand .md uit de tracker: direct in de editor, zodat Opslaan en terug het zelfde bestand bijwerkt
        showEditor(await file.text(), file.name);
    } else {
        showToast(t('alert.wrongType'), { error: true, duration: 6000 });
        return;
    }
    currentFileHandle = null;
    setReturnLabel();
    returnBackBtn.style.display = '';
}

returnBackBtn.addEventListener('click', async () => {
    returnBackBtn.disabled = true; // meteen, zodat dubbelklikken niet twee keer verstuurt
    if (!linkSession || !(await trackerWindow.isOpen())) {
        returnBackBtn.disabled = false;
        showToast(t('link.noReply'), { error: true, duration: 7000 });
        return;
    }
    linkSession.sent = markdownEditor.value;
    const bytes = new TextEncoder().encode(linkSession.sent).buffer;
    returnBackLabel.textContent = t('link.sending');
    trackerWindow.send({ type: 'mdstudio:resultaat', versie: 1, sessie: linkSession.id, naam: currentFileName, bytes });
    linkReplyTimer = setTimeout(() => {
        returnBackBtn.disabled = false;
        setReturnLabel();
        showToast(t('link.noReply'), { error: true, duration: 8000 });
    }, 15000);
});

// Initialize
I18n.applyTranslations();
document.title = t('app.name');
applyTheme();
Ribbon.shortcuts();
Ribbon.documentChanged();
Ribbon.openTab('file');
loadRecentFiles();
initTrackerLink();

/* ---- Als losse app ----
   Geïnstalleerd in Edge of Chrome kan de computer bestanden rechtstreeks met deze app openen
   ("Open met"). Elk bestand krijgt een eigen venster. Opslaan schrijft een .md terug naar hetzelfde bestand. */
if ('launchQueue' in window) {
    window.launchQueue.setConsumer(async ({ files }) => {
        const handle = files && files[0];
        if (!handle) return;
        try {
            await handleFile(await handle.getFile(), handle);
        } catch (err) {
            console.error(err);
            showToast(t('alert.readError'), { error: true, duration: 6000 });
        }
    });
}

// Ook zonder internet te openen (zie sw.js)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((err) => console.error(err));
