# Markdown Studio

[Nederlands](README.md) · **English**

Write as in Word and save as Markdown, and convert Word documents and PDFs to Markdown so AI can read and interpret them quickly. Everything runs in your own browser: nothing is uploaded.

## Features

- 📝 **To Word or PDF**: save a copy as `.docx` or print the document as a PDF
- 📄 **Import Word or PDF**: convert `.docx` documents and PDFs into clean Markdown
- 🖼️ **Include images** (optional): keep the images from Word in the `.md` file
- 📋 **Copy for AI**: copy the Markdown in one click to paste into an AI chat
- 🕶️ **Anonymise**: find names, email addresses, phone numbers, citizen service numbers (BSN), bank accounts and addresses, and replace them before you share the text
- ♿ **Check accessibility**: find what does not meet WCAG 2.2, levels A and AA, and fix it straight away
- ✍️ **Write as in Word**: a ribbon with tabs, and text that is formatted as you type. What you save is always Markdown
- 👁️ **Views**: formatted, Markdown, or Markdown with the preview next to it
- 🌓 **Dark mode** and 🇳🇱/🇬🇧 **Dutch and English**
- ❓ **Help** in the app, with the question mark at the top right or F1
- 💻 **Syntax highlighting** for code blocks
- 📚 **Recently opened** and 🎯 **drag and drop**
- 💾 **Save** in one click or with Cmd+S, with a warning when you are about to lose work

## Usage

### Convert a Word document to Markdown

1. Click **Import Word or PDF** or drop a `.docx` file into the window.
2. The document is converted and opens in the editor (`report.docx` → `report.md`).
3. Click **Copy** to paste the Markdown into an AI chat, or **Save** to download a `.md` file.

What happens during conversion:

- Headings, lists, bold/italic, tables, links and footnotes (`[^1]`) become Markdown.
- By default, images become `*[image: description]*`: the description (alt text) from Word is kept.
- The table of contents with page numbers is skipped: it is noise for an AI.
- Empty table rows and columns, layout tables, duplicate headings and extra blank lines are cleaned up.

### Convert a PDF to Markdown

1. Click **Import Word or PDF** or drop a `.pdf` file into the window.
2. The PDF is converted and opens in the editor (`report.pdf` → `report.md`). For a long PDF the page being read is shown at the bottom.
3. Copy or save, just like with Word.

A PDF does not always keep the structure of a document. That is why there are two ways of converting:

- **Accessible (tagged) PDF**, for example saved from Word with *Document structure tags for accessibility*: headings, lists, tables and image descriptions come from the document itself. Headers, footers and page numbers are left out.
- **Regular PDF**: the structure is derived from the layout. Larger text and numbering such as *2.1* become headings, bullets become lists and columns that line up become a table. Headers and footers repeated on every page, page numbers and the table of contents are skipped. Please check the result.

For every PDF:

