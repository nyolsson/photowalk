# Create a walk from a photograph

Start with the finished photo and the visitor’s intended path. Codex can derive the folder, print number, page, registration and tests from those inputs. Ask about the destination or creative direction if it affects the scene. A starter shows a print in a simple room while the real place is being built.

## 1. Choose an existing print

Find its `id`, title, aspect ratio and current wall in [the catalogue](../content/catalog.json). If the photograph is new, [import it first](adding-photos.md). Search the walks for its print number before creating anything. If a walk already exists, work inside that folder and preserve its URL.

Choose an unused lowercase slug with single hyphens and a matching WebP thumbnail of the approved final crop. The [short public URLs](../.github/cloudflare/routes.mjs), `thumbs` and `constructor` are reserved even when their folders are absent locally. Keep the thumbnail source outside the repository. A new walk starts at its existing numbered print. Its Index card follows the room of that print.

## 2. Generate the starting files

For example, use these commands for print 1, Double Helix, if it still has no walk. Substitute the path to its approved thumbnail. The first command previews paths. The second writes them locally.

```sh
node scripts/new-walk.mjs 1 double-helix /path/to/double-helix.webp
node scripts/new-walk.mjs 1 double-helix /path/to/double-helix.webp --write
node scripts/validate.mjs
```

The command checks for conflicts, generates `3d/<slug>/{index.html,walk.css,walk.js,textures.js,assets/entry.js}`, copies `3d/thumbs/<slug>.webp`, links the existing print in the catalogue and regenerates the directory registry. It preserves the main layout, assigns the next permanent analytics area and refreshes the client, Worker and page references. Studio reads the new entry from the private report. The starter scene produces a warning until you replace it. Check the resulting paths with `git status --short`.

## 3. Build the place

1. **Match the camera.** Start with the original crop, horizon, lens, eye height and a known dimension. Match a recognizable near point, distant point and at least one line withheld from fitting. Use the finished image as the reference. Verify the opening pose before adding effects.
2. **Block out the route.** Establish scale in metres. Face down negative Z in Three.js. Model the surfaces that reveal depth as the visitor moves. Walk the route and test the boundaries before spending time on texture detail.
3. **Build the scene.** Replace the starter’s `build`, projection, target picking and movement limits. Split geometry, materials and simulation into named scene files beside `walk.js`. Load classic scene files before `walk.js`. Keep the original frame accessible. Remove the starter comment when the demonstration geometry has been replaced.
4. **Tune for the actual photograph.** Prioritize silhouettes, occlusion, reflections and directional light where the visitor can approach. Check movement and image quality together. Reuse geometry and materials, defer expensive detail and keep the scene responsive with motion disabled. Avoid adding an effect solely because another walk uses it.

### Choosing tools

- For architectural lines, consider an fSpy camera match. The local sibling project `Pantheon Lab` has a worked example in `camera/README.md`. Copy the method to a new project for a new shot. Its lens, guides and coordinates belong to Pantheon. Export only the values the new scene actually consumes. Avoid applying a world pose twice to geometry already in camera space.
- Use Blender for measured geometry when it helps. For repeated details, share meshes and materials. Use lil-gui in a local lab to compare camera or lighting settings, then save the chosen values in the scene. Keep controls and source projects private.
- Use optional Spark layers for details that benefit from them. The base scene must still work when they are unavailable. The starter defaults to `splats:false`. Inspect [the layer loader](../portals/splats/start.js) before wiring a new optional layer.
- For organic subjects, rely on suitable depth cues and references. [The Keyhole](../3d/the-keyhole/walk.js) is an example of a custom coast. [Spanish Steps](../3d/spanish-steps/walk.js) demonstrates a reflection pass on the shared player.

### Shared player contract

[PhotoWalk](../portals/walk.js) handles common controls, startup, first-frame preparation, texture refinement, context loss and disposal. Use the [working starter](../templates/walk/walk.js) for the exact interface. Supply live getters for pose and walking state because resetting a scene can replace its state object. Keep `size` safe before the renderer exists. Start drawing only through `player.mount`. Store the next animation request in `player.frame`. Release custom render targets in `dispose`.

The bridge handles standalone and embedded entry. Keep the Explore label (`#enterText`) inside `#enter`. Load `gallery/art.js` before `portals/inside.js` and set `data-print` on the latter to the catalogue print number. The direct page uses this number to replace its preview with the original photograph. Keep `#instructions` separate from the desktop and touch help panels because the bridge copies its contents into the desktop panel. Preserve `MuseumVisit.walk` for manual movement and use scene-specific collision checks. Avoid adding a second input handler for a shared control.

## 4. Finalize and test

The starter includes a preview. After changing a texture pack, run the builder from the repository root with Sharp available to Node. Pass one or more catalogue walk IDs to rebuild just those entries. For example, after editing the Double Helix pack, run

```sh
node .github/walk-previews.cjs double-helix
```

Omitting IDs rebuilds every registered walk. The builder rejects unknown IDs before writing and leaves identical files untouched. Both Rome entrances use their paired WebP thumbnails directly. If either thumbnail changes, rebuild both with `node .github/walk-previews.cjs arches-after-dark colosseum-at-blue-hour`. Review the diff and update affected script revisions and the [directory prefetch](../3d/index.html) together.

Check the new direct URL and the second selection of the photograph in the museum, both from disk and over HTTP. Try a second visit, motion disabled, portrait and landscape, movement, original frame, help and return. Compare the opening frame to the finished photograph. Use the [layout workflow](rearranging.md) for a room swap or feature. Finish with [validation and release](validation.md).
