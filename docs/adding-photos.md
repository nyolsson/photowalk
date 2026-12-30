# Add a photograph

## Import through Studio

1. Identify the finished image and check the intended crop, orientation, colour and title. Use a JPEG or HEIC/HEIF display export. Keep originals, sidecars and anything private outside the site. Ask before uploading private media or publishing.
2. Check the current edition and any unsaved work. Desktop Studio expects a clean `main` checkout. Preserve unrelated edits. Hosted Studio is a separate draft. Use one editor for an edition.
3. In Studio choose **Import photos**. Review the title suggested on your device and the short caption extracted from available location and capture metadata. Check the place, particularly near a border. Each title must be unique, nonempty and at most 100 characters. Studio supports up to 35 imports per edition and fits new display images within 3,000 pixels without upscaling.
4. Select the print and choose **Hang here**, or drag it from the tray onto a wall. Drag before a print to set its order. Empty the tray before preview. Use [the layout guide](rearranging.md) for room swaps.
5. Choose **Preview museum**. Find the actual print on the wall. Check its composition, plaque, neighboring spacing, Index thumbnail, full image, aspect ratio and slideshow neighbors. Inspect the finished photo at full size. Check older neighboring works for accidental changes.
6. Stop at preview unless release was requested. Follow [validation and releases](validation.md) for the final checks. Desktop validates its temporary checkout before pushing. Hosted Studio publishes directly from its reviewed draft and runs the repository workflow after the push. A normal local repository check cannot see a private hosted draft.

## What an import changes

Studio assigns the next ID, encodes its AVIF, appends the preview tile, updates atlas dimensions and placement, and writes the catalogue and browser files together. Expect a new `gallery/prints/NN.js`, updated `content/catalog.json`, `gallery/collection.js`, `gallery/materials.js`, `gallery/museum.js` and edition references in `index.html`. The first unused ID follows the last catalogue record, regardless of wall order. Keep the old preview rectangles and numbered files intact.

The complete Studio sheet can be large. Each [release build](../.github/cloudflare/atlas.mjs) includes new prints in the smaller entry preview and checks both wall downloads after gzip compression. The build stops before deployment if entry materials exceed 650 KB, entry and later wall detail together exceed 4 MB, or a preview is missing. It warns at 3.5 MB combined. If the build stops, the previous museum stays live and GitHub may be one edition ahead. Resolve the failed check and deploy that edition before publishing another draft. Keep the original display exports and the complete Studio sheet.

The [publication build](../.github/cloudflare/splash.mjs) supplies 1,440-pixel previews for every displayed print, including those excluded from the welcome rotation. It regenerates missing or changed pairs in the disposable release directory. The [preview list](../.github/cloudflare/splash-pairs.json) records the Git blob IDs for the source script and AVIF, in that order. Only update a pair after checking both exports together. An unlisted pair is rebuilt at each release. For local previews, run `node .github/cloudflare/splash.mjs` from the site root with the Cloudflare build dependencies installed. It only creates missing files.

Studio saves the short caption on the catalogue print record. Use the place and capture year, with a space between them. Prefer a recognizable location such as Big Sur, McWay Falls or Yosemite. Otherwise use the US state or the city abroad. Leave out missing information. Keep full dates and camera settings in `notes` in [editorial.js](../gallery/editorial.js).

## Take a photograph off display

Choose **Remove from wall** to move the print into the tray. Rehang any prints you want to keep, then choose **Clear tray** and review the confirmation. Published prints keep their permanent numbers and can be restored from **Off display**. This removes them from the exhibition after publication. Prior public image files can still be reached directly. Prints with a walk must stay on display. Check the refreshed wall name after a move. A manually edited name stays in place.

## Bring a print to life

1. Review a standalone film beside the finished print. Match the framing, colour and brightness at the start and end so the still can fade into the film and back. Keep the RAW sequence, master and alternate cuts outside the site.
2. Find the permanent print number in [the catalogue](../content/catalog.json). The slideshow counter changes with the route. Choose a print without a photo walk.
3. Put the approved silent web export in `gallery/motion/`. Use H.264 MP4 with square pixels, `yuv420p`, fast start and the photograph’s aspect ratio. Keep it below 25 MiB. Use the number padded to at least two digits, a hyphen and a lowercase slug. Give a revised cut a fresh filename and keep only the current cut in this folder.
4. Add one line to `<template id="livingPrints">` in [index.html](../index.html). Use the unpadded number for `data-print`. Run `node scripts/catalog.mjs --write` to regenerate the Index film list after adding, replacing or removing a film. Studio handles this automatically.

```html
<video data-print="50" src="gallery/motion/50-meadow.mp4"></video>
```

Run `node scripts/validate.mjs --strict` to check the pairing, paths and unregistered files. Follow [the validation guide](validation.md) and preview locally. Load the gallery with `#print=50` or `#print=67` in a fresh page, substituting the new number. Also approach by clicking the print from across the room. After 1.4 seconds at rest, the film should play once inside the mat and dissolve back. Move away mid-film to check that it stops.

With system **Reduce Motion** on, the film should still play automatically and skip the fade. Turning off the gallery’s **Motion effects** or enabling data saver should show **Play film** and wait for a tap before loading the video.

Click the framed photograph again to open the viewer. Try **Bring to life** and **Back to still**. Start the slideshow and play the film again. The slideshow should wait for the return to the still before resuming. An interrupted film leaves it paused. Check the next unpaired print has no film button.

## Editing a title from the repository

Change only the print’s `title` in [the catalogue](../content/catalog.json). For a linked walk, Studio protects the name. A deliberate linked rename also requires the walk page title, heading, alt text, description and any help copy that names it. Keep the slug and print ID. Run the commands below and inspect changes before preview.

```sh
node scripts/catalog.mjs --write
node scripts/validate.mjs
git diff --stat
git status --short
```

The generator produces metadata and placement code. Use Studio for new media so the full file and the atlas are produced from the same export. Replacing a photograph, changing its crop or reusing an old number can invalidate the camera solve and historical attribution. Treat those as separate editorial decisions.
