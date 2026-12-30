# Photowalk · Step Inside the Photo

[Visit Nathan Olsson’s museum](https://nathanolsson.com/) · [Browse the Photo Index](gallery/index.html) · [Choose a 3D walk](3d/index.html)

Two photographs of the Colosseum hang opposite one another in **The Moving City**. Nathan took them five and a half minutes apart. Start at [Arches After Dark](3d/arches-after-dark/index.html) and you can walk through the passage to the viewpoint of [Colosseum at Blue Hour](3d/colosseum-at-blue-hour/index.html). Choose **Original frame** to compare your view with the photograph.

In Nathan Olsson’s photography museum, you can view a print on the wall, open the finished photograph full screen or step into one of nine scenes built around the camera’s original view.

## Inside the museum

The visit begins in **The Photographer’s Study**, beside a Canon EOS R5 and its lenses. Inspect the equipment or look around the room at the 15 black-and-white photographs. The Study has its own album, separate from the **71 prints on display** in the five exhibition rooms.

| Exhibition room | Prints | Photographs you can enter |
| --- | ---: | --- |
| Human Geometry | 19 | [Split Decision](3d/split-decision/index.html) · [Beyond the Parapet](3d/beyond-the-parapet/index.html) · [Pantheon at Dawn](3d/pantheon/index.html) |
| The Moving City | 9 | [Arches After Dark](3d/arches-after-dark/index.html) · [Spanish Steps at Dusk](3d/spanish-steps/index.html) · [Colosseum at Blue Hour](3d/colosseum-at-blue-hour/index.html) |
| In Passing | 19 | [Around the Bend](3d/around-the-bend/index.html) · [The Golden Path](3d/the-golden-path/index.html) |
| Through the Frame | 1 | [The Keyhole](3d/the-keyhole/index.html) |
| Land and Tide | 23 | — |

The **Photo Index** groups the same collection into ten subjects. Pick a photograph to view it full screen or find its place on the wall. The museum slideshow follows the hanging order and offers print notes. Three prints also have short films. Choose **Bring to life** on *Gran Vía in Motion*, *Mist Across the Meadow* or *Headlights Under Stars*.

## How to visit

Open [index.html](index.html) directly in a browser with WebGL 2. Keep the repository together. Local viewing needs no build or server. The Photo Index also works without WebGL 2.

- **Desktop** — Walk with WASD, drag to look around or double-click the floor to move to a spot.
- **Touch** — Move with the joystick on the left and drag on the right to look around. Double-tap the floor to travel there.
- **At a print** — Select it to approach, then select it again to open the photograph or enter its walk. **Back to museum** returns you to the frame.
- **Options** — Adjust walk speed, rendering quality, motion effects and simulated visitors from the welcome screen or the **?** guide.

## Behind the photographs

The [catalogue](content/catalog.json) assigns a permanent number to each photograph. It currently holds 72 records. Print 57, *Gold on the Marsh*, is off display. The nine walks and three films belong to existing prints, so they count once in the exhibition.

- **Museum** — The [WebGL renderer](gallery/museum.js) draws the rooms, frames, lighting and reflections. A preview sheet puts photographs on the walls while [close-up detail](gallery/print-detail.js) loads as visitors approach.
- **Walks** — Each [scene](3d/) defines its camera, geometry and movement limits. The [shared navigation code](portals/) handles input, transitions and the return to the museum. The Keyhole adds a coastal simulation, while Pantheon at Dawn uses Gaussian splats for the fountain spray and the glow of the lamps.
- **Authoring** — The private desktop and hosted Studio editors share the [catalogue generator](scripts/catalog-core.mjs). It keeps wall placements, print assets, walk links and analytics identifiers aligned. Studio and private drafts live outside this repository.
- **Delivery** — [GitHub Actions](.github/workflows/cloudflare.yml) validates the collection and tests the site before publishing to Cloudflare. The [Worker](.github/cloudflare/requests.mjs) serves gallery assets and handles film playback requests.

## Working on the collection

You can ask Codex for the result in everyday language. The [project instructions](AGENTS.md) cover file selection, generation, verification and release boundaries.

> Add this finished photo to In Passing. Find a good position and preview it.

> Preview a walk for Half Dome in Violet. Start at the original camera position.

> Show me the route from The Keyhole to The Moving City.

| Task | Starting point |
| --- | --- |
| Import or rename a photograph | [Photo workflow](docs/adding-photos.md) |
| Build or replace a walk | [Walk workflow](docs/adding-walks.md) |
| Move prints or swap room positions | [Exhibition layout](docs/rearranging.md) |
| Understand what generates each view | [Architecture](docs/architecture.md) |
| Check the gallery, review movement or release | [Validation and releases](docs/validation.md) |

## Check a change

Run these commands from the repository root with Node 24. No package installation is needed.

```sh
node scripts/catalog.mjs
node scripts/validate.mjs --strict
node --test tests/*.test.mjs .github/cloudflare/requests.test.mjs
git diff --check
```

After an intentional catalogue edit, run `node scripts/catalog.mjs --write`, inspect the generated changes and repeat the checks. Preview the affected rooms and walks locally. Use `test` for proposed changes. A push to `main` starts the production workflow.
