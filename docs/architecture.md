# How a photograph becomes a gallery visit

[Catalogue](../content/catalog.json) → [generator](../scripts/catalog-core.mjs) → existing browser scripts → gallery, Index, map and slideshow. All published files are ordinary scripts and assets. Visitors never fetch the catalogue or the authoring tools.

## One entry per print

Each print has an explicit one-based `id`, `title`, `asset`, `size` in pixels and `tile` in the preview atlas as `[left, top, width, height]`. Keep the array in ascending ID order. The loader converts print 1 into internal index 0 and requests `gallery/prints/01.js`. Preserve both sides of that conversion. The atlas image itself lives in `gallery/materials.js`.

| Authored information | Generated destination | Consumers |
| --- | --- | --- |
| Print title, size and tile | [gallery/collection.js](../gallery/collection.js) | Frames, labels, thumbnails, still viewer |
| Main wall coordinates, panel faces and ordered IDs | [gallery/museum.js](../gallery/museum.js) from `// Studio` up to `const mainSequence=` | 3D geometry, Studio, main Index rows, keyboard route |
| Reciprocal walk connections | [3d/partners.js](../3d/partners.js) | Museum and linked walk exits, separate from the Studio registry |
| Walk ID and linked print number | [3d/registry.js](../3d/registry.js) | Directory, photo selection, featured shortcut |
| Wall `mount` and endpoints | `hang` calls in [gallery/museum.js](../gallery/museum.js) | Diagonal displays, engraving, clock labels, niche, map and collision |
| Walk `area` | `walks` in [portals/activity.js](../portals/activity.js) and `walkPrints` in [counts.mjs](../.github/cloudflare/counts.mjs) | Direct and embedded walk counters, Worker bounds and Studio reports |

The [museum walls](../portals/walls.js), Index and Studio join walks by the one-based print number. The directory displays the title. For older registries without a number, accept only unique title matches. Walk page copy, camera settings, scene materials, thumbnails and the artwork itself are individual assets. Review them when a title or crop changes. Keep generated sections recognizable to the generator and Studio.

## What visitors see

The welcome screen requests one high-priority AVIF from `gallery/splash/NN.avif` at up to 1,440 pixels on the long edge. [The splash loader](../gallery/splash.js) gives it a frame to paint, then loads the scripts in `#galleryAssets` in the background. A stalled photo gets up to 1.2 seconds before loading proceeds. The same print’s wall tile is a fallback for an unavailable image. The gallery waits for the first scene. The welcome screen can open the standalone Index immediately. Direct room and print links skip the splash request.

The loader checks WebGL 2 on the museum canvas before requesting room assets. Without it, the welcome screen points visitors to the Photo index. If entry is still pending 15 seconds after the visitor chooses it, **Retry gallery** offers a reload. The original request can still finish and enter the museum automatically.

Studio edits the complete sheet in `gallery/materials.js`. Hosted Studio reads the bare URL to compose the next import and verifies its bytes against Git. The gallery requests `gallery/materials.js?v=…` from the `galleryAssets` template. The [Worker](../.github/cloudflare/requests.mjs) serves that request from the protected, build-only `gallery/wall-materials.js`. Keep the edition query on the gallery request and leave the Studio source intact.

The [publication build](../.github/cloudflare/atlas.mjs) makes a 1,764-pixel-wide AVIF from the complete Studio sheet for entry. It includes new prints and keeps the same layout. Local files continue to use the complete Studio sheet directly.

For full wall detail, the build compares decoded pixels with [the original 71-print WebP](../content/wall-base.webp) from `eae9473`. It packages that base with lossless updates keyed by print number, including tiles on new rows. The reconstructed sheet must match every pixel, including the gutters. Each print added after the base must have a preview.

Once the visitor is in a gallery outside the Study, the loader requests the protected `gallery/wall-detail.json?v=…` at low priority. On slow connections, it waits for close-up prints to settle first. It retries once after three seconds and keeps the entry preview if the upgrade fails. Once the base and all updates have decoded, the renderer replaces the sheet during a pause in navigation. It applies the updates before generating mipmaps. Help, the welcome fallback, the Study and slideshow previews use the same tile coordinates. Close-up prints and walk assets load independently.

The loader treats data saver, 3G or slower, and reported or measured throughput up to 3 Mbps as constrained. It measures the existing entry sheet transfer, ignoring cached responses and transfers under 100 KB. On these connections **Play film** starts wall films manually, and the full Bixby print waits until it comes into view. The still remains available while a film buffers. Ten seconds without download progress during buffering brings back the playback option.

