# Developer notes

Static site: HTML, CSS and JavaScript, no database, no build step. Visible text is in French; everything else (tools, folder names, documentation) is in English, except photo category folders and photo names, which become the titles and captions visitors see.

## Project layout

```
README.md                  everyday guide, for non-technical users
update-photos.bat          runs tools/correct-photos.ps1, then tools/generate-photos.ps1
preview-website.bat        opens website/index.html
export-business-card.bat   runs branding/business-card/export-card.ps1
export-logos.bat           runs branding/export-png.ps1
photo-comparison.html      generated: photos before / after (not versioned)
photo-sources/             the original photos (not versioned) + README.txt
branding/                  brand guide, logo/ (svg, png), textures/, business-card/
website/                   THE PUBLISHED SITE (this whole folder, and only this folder)
  index.html
  assets/                  css/, js/site.js, fonts/, images/
  photos/                  generated: corrected copies + photos.js
tools/
  correct-photos.ps1       photo correction + SETTINGS block
  PhotoCorrection.cs       correction engine (C#, compiled at run time)
  generate-photos.ps1      generates website/photos/photos.js
  build-photos.ps1         rebuilds website/photos from the photos sent from the Mac (GitHub Actions)
  correction-state.seed.json  record of the 42 first photos, used by build-photos.ps1 the first time
  generate-crackle.mjs     generates the crackle texture (Node.js)
  browser.ps1              renders pages to PNG with Edge, Chrome or Brave (image exports)
  .cache/                  generated: record of photos already corrected (not versioned)
tests/                     automated tests
archives/                  zip archives, including the raw photos (not versioned)
```

## Automatic photo correction

The photos were taken at different times and in different light: some are dark, some bluish, some too bright. `update-photos.bat` gives them all the same light:

- **same backdrop**: the paper, measured along the edges of the photo, becomes the same very light grey (235 out of 255), perfectly neutral;
- **true colours**: the correction is computed from the backdrop only, then applied to the whole photo. The ratios between the red, green and blue of the pieces do not change;
- **protected highlights**: glaze highlights are softened below pure white instead of being blown out;
- a gentle black point and soft contrast, identical for every photo.

The photos in `photo-sources/` are **never modified**. The corrected copies go to `website/photos/`, rotated according to the camera orientation and stripped of metadata (EXIF, phone GPS position). Transparent areas of a PNG are filled with white. Only new or changed photos are recomputed. A photo removed from the sources is removed from the website. If `photo-sources/` is missing or empty, or if the source and output folders overlap, the tool stops without deleting anything.

**Turning the correction off for one photo**: add `.no-correction` before the extension, for example `07-gres.no-correction.jpg`. It is published as is, under the name `07-gres.jpg`.

**Tuning the look**: at the top of `tools/correct-photos.ps1`, the `SETTINGS` block is commented. The main settings:

| Setting | Default | Effect |
|---|---|---|
| `BackdropTarget` | 235 | backdrop grey after correction (245 = whiter backdrop) |
| `Strength` | 1.0 | 0 = no correction, 1 = full correction |
| `WhiteBalance` | 1.0 | 0 = keep the backdrop tint, 1 = perfectly grey backdrop |
| `Contrast` | 0.10 | gentle contrast below the backdrop (0 = none, 0.3 = strong) |
| `GainMax` / `GainMin` | 4.0 / 0.7 | maximum brightening / darkening; beyond that, the photo is flagged |
| `HighlightMax` | 250 | soft ceiling for highlights (255 = pure white) |
| `Border` | 0.06 | width of the edge band where the backdrop is measured (at most 0.45) |
| `JpegQuality` | 90 | quality of the published JPEGs |

After a settings change, the next run recomputes every photo. Then check `photo-comparison.html`.

## Previewing the site locally

Double-click `website/index.html`: the site works straight from the disk.

For a preview identical to the web host, start a small server (Python installed) from the project root:

```
python -m http.server 8000 --directory website
```

then open http://localhost:8000.

### On a phone (same Wi-Fi)

1. Start the server above on the PC.
2. Find the PC's address: in a command prompt, type `ipconfig` and note the "IPv4 Address" of the Wi-Fi adapter (for example `192.168.1.20`).
3. On the phone, open `http://192.168.1.20:8000`.
4. If Windows asks whether to allow Python through the firewall, allow it on **private networks**. Without this, the phone cannot connect.

