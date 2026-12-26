# How a photograph becomes a gallery visit

[Catalogue](../content/catalog.json) → [generator](../scripts/catalog-core.mjs) → existing browser scripts → gallery, Index, map and slideshow. All published files are ordinary scripts and assets. Visitors never fetch the catalogue or the authoring tools.

## One entry per print

Each print has an explicit one-based `id`, `title`, `asset`, `size` in pixels and `tile` in the preview atlas as `[left, top, width, height]`. Keep the array in ascending ID order. The loader converts print 1 into internal index 0 and requests `gallery/prints/01.js`. Preserve both sides of that conversion. The atlas image itself lives in `gallery/materials.js`.

| Authored information | Generated destination | Consumers |
| --- | --- | --- |
| Print title, size and tile | [gallery/collection.js](../gallery/collection.js) | Frames, labels, thumbnails, still viewer |
| Main wall coordinates, panel faces and ordered IDs | [gallery/museum.js](../gallery/museum.js) from `// Studio` up to `const mainSequence=` | 3D geometry, Studio, main Index rows, keyboard route |
| Reciprocal walk connections | [3d/partners.js](../3d/partners.js) | Museum and linked walk exits, separate from the Studio registry |
| Walk ID and linked print number | [3d/registry.js](../3d/registry.js) | Directory, brass placards, featured shortcut |
| Walk `slot`, left to right | `sequence` in [gallery/interactive.js](../gallery/interactive.js) | Through the Frame, Index strip, room markers, slideshow tail |
| Walk `area` | `walks` in [portals/activity.js](../portals/activity.js) and `walkPrints` in [counts.mjs](../.github/cloudflare/counts.mjs) | Direct and embedded walk counters, Worker bounds and Studio reports |

The registry includes exact titles for compatibility with [placard matching](../portals/walls.js). The catalogue joins by print number. Walk page copy, camera settings, scene materials, thumbnails and the artwork itself are individual assets. Review them when a title or crop changes. Keep generated sections recognizable to the generator and Studio.

## What visitors see

On the first opening of the welcome or help dialog, the museum chooses one random print from the numbered collection. The title, room, preview tile, full image and welcome interactions use the same print for the lifetime of the page. The choice stays in memory. Studio’s **Splash photos** panel saves unchecked print numbers in the optional `splashExcluded` array. At least one must remain eligible. Clearing exclusions restores the original catalogue format and new prints join automatically. Standalone foyer frames are outside the collection.

Visitors start in **In Passing** facing the “Step Through the Frame” doorway. The Keyhole (66) is visible through the opening. The centre wall is authored in Studio’s middle row, east of the In Passing doorway. The renderer assigns it to physical room 4. The same wall coordinates set the featured shortcut, the centre display, the map outline and the collision boundary. The shortcut frames five photographs on wide displays and the centre three on phones. Turn left or right to see the outer bays.

The numbered Index follows `mainSequence`, including the centre print. Its featured card leads to the same hanging. Six walks occupy the angled bays and the separate Index strip. Arches After Dark and Colosseum at Blue Hour flank the room. Each of the seven photographs has a title and location above its frame. Inside the exhibition, `interactive.tour` inserts the centre print between slots 3 and 4 for the arrow keys. In the three traditional halls, `hallTour` follows 61 prints, including the walks for Split Decision in Human Geometry and Around the Bend in In Passing.

For the slideshow, `routeOrder` combines the 62 numbered entries with the six side bays before sorting for lookup. The directory contains all nine walks. The slideshow starts on print 01 and displays permanent print number over total, so `68 / 68` can occur before the end. Keeping those numbers stable protects existing assets, links and reporting.

The gallery and viewer use areas 0–6. Each walk has its own permanent number starting at 7. Path keys 0–168 retain the original 13-column layout. Adding area `k` appends its incoming and outgoing paths from `k²` through `(k+1)² − 1`. Reports decode both formats without rewriting stored rows. A preloaded frame does not start a timer. Embedded time starts when the museum reveals the walk.

## Responsibilities

- [museum.js](../gallery/museum.js) uses a custom WebGL renderer. [art.js](../gallery/art.js) supplies full AVIFs on demand. The Index and walls share the preview sheet.
- [visit.js](../portals/visit.js) owns one embedded walk, preparation, transitions, return and history. [inside.js](../portals/inside.js) connects standalone and embedded entry. [navigation.js](../portals/navigation.js) owns pointer input and pace.
- [walk.js](../portals/walk.js) owns the shared Three.js player for the five classic scenes and new starters. Each scene retains its lens, travel, collision geometry, drawing and effects. [Pantheon at Dawn](../3d/pantheon/spark-walk.js) has one renderer served over HTTP or HTTPS. It reads the atlas in `assets/maps.json`. The Keyhole has its own coast and surf loop. Both retain the same museum bridge.
- Both private Studio editors use the pure catalogue module. Desktop reads the local catalogue. Hosted preview reads the deployed scripts and checks the catalogue from the matching Git tree before publishing. A release writes the catalogue and generated edits together. Studio code, drafts and credentials stay outside this repository.