**Auto** measures the browser’s refresh interval over 12 frames at startup, on resize and when the tab returns. It uses the display’s pace up to 75 FPS to decide when to reduce supersampling during movement. Faster displays can still run at their native rate. Auto reacts to four slow frames out of six, or two consecutive groups of six with repeated missed refreshes. An isolated upload delay leaves detail intact.

Auto keeps at least one sample per CSS pixel on each axis within the device limits. The canvas and bloom buffers stay allocated at full size so changing the drawing area avoids a pause. Auto restores full resolution about 150 ms after movement stops and remembers the last moving scale for five seconds. **High** and **Light** keep their fixed settings.

The floor and suspended glass share a dedicated shader. During a pause the renderer caches broad floor lighting for the current local hour in an RGBA16F texture. Auto and Light can sample it while moving. High, stationary views, doorway edges and devices without a usable half-float target use the original lighting calculations. Reflections, seams, contact shadows and caustics remain live. The glass copies only the area it can refract, with padding for displacement and filtering. Near-plane crossings and multisampled stills retain the full copy for each pass.

The photo, caption and welcome interactions use one random print for the lifetime of the page. Only displayed prints participate. Studio’s **Splash photos** panel saves unchecked print numbers in the optional `splashExcluded` array. At least one must remain eligible. Clearing exclusions restores the original catalogue format and new prints join automatically. Standalone foyer frames are outside the collection.

The **?** guide uses the same dialog with three views. It offers the print in front of the visitor or a landmark in the same room. In the Study, the landmark is in the adjoining hall. The button takes visitors to the wall, or opens the photograph or walk if they have already arrived. Its preview uses the wall sheet and any full print already in memory. **Walk** shows WASD on desktop and the joystick or floor gesture on touch screens. **Choose a room** temporarily moves the live plan beside a list of named destinations. **Controls** shares the existing speed slider. Both controls return to the gallery on close.

Visitors arrive in **The Photographer’s Study**, looking across the R5 toward eight black-and-white prints with the passage to **Human Geometry** on the right. The welcome screen, `#foyer` and the Study map button share this view. The `#darkroom` view looks back from the doorway toward the mural.

Only the doorway from **In Passing** to **Through the Frame** has a narrow sunset glass inlay, recessed in satin trim. The Keyhole (66) hangs on a projecting plum wall between two side light wells. The reeded glass and the light it casts on the floor and walls share a separate dimmer from the doorway. At the wide guided stop the frame fills 55–58% of the screen height. Keep both uprights visible and leave room for the short heading with its single rule. The wall continues to the back of this offshoot. Keep the plaster ceiling free of camera motifs. Its catalogue wall belongs to row 1 in Studio, east of the doorway. The renderer assigns it to physical room 4. The hanging anchors the centre wall, its map outline, collisions and the `#through` landing.

The five diagonal panels, Half Dome and The Keyhole share `displayTrim` for their caps, bevels and shadow joints. The hanging planes still set the footprints. On a tight pair, `galleryFrames.arrange` balances the clear space around both prints and their captions together.

All nine walks start at numbered prints. In Passing has two staggered diagonal panels. Around the Bend shares the first with Valley Afterglow. At Ease and All Attention hang together on the back of The Golden Path. The `#passing` view faces Around the Bend. In **Human Geometry**, Beyond the Parapet hangs between the two doors to The Moving City. The R5 engraving is on the back of Split Decision (`#r5`) and the lens cutaway is behind Pantheon at Dawn.

Two brass-trimmed south doors connect Human Geometry to **The Moving City** (row 5, `#city`). Spanish Steps at Dusk (18) and Trevi at Blue Hour (71) hang on opposite sides of the diagonal panel between the two Colosseum photographs. The city shares the Human Geometry analytics area. The permanent activity code 5 still means the Index.

Selecting a distant photograph takes the visitor to a level view of its frame. Selecting a rippling photograph opens its walk from the current position, including after a manual approach. A second selection at the viewing spot opens the walk while textures load or motion is off. Ordinary prints open the slideshow. The Index groups prints by collection. **Museum** goes to the highlighted print in the current collection or the current slide. Both routes stop at the wall, including for photographs with a 3D walk. Its rows and walk shortcuts use the same place and year as the wall labels.

Arches After Dark (2) and Colosseum at Blue Hour (41) face one another across The Moving City. Only these two headings include a local time beneath Rome 2025. The camera recorded 24 April 2025 at 05:55:30 and 06:01:00 in Rome (UTC+02:00). Keep the public AVIFs free of embedded metadata. The wall headings read the times from Print notes. Keep the walk pages and shared [passage](../3d/arches-after-dark/passage.js) in sync with those notes.

