# 好饗初美味 Wanna Eat｜線上翻頁型錄

A static page-flip catalog for 好饗初美味 Wanna Eat Co., Ltd. Desktop shows a two-page spread after the cover. Phones show one page. The cover and the back cover stay single pages.

The viewer does not redraw the artwork. Each PDF page is the original full-page image.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (it binds to `127.0.0.1`). Production build:

```bash
npm run build
npm run preview
```

`dist/` is the static site. The production build uses Vite `base` `/wannaeat-catalog/`, so open the preview at `http://127.0.0.1:4173/wannaeat-catalog/`.

## Published site

The public catalog is on GitHub Pages, with no sign-in:

https://verywannaeat.github.io/wannaeat-catalog/

Pushes to `main` run `.github/workflows/pages.yml`, which builds this site and deploys the `dist/` folder. `siteUrl` in `catalog.json` is that address, so `og:url` and `og:image` are absolute. Deep links keep the hash, for example `https://verywannaeat.github.io/wannaeat-catalog/#page/5`.

## Swap in a new catalog

Everything for one edition lives in `public/catalog/`:

```
public/catalog/catalog.json
public/catalog/wannaeat-catalog-v15.pdf
public/catalog/og.jpg
public/catalog/pages/01.webp
public/catalog/pages/01.jpg
public/catalog/pages/01-sm.webp
public/catalog/thumbs/01.webp
```

Page files are numbered from `01` up to the page count (use more digits only when there are 100 or more pages). For each page number `NN`:

| File | Role |
| --- | --- |
| `pages/NN.jpg` | Full-resolution JPEG, about 1600px tall. Used for zoom and as a fallback. |
| `pages/NN.webp` | Same pixels, WebP, used for normal viewing on desktop. |
| `pages/NN-sm.webp` | Shorter WebP (about 1100px tall) for phones. |
| `thumbs/NN.webp` | Thumbnail strip. |

`catalog.json` is the only config the site reads:

- `pageCount` must match the files.
- `pdf` is the file served by the download button, relative to the site root (`catalog/your-file.pdf`).
- `pdfFileName` is the filename visitors save.
- `pageDir` and `thumbDir` are the folders above, without a leading slash.
- `imageWidth` and `imageHeight` are the full-page pixel size. The book uses that aspect ratio.
- `sections` are optional jump labels. `page` is the 1-based page number.
- `documentTitle` and `description` become the browser title and the Open Graph text at build time.
- `siteUrl` is the public address with no trailing slash, including the GitHub Pages project path, so `og:url` and `og:image` are absolute (needed for LINE and WhatsApp). The live value is `https://verywannaeat.github.io/wannaeat-catalog`. Set `ogImage` to the cover JPEG (`catalog/og.jpg`).
- `version` is shown in the header.

After editing `catalog.json` or the images, restart `npm run dev` or run `npm run build`. Title and Open Graph tags are filled from `catalog.json` when the page is served or built. Deep links such as `#page/5` keep working as long as `pageCount` includes that page.

### Rebuild images from a PDF

If the new PDF is one full-page JPEG per sheet, like this edition:

```bash
python3 scripts/import-catalog.py path/to/new-catalog.pdf
```

Requires Poppler (`pdfimages`) and Pillow. The script extracts the original JPEGs, writes the WebP files, refreshes `og.jpg`, copies the PDF to the name in `catalog.json`, and updates `pageCount` plus the pixel size. Then edit the title, description, version, and `sections` in `catalog.json` for the new edition.

To assemble a catalog by hand, export each page at its native size (this edition is 1165×1654), name the files as in the table, drop the PDF in `public/catalog/`, and update `catalog.json`.

## Controls

- Previous and next buttons, keyboard arrows, `Page Up` / `Page Down`, and `Space`
- Swipe on a touch screen
- Drag a page corner to peel it
- Thumbnail strip, or the grid button for every page plus section chips
- Zoom: `+` / `−`, double-click, double-tap, trackpad pinch, and a two-finger pinch. Drag to pan while zoomed.
- Full screen (`F`)
- Download PDF
- Share a page with the hash, for example `#page/5`

The first page and the last page are the covers. On a wide screen they show alone; the pages between them show as spreads. A narrow screen always shows one page.
