# Add a photograph

## Import through Studio

1. Identify the finished image and check the intended crop, orientation, colour and title. Use a JPEG or HEIC/HEIF display export. Keep originals, sidecars and anything private outside the site. Ask before uploading private media or publishing.
2. Check the current edition and any unsaved work. Desktop Studio expects a clean `main` checkout. Preserve unrelated edits. Hosted Studio is a separate draft. Use one editor for an edition.
3. In Studio choose **Import photos**. The file name becomes the draft title. Give each work a unique, nonempty title of at most 100 characters. Studio supports up to 35 imports per edition and fits new display images within 3,000 pixels without upscaling.
4. Select the print and choose **Hang here**, or drag it from the tray onto a wall. Drag before a print to set its order. Hang everything before preview. Use [the layout guide](rearranging.md) for room swaps.
5. Choose **Preview museum**. Find the actual print on the wall. Check its composition, plaque, neighboring spacing, Index thumbnail, full image, aspect ratio and slideshow neighbors. Inspect the finished photo at full size. Check older neighboring works for accidental changes.
6. Stop at preview unless release was requested. Follow [validation and releases](validation.md) for the final checks. Desktop validates its temporary checkout before pushing. Hosted Studio publishes directly from its reviewed draft and runs the repository workflow after the push. A normal local repository check cannot see a private hosted draft.

## What an import changes

Studio assigns the next ID, encodes its AVIF, appends the preview tile, updates atlas dimensions and placement, and writes the catalogue and browser files together. Expect a new `gallery/prints/NN.js`, updated `content/catalog.json`, `gallery/collection.js`, `gallery/materials.js`, `gallery/museum.js` and edition references in `index.html`. The first unused ID follows the last catalogue record, regardless of wall order. Keep the old preview rectangles and numbered files intact.

## Editing a title from the repository

Change only the print’s `title` in [the catalogue](../content/catalog.json). For a linked walk, Studio protects the name. A deliberate linked rename also requires the walk page title, heading, alt text, description and any help copy that names it. Keep the slug and print ID. Run the commands below and inspect changes before preview.

```sh
node scripts/catalog.mjs --write
node scripts/validate.mjs
git diff --stat
git status --short
```

The generator produces metadata and placement code. Use Studio for new media so the full file and the atlas are produced from the same export. Replacing a photograph, changing its crop or reusing an old number can invalidate the camera solve and historical attribution. Treat those as separate editorial decisions.