Open `#rome` to face the first Colosseum exposure. Only the two Rome walks share a continuous route. The former exhibition bookmarks `#pair=rome`, `#pair=monte`, `#pair=big-sur` and `#pair=cities` lead to the first print still on display in each pair. See the [field brief](connected-photographs.md) for proposed additions.

The `#quiet` view centres Half Dome in Violet between the two benches in **Land and Tide**. Leave the aisle in front of the freestanding recess clear. The return route behind it passes Bixby at Dusk and Headlights Under Stars.

Inside Beyond the Parapet and The Golden Path, moving from the camera position leaves the photographed figure behind. Choose **Original frame** or press **O** to see the exposure again.

The arrows and slideshow follow `routeOrder` through all 71 prints in catalogue wall order, starting with Human Geometry and The Moving City, followed by In Passing, Through the Frame and Land and Tide. The slideshow starts on print 01. Its counter shows position along the route. The Index, Print notes, assets, links and reporting keep the permanent print numbers.

In [museum.js](../gallery/museum.js), `stillSizes` gives the long edge of the image and its centre height in centimetres, keyed by permanent print number. Each centimetre equals two scene units. Fit the whole image within the Studio limits and keep 21 units on each side for the mat and frame. Related photographs can share a centre height even when their lower edges differ. Walkable prints and unlisted photographs keep their Studio dimensions and the original lower edge of 111 units above the floor. This is also the minimum clearance for the smaller prints.

The last line of each side caption aligns with its frame’s lower edge. The Keyhole, Half Dome in Violet and the two timed Rome prints use overhead titles. Walkable prints add an instruction beneath the caption or below the frame. Selecting the lettering works like selecting the photograph. The optional Print notes panel pauses autoplay and follows the current photograph. In [editorial.js](../gallery/editorial.js), key `captions` and `notes` by permanent one-based print number. Check dates and exposure details against capture records. Unknown dates stay blank.

Keep all titles, 3D prompts, phone captions and controls in the global sans-serif small caps from [gallery/type.css](../gallery/type.css). Use `museumLettering()` for canvas text. Match each tile to its wall label's proportions and scale whole lines uniformly. Keep glyph edges intact and let the plaster and diffuse room light show through the paint. Human Geometry uses graphite titles and bronze details on the pale walls and panels. The darker rooms use warm ivory and gold. Avoid glows and drop shadows.

At a guided portrait stop, centre the title, place, year and any 3D invitation above the frame. If the label would cross the top trim of a display, centre the title on the plaster above the frame and the remaining text below it. Keep both parts of the label in one accessible button. Keep the Rome dates and times together. Half Dome retains its permanent inscription.

In short landscape views, a side button can replace just the invitation under an overhead title or the whole side label. Align the baseline of the location and year with the frame’s lower edge, measuring the rendered text once per stop or rotation. Longer titles wrap upwards. A separate 3D invitation follows the date. Limit the label to the nearer of the next frame and the end of the wall, narrowing it when necessary to clear the map. If the words cannot fit at a readable size, keep the painted lettering.

Hide only the wall lettering replaced by the button. At close landscape stops, compact the walking guide and suppress the brief room name when they would cover a low frame or date. Keep the map and speed control available. Turning, walking or zooming restores the usual controls and lettering. Rotating the phone refits a completed guided view and leaves manual views alone.

Wide guided views use the outer frame height to set the camera distance. For stills with side captions, the target increases with the long edge of the image, up to 53% of the display height. At the closest stop, the smallest details fill about 27–30%. Walks retain their own framing. Frame width, overhead titles, caption clearance and solid obstacles take priority. At rest, a cropped neighbour loses its painted caption and its caption click target together. The photograph remains selectable. Turning, walking or zooming restores the lettering. The distance for entering a walk by hand stays independent of this framing.

**The Photographer’s Study** retains the `#foyer` entrance and `#darkroom` reverse view. The rear wall carries the R5 darkroom print. Fifteen black-and-white photographs flank the entrance, eight on one side and seven on the other. The [Study build](../.github/cloudflare/study.mjs) makes a versioned preview script for all fifteen and both mural layers, capped at 100 KB gzip. The separate Studio album loads when the frames or their reflections come into view in this room. Looking toward the mural requests the protected `gallery/mural-detail.json`. Both original WebPs must decode before either replaces its preview. Local files retain the full mural.