- Links stay links; words hyphenated at the end of a line are joined again.
- Text in two columns is read in the right order.
- Images become `*[image: description]*` when the PDF has a description. The images themselves are not kept, not even with *Include images*.
- A scanned PDF without real text cannot be converted: that needs text recognition (OCR). Open the PDF in [PDF & Beeld Studio](https://github.com/mmulder82/pdf-beeld-studio) first, click **Herken tekst** (recognise text) and save it. Markdown Studio can then convert it.
- Save a password-protected PDF without the password first.

### Include images

Tick **Include images** to keep the images from a Word document. They are referenced in the text (`![description][img-1]`) and the image data is placed at the bottom of the file, so the text stays readable.

- The `.md` file becomes much larger (a 32 KB policy document can grow to 900 KB, for example).
- **Copy** always leaves the images out and puts `*[image: description]*` back in their place: an AI chat cannot read embedded images.
- **Save** keeps them.
- Image formats a browser cannot display (such as EMF from older Word documents) always become a description.

### Remove personal data (anonymise)

1. Click **Anonymise**. The app looks for names, email addresses, phone numbers, BSNs, bank accounts, addresses and dates of birth. Detection is aimed at Dutch documents.
2. Check the text. Everything in yellow will be replaced. Untick what may stay. If something was missed, select it in the text and click **Add**.
3. Choose **Copy anonymised** to paste the text into an AI chat, or **Open as copy** to turn it into a new file. Your own document does not change.

- The same person gets the same label everywhere, for example `[PERSON 1]`, also where only the surname is used later on.
- **Automatic detection always misses something**, names in particular. You remain responsible for the final check.
- Images are always left out.
- If you use the regular **Copy** button and the text may contain personal data, you get a notice.

### Check accessibility

1. On the **Home** tab, click **Check accessibility**. A panel opens next to the text and keeps up while you write.
2. **Fix** does not meet WCAG 2.2, level A or AA. **Review** may be fine: change it or choose **This is fine**. **Show** takes you to the place in the text. In the formatted view, a button fixes many items straight away.
3. Then go through **Judge yourself**.

- The app looks for images without a proper description, skipped heading levels, bold text that looks like a heading, fake lists, tables without a header row, vague link texts, references to colour or position, videos, moving images, a different language and a missing document name.
- **No items does not mean the document meets the standard.** A computer can only judge part of it. *All 55 criteria, and how to check them* shows what the app looks for, how to check the rest yourself and what depends on the website or program where you publish.
- The app remembers items marked as fine until you open another document. They are not stored in the file.
- The check covers the text in Markdown Studio, not a Word document or PDF that you edit elsewhere afterwards.

### Privacy

Conversion happens entirely in your own browser. The document is never sent anywhere, not even when the app runs on GitHub Pages. The libraries (mammoth and turndown for Word, Mozilla's pdf.js for PDF, plus Marked and Highlight.js) are part of the app itself, in the `lib` folder. The app makes no connection to any other server and also works offline. pdf.js reads the PDF in a separate background task (web worker) of your browser.

### Limitations

- Word: `.docx` only. Save old `.doc` files as `.docx` in Word first.
- Automatic heading numbering (1.1, 2.3 …) is not included, only the heading text.
- Text boxes and SmartArt are not always included.
- Password-protected documents cannot be opened.

### Link with the Informatiemanagement tool

When this page is served from the same web address as the [Informatiemanagement tool](https://github.com/mmulder82/informatiemanagement-tool), the **Naar Markdown** button next to a Word or PDF attachment converts the document here (`#koppeling`). **Send back** returns the `.md` file as a new attachment. If this app is installed in Edge or Chrome, the document opens in that app. An existing `.md` from the tool opens here too; **Save and return** (or Cmd/Ctrl+S) writes the changes to the same file, unless it was changed elsewhere in the meantime. The page then closes itself and the browser returns to the tool. Messages only travel between windows on exactly the same web address that know the one-time key from the link; the document never leaves your browser.

### Writing and editing

- **Formatted** is the default view. The ribbon has the tabs **File**, **Home**, **Insert** and **View**, plus **Table** when you are inside a table.
- Switch with **Formatted / Markdown** at the top right (or Cmd/Ctrl+E). You stay at the same place in the text. **View** also offers **Side by side**. The ribbon buttons work in the Markdown view too.
- The ribbon only has formatting that Markdown knows. That is why underlining, colours, fonts and text alignment are not included.
- A change only affects the block (paragraph, list or table) you type in. The rest of the file stays the same, character for character.
- You can type Markdown in the formatted view as well: `## ` becomes a heading, `- ` a bulleted list, `[ ] ` in a list a task and `**bold**` becomes bold.
- Pasting from Word or a website keeps headings, lists, tables and links. Pasted Markdown is formatted straight away.
- An image from your computer is stored inside the `.md` file. Large photos are scaled down.
- HTML in a file is shown as code; comments (`<!-- … -->`) are not shown but are kept. Change both in the Markdown view.
- To open a link, hold Cmd/Ctrl and click.
- **New file**: start with an empty document.
- **Open MD file**, or drop a `.md` file into the window.
- **Save** (Cmd/Ctrl+S) writes back to the opened file, also when you dropped it in the window. For a new file you first choose a folder and name. This works in Chrome and Edge; Safari and Firefox download the file.
- **File → Save as…** offers three choices:
  - **Markdown file** (Cmd/Ctrl+Shift+S): a new `.md` file, in which you keep working.
  - **Word document**: a copy as `.docx`, with real heading styles, lists, tables and footnotes. Images embedded in the document are included; for images on the internet only the description is added.
  - **Print or PDF**: just the document, black on white. Choose *Save as PDF* in the print dialog to get a PDF.
- If saving fails, or someone else changed the file in the meantime, the app tells you and you decide what happens.
- **Recently opened**: click a file to open it again (Chrome and Edge). The browser only remembers where the file is, not what is in it.
- Images from the internet are only loaded after a click. Links open in a separate window.
- Unsaved work is shown next to the file name. The app asks before you close the tab or open something else.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| F1 | Help |
| Cmd/Ctrl + S | Save |
| Cmd/Ctrl + Shift + S | Save as a new file |
| Cmd/Ctrl + E | Switch between formatted and Markdown |
| Cmd/Ctrl + B, I | Bold, italic |
| Cmd/Ctrl + K | Link |
| Cmd/Ctrl + Alt + 1 to 4, 0 | Heading 1 to 4, normal text |
| Cmd/Ctrl + Shift + 7, 8 | Numbered list, bulleted list |
| Tab, Shift + Tab | Indent in a list, or go to the next cell in a table |

### Language

The app automatically picks your browser's language (Dutch or English). Use the **EN**/**NL** button at the top right to switch. Your choice is remembered, as is the image option. Dark mode follows your computer until you choose otherwise.

## Publishing on GitHub Pages

The app consists of static files only, so it runs directly on GitHub Pages:

1. Put the files in the root of a (public) repository.
2. In the repository, go to **Settings → Pages**.
3. Under *Source*, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and click **Save**.
4. After a minute the app is available at `https://<username>.github.io/<repository>/`.

> Never put Word documents or other confidential files in the repository: everything in it is public. The `.gitignore` blocks Office and PDF files by default.

## Install as an app

- **Edge or Chrome**: open the app and click the install icon in the address bar. The app gets its own window and icon.
- **Safari**: choose **File → Add to Dock**. Opening files from Finder is not supported there.

After installing in Edge or Chrome you can right-click a `.md`, `.docx` or `.pdf` file and choose **Open with → Markdown Studio**. Each file gets its own window, and **Save** writes a `.md` back to the same file. The app also works offline; when you are online you always get the latest version. Only the app's own files are stored, never your documents.

## Technology

- Plain HTML, CSS and JavaScript, no build step or installation
- All libraries are bundled in the `lib` folder (versions and checks in `lib/VERSIES.md`), just like the PDF tool
- [ProseMirror](https://prosemirror.net/) for the formatted view
- [Marked](https://marked.js.org/) for reading Markdown
- [Highlight.js](https://highlightjs.org/) for syntax highlighting
- [Mammoth.js](https://github.com/mwilliamson/mammoth.js) and [Turndown](https://github.com/mixmark-io/turndown) for Word → Markdown (only loaded when you import a Word file)
- Mozilla's [pdf.js](https://mozilla.github.io/pdf.js/) (Apache License 2.0) for PDF → Markdown (only loaded when you import a PDF)

| File | Contents |
| --- | --- |
| `index.html` | The page |
| `app.js` | Views, files, copy, save |
| `ribbon.js` | The ribbon and the dialogs for links, images and tables |
| `editor.js` | The formatted view |
| `editor-model.js` | Reading and writing Markdown for the formatted view |
| `word-import.js` | Word → Markdown, including clean-up for AI |
| `word-export.js` | Markdown → Word (`.docx`) |
| `pdf-import.js` | PDF → Markdown: tagged PDFs via their tags, others via the layout |
| `anonymize.js` | Detecting and replacing personal data |
| `anonymize-ui.js` | The Anonymise window |
| `i18n.js` | All texts in Dutch and English |
| `versie.js` | Version number and what is new in each version |
| `help-teksten.js` | The help texts, in Dutch and English |
| `help.js` | The help window, identical to the one in PDF & Beeld Studio |
| `lib/` | Bundled libraries (see `lib/VERSIES.md`) |
| `styles.css` | Styling, light and dark |

## Releasing a new version

1. Add the version with its date and notes at the top of `versie.js`, in Dutch and English. A new feature raises the middle number, an improvement or fix the last one.
2. Put the same number after every `?v=` in `index.html`, so browsers fetch the new files right away. A test checks that they match.
3. If a feature was added or changed, update `help-teksten.js` as well.

The app shows the number at the bottom of the **File** menu and at the bottom right of a document. Click it to see what is new.

## License

Markdown Studio is licensed under the [European Union Public Licence 1.2](LICENSE) (EUPL-1.2), like the Informatiemanagement tool. The bundled libraries in `lib/` keep their own licenses (see `lib/VERSIES.md`).
