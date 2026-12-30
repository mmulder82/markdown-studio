# Meegeleverde bibliotheken

Deze bestanden komen ongewijzigd uit de officiële npm-pakketten (ProseMirror is samengevoegd, zie onderaan). De pakketten zijn gecontroleerd tegen de integriteitshash die npm publiceert. Ze staan hier zodat Markdown Studio geen verbinding maakt met een externe server (zoals een CDN) en ook zonder internet werkt.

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

## ProseMirror

ProseMirror bestaat uit losse npm-pakketten zonder kant-en-klaar browserbestand. `prosemirror/prosemirror.iife.js` is daarom samengevoegd uit de ongewijzigde pakketten hieronder (alle MIT), met [esbuild](https://www.npmjs.com/package/esbuild) 0.28.2:

| Pakket | Versie | npm-integriteit van het pakket |
| --- | --- | --- |
| orderedmap | 2.1.1 | `sha512-TvAWxi0nDe1j/rtMcWcIj94+Ffe6n7zhow33h40SKxmsmozs6dz/e+EajymfoFcHd7sxNn8yHM8839uixMOV6g==` |
| prosemirror-commands | 1.7.3 | `sha512-0qasJJL5b8qa12ofih8FNsEHHGND83CxKHTYqnkyBB0jZXyeoZCnknJW/TjSs9Tv3l5aHWTnCaPeYI8BdpCIJQ==` |
| prosemirror-dropcursor | 1.8.4 | `sha512-VmKxhcA6a+h5oPSYmfF1ZNeQqPbyYaIxqZsKqeYCyTlPtrjUgNaHL3P8vVaO19oqAV0zuaM/axkowZHrB1P3Tg==` |
| prosemirror-gapcursor | 1.4.1 | `sha512-pMdYaEnjNMSwl11yjEGtgTmLkR08m/Vl+Jj443167p9eB3HVQKhYCc4gmHVDsLPODfZfjr/MmirsdyZziXbQKw==` |
| prosemirror-history | 1.5.3 | `sha512-eVxyydMxDLDud1kfuLjv6TgNeu0gsjoSSZC88gRlZezUblmfhOjPPBI2Xe26619EwlO/0vdeeyio7DQTXj8GrA==` |
| prosemirror-inputrules | 1.7.0 | `sha512-8osbijqTD9BtFWbtWbrJ47zvwwiC4/+Y993VzCKRYjPw3jK+CixvRlFu7UgT6mExqPnu12WOh+IF9l6921vqhA==` |
| prosemirror-keymap | 1.2.3 | `sha512-4HucRlpiLd1IPQQXNqeo81BGtkY8Ai5smHhKW9jjPKRc2wQIxksg7Hl1tTI2IfT2B/LgX6bfYvXxEpJl7aKYKw==` |
| prosemirror-model | 1.26.0 | `sha512-nCbqZZj862Szny6XpxDHRObBxENtGAX598t0bOecSJA0HznoeQ3fDRJAWZ2HYzdydexnnYgJBVBk9h9qLPCz1Q==` |
| prosemirror-schema-list | 1.6.1 | `sha512-QiL/QjgCWr+3Mhukm48E5d3XCC8lVEIanixGkXbWKUyxCUGy4ntVffFapmMwQ4vxhZw+8i7117W2N6FSyqyWfA==` |
| prosemirror-state | 1.4.4 | `sha512-6jiYHH2CIGbCfnxdHbXZ12gySFY/fz/ulZE333G6bPqIZ4F+TXo9ifiR86nAHpWnfoNjOb3o5ESi7J8Uz1jXHw==` |
| prosemirror-tables | 1.8.5 | `sha512-V/0cDCsHKHe/tfWkeCmthNUcEp1IVO3p6vwN8XtwE9PZQLAZJigbw3QoraAdfJPir4NKJtNvOB8oYGKRl+t0Dw==` |
| prosemirror-transform | 1.14.0 | `sha512-jlK8a3GCPkk7KsFPR6I5FhSXL7PuwcIskvXXEFYf6GirCaXh7DIfkEO+fVgHSBRLVIIjuEOP7aZjeu/REJNYOA==` |
| prosemirror-view | 1.46.0 | `sha512-roml193dTwXi1JHxLjCWSxqrA1WEquhCE3czpXbOYwDOl0GKFXRBOZUq88tB/FxaVodDPukMF5BV62yjjnVisA==` |
| rope-sequence | 1.3.4 | `sha512-UT5EDe2cu2E/6O4igUr5PSFs23nvvukicWHx6GnOPlHAiiYbzNuCRQCuiUdHJQcqKalLKlrYJnjY0ySGsXNQXQ==` |
| w3c-keyname | 2.2.8 | `sha512-dpojBhNsCNN7T82Tm7k26A6G9ML3NkhDsnw9n/eoxSRlVBB4CEtIQ/KTCLI2Fwf3ataSXRhYFkQi3SlnFwPvPQ==` |

Zelf maken: installeer deze versies en zet in `bron.js` een regel `export * from '…';` voor elk van de pakketten prosemirror-model, -state, -view, -transform, -commands, -keymap, -history, -inputrules, -schema-list, -tables, -gapcursor en -dropcursor, in die volgorde. Daarna:

```
npx esbuild bron.js --bundle --minify --format=iife --global-name=PM --target=es2020 --legal-comments=none --outfile=prosemirror.iife.js
```