## Publishing

`.github/workflows/pages.yml` publishes the `website/` folder to GitHub Pages on every push to `main` (QA site: https://tyaxxx.github.io/isulapoterie-QA/). Nothing else in the repository is published.

**Photos are published from another repository**, [isulapoterie-photos](https://github.com/Tyaxxx/isulapoterie-photos) (private; its README has the setup). Someone adds photos on a Mac and approves them in two steps:

1. its workflow checks out this repository, runs `tools/build-photos.ps1` and commits `website/photos` here (QA);
2. after approval, it copies `website/photos` from QA to [isulapoterie-prod](https://github.com/Tyaxxx/isulapoterie-prod), which has the same layout and publishes https://isulapoterie.com.

So:

- **Never commit `website/photos` from a PC**: it would undo photos sent from the Mac. After a local trial with `update-photos.bat`, run `git restore website/photos` and `git clean -fd website/photos`, then `git pull`.
- `website/photos/source.json` (commit the photos come from) and `website/photos/.correction-state.json` (record of the corrections) are written by that workflow. Do not edit them.
- `build-photos.ps1` receives photos that are not trusted and runs next to a key that can write here. It must not run anything from the photos folder.
- The workflow refuses to publish on production if the form of `photos.js` changes: update its check together with `generate-photos.ps1`.

Note: `photo-sources/` (the originals) is not versioned, so it never ends up in a public repository.

## Files not versioned (`.gitignore`)

- `photo-sources/` (except its `README.txt`): the originals, which may contain EXIF data and the phone's GPS position;
- `archives/` and `branding/business-card/export/`, plus `*.zip` and `*.psd`: heavy working files, outside the website;
- `photo-comparison.html` and `tools/.cache/`: generated on each PC and rebuilt on the next run;
- editor and system files (`.claude/`, `.vscode/`, `Thumbs.db`, `desktop.ini`…).

`website/photos/` and `photos.js` **are** versioned: a clone of the repository contains the site ready to publish, but not the originals.

## For developers

- **No build and no npm dependency.** The photo and card tools are Windows PowerShell 5.1 scripts. Their `.ps1`, `.bat` and `.cs` files stay **ASCII** (PowerShell 5.1 reads BOM-less `.ps1` files as ANSI); accented characters in output are built with `[char]0x00E9`. Generated files are written as UTF-8 without BOM.
- `tools/PhotoCorrection.cs` is compiled on every run by `Add-Type` with Windows' **C# 5** compiler: no `$"..."` interpolation, no `?.`, no `nameof`.
- The cache (`tools/.cache/state.json`) maps each published photo to the SHA-256 fingerprint of its source, the settings and the engine. Changing `PhotoCorrection.cs` or `SETTINGS` invalidates everything. `correct-photos.ps1 -All` forces a full recompute.
- Both scripts take paths as parameters (`-SourceDir`, `-OutputDir`, `-StateFile`, `-ComparisonFile`; `-PhotosDir`, `-OutFile`), which the tests use.
- **Browser cache**: after changing `style.css`, `site.js`, the crackle or the icons, raise the `?v=` number everywhere (`website/index.html` and the crackle URL in `style.css`), otherwise visitors keep the old version.
- The website code (CSS classes, JS identifiers, comments) is in English; visible text, `aria-label`s and the URL anchors (`#accueil`, `#realisations`, `#contacts`, `#contenu`, category ids from folder names) stay in French.

Tests (Node.js 20 or later, `node:test`, no dependency):

```
node --test tests/
```

`tests/generate-photos.test.mjs` tests the `photos.js` generator. `tests/correct-photos.test.mjs` tests the correction on synthetic images created by `tests/images.ps1`, then on the 42 real photos. `tests/build-photos.test.mjs` tests the build used by GitHub Actions, on copies of the real photos. `tests/generate-crackle.test.mjs` tests the crackle texture generator (seamless tile, no dangling crack, published copy identical to the master).

### Crackle texture

The raku crackle behind the site is generated, always identical for a given seed:

```
node tools/generate-crackle.mjs [seed]
```

It writes `crackle-light.svg` to `branding/textures/` (master) and `website/assets/images/` (published copy). Colours, patches, number of cracks, widths and the default seed are in the `SETTINGS` block at the top of the script. Usage rules: [`branding/README.md`](../branding/README.md).
