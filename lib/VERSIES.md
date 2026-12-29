# Meegeleverde bibliotheken

Deze bestanden komen ongewijzigd uit de officiële npm-pakketten. De pakketten zijn gecontroleerd tegen de integriteitshash die npm publiceert. Ze staan hier zodat Markdown Studio geen verbinding maakt met een externe server (zoals een CDN) en ook zonder internet werkt.

| Map | Pakket | Versie | Licentie | npm-integriteit van het pakket |
| --- | --- | --- | --- | --- |
| `marked/` | [marked](https://www.npmjs.com/package/marked) | 11.1.1 | MIT | `sha512-EgxRjgK9axsQuUa/oKMx5DEY8oXpKJfk61rT5iY3aRlgU6QJtUcxU5OAymdhCvWvhYcd9FKmO5eQoX8m9VGJXg==` |
| `highlightjs/` | [@highlightjs/cdn-assets](https://www.npmjs.com/package/@highlightjs/cdn-assets) (Highlight.js) | 11.9.0 | BSD-3-Clause | `sha512-F1vJKVAkLwj2Uz2ik1PDc+mDbkrecLI6gcBlAxSRUjyDpMPJjeDBanT9Y2B+xpNe1MT6zSG204Ohm/+nUMCApQ==` |
| `mammoth/` | [mammoth](https://www.npmjs.com/package/mammoth) | 1.13.0 | BSD-2-Clause | `sha512-2cawcYFcP7ISfXbBcL9lmVgTNWo88v/52ND1gnywHtVT/pX0//puPnf0iMPV9ZgmuvNOE+zkIhDgZ9M2c2dDDg==` |
| `turndown/` | [turndown](https://www.npmjs.com/package/turndown) | 7.2.4 | MIT | `sha512-I8yFsfRzmzK0WV1pNNOA4A7y4RDfFxPRxb3t+e3ui14qSGOxGtiSP6GjeX+Y6CHb7HYaFj7ECUD7VE5kQMZWGQ==` |
| `docx/` | [docx](https://www.npmjs.com/package/docx) | 9.22.0 | MIT | `sha512-6fgTICUp0GnWOb4zHiV7npfmaNPpDgUwePHuWI7PbqFMfwYxCGchzqSU5QwuZnIsw32pXMf+bTsMEkLfqy/1qQ==` |
| `pdfjs-dist/` | [pdfjs-dist](https://www.npmjs.com/package/pdfjs-dist) (Mozilla pdf.js) | 6.5.438 | Apache-2.0 | `sha512-vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA==` |

## Welke bestanden

- `marked/marked.min.js`: Markdown tonen.
- `highlightjs/highlight.min.js` en `highlightjs/styles/github*.min.css`: kleuren in codeblokken, licht en donker.
- `mammoth/mammoth.browser.min.js` en `turndown/turndown.js`: Word (.docx) naar Markdown.
- `docx/docx.iife.js` (in het pakket `dist/index.iife.js`): Markdown naar Word.
- `pdfjs-dist/build/pdf.min.mjs` en `pdf.worker.min.mjs`: tekst uit PDF's lezen. Dezelfde versie (en dezelfde bestanden) als in de PDF-tool; houd die gelijk.

## Bijwerken

1. Haal het pakket op met `npm pack <pakket>@<versie>` en controleer de hash met `npm view <pakket>@<versie> dist.integrity`.
2. Kopieer alleen de bestanden hierboven en het licentiebestand naar de juiste map.
3. Pas de versie aan in deze tabel, en voor pdf.js ook `PDFJS_VERSION` in `pdf-import.js`.