Two line drawings based on Half Dome in Violet (52) and Bixby at Dusk (53) share the plaster and light on the side walls. Their masks occupy the red and green channels between the engravings and doorway lettering in `gallery/stencils.js`. The equipment inspector shows camera and lens specifications and returns to the museum.

The gallery and viewer use areas 0–6. Each walk has its own permanent number starting at 7. Path keys 0–168 retain the original 13-column layout. Adding area `k` appends its incoming and outgoing paths from `k²` through `(k+1)² − 1`. Reports decode both formats without rewriting stored rows. A preloaded frame does not start a timer. Embedded time starts when the museum reveals the walk.

## Responsibilities

| Change | Owner | Boundary |
| --- | --- | --- |
| Full print files and revisions | [art.js](../gallery/art.js) | Resolves files beside the script on disk and over HTTP. Pass a zero-based ID to `url` and `blob`. The generated print calls `store` with a one-based number. Update the art script tag on the museum, Index, walk pages and [starter](../templates/walk/index.html) together. |
| Wall photo detail | [print-detail.js](../gallery/print-detail.js) | One queue per WebGL context selects resolution, prioritizes visible photos, handles retry and manages texture fades. The [museum](../gallery/museum.js) passes the current view, movement checks and redraw callback through `adaptivePrints`. [walls.js](../portals/walls.js) asks the same queue when a walk needs detail. |
| Wall lighting | [lighting.js](../gallery/lighting.js) and [frames.js](../gallery/frames.js) | The museum passes room geometry and a lazy footprint reader to `galleryLighting.create`. Studio imports the same rail height and frame shadow math. |
| Default captions and notes | [editorial.js](../gallery/editorial.js) | Keep the assigned object valid JSON for Studio. A catalogue caption takes precedence in both views. |
| Film pairings | [livingPrints template](../index.html) and [film parser](../scripts/films.mjs) | Studio and the catalogue generator produce [films.js](../gallery/films.js) for the Index. |
| Photography Index | [directory.js](../gallery/directory.js) and [directory-data.js](../gallery/directory-data.js) | The Index owns subject order and editorial presentation. The [release build](../.github/cloudflare/directory.mjs) takes room and wall labels from the renderer on each publication. Keep the offline labels in `directory-data.js` current when rehanging prints. It reads the collection and registry for availability and walk links. It uses splash images and a lazy filmstrip. `data-index` limits the local cache to eight full prints. An embedded Index can borrow a resident or pending museum print. |
| Camera, room geometry and frame loop | [museum.js](../gallery/museum.js) | Keep the Studio wall block and draft version intact. The wall preview sheet stays in the materials atlas. Load wall-only scripts from `#galleryAssets`. |
| Walk photograph | [inside.js](../portals/inside.js) | `MuseumVisit.showPrint` uses the page’s one-based `data-print`. Direct entry, Pantheon on disk and the embedded Keyhole all use this path. Each scene owns when to display its photograph. |

Use `node scripts/catalog.mjs --write` after editing the film template. [Index tests](../tests/print-directory.test.mjs) cover replacements, removals, Studio captions and legacy walk links. The Index keeps short descriptions for prints 53 and 67 because the museum notes include directions on the wall.

- [living-prints.js](../gallery/living-prints.js) reads the [film pairings](adding-photos.md#bring-a-print-to-life) in `index.html` by permanent print number. The wall and slideshow share one video element at a time. The wall uses the projected opening inside the mat, and the viewer offers **Bring to life**. Both keep the photograph underneath during playback.
- [visit.js](../portals/visit.js) owns one embedded walk, preparation, transitions, return and history. After 1.5 seconds the waiting panel offers **Back to museum** and a direct link. It updates the message at 20 seconds and allows up to two minutes for the walk to open. Explicit errors and a missing handshake after page load still trigger early recovery. [inside.js](../portals/inside.js) connects standalone and embedded entry. [navigation.js](../portals/navigation.js) owns pointer input and pace.
- [walk.js](../portals/walk.js) owns the shared Three.js player for the five classic scenes and new starters. Each scene retains its lens, travel, collision geometry, drawing and effects. [Pantheon at Dawn](../3d/pantheon/spark-walk.js) has one renderer served over HTTP or HTTPS. It reads the atlas in `assets/maps.json`. The Keyhole has its own coast and surf loop. Both retain the same museum bridge.
- Both private Studio editors use the pure catalogue module. Desktop reads the local catalogue. Hosted preview reads the deployed scripts and checks the catalogue from the matching Git tree before publishing. A release writes the catalogue and generated edits together. Studio code, drafts and credentials stay outside this repository.
