// Zorgt dat de app ook zonder internet opent. Met internet komt altijd de nieuwste versie van de website;
// alleen als dat niet lukt, wordt de bewaarde kopie gebruikt. Hier staan alleen bestanden van de app zelf,
// nooit documenten van de gebruiker.
const CACHE = 'markdown-studio-app';
const BESTANDEN = [
  './',
  'accessibility-ui.js',
  'accessibility.js',
  'anonymize-ui.js',
  'anonymize.js',
  'app.js',
  'apple-touch-icon.png',
  'editor-model.js',
  'editor.js',
  'favicon.ico',
  'favicon.svg',
  'help-teksten.js',
  'help.js',
  'i18n.js',
  'icons/app-192.png',
  'icons/app-512.png',
  'icons/app-maskable-512.png',
  'lib/docx/docx.iife.js',
  'lib/highlightjs/highlight.min.js',
  'lib/highlightjs/styles/github-dark.min.css',
  'lib/highlightjs/styles/github.min.css',
  'lib/mammoth/mammoth.browser.min.js',
  'lib/marked/marked.min.js',
  'lib/pdfjs-dist/build/pdf.min.mjs',
  'lib/pdfjs-dist/build/pdf.worker.min.mjs',
  'lib/prosemirror/prosemirror.iife.js',
  'lib/turndown/turndown.js',
  'manifest.webmanifest',
  'pdf-import.js',
  'ribbon.js',
  'styles.css',
  'versie.js',
  'word-export.js',
  'word-import.js',
];

const zonderVersie = (url) => { const u = new URL(url); u.search = ''; u.hash = ''; return u.href; };

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(BESTANDEN.map((pad) => new Request(pad, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const sleutel = zonderVersie(request.url);
    try {
      const antwoord = await fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' });
      if (antwoord.ok) event.waitUntil(cache.put(sleutel, antwoord.clone()));
      return antwoord;
    } catch (fout) {
      const bewaard = await cache.match(sleutel);
      if (bewaard) return bewaard;
      throw fout;
    }
  })());
});
