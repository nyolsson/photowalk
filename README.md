# Photowalk

Nathan Olsson’s photography museum. Open [index.html](index.html) for the gallery or [3d/index.html](3d/index.html) for the walk directory. The museum runs without a build. Use Node 24 for the authoring tools and tests.

## Start with the photograph

You can ask Codex for the result in everyday language. The [project instructions](AGENTS.md) cover file selection, generation, verification and release boundaries.

> Add this finished photo to In Passing. Find a good position and preview it.

> Make a walk for Colosseum at Blue Hour. Keep the original framing and let me approach the arches.

> Move The Keyhole to the other side of the panel and show me the change.

| Task | Starting point |
| --- | --- |
| Import or rename a photograph | [Photo workflow](docs/adding-photos.md) |
| Build or replace a walk | [Walk workflow](docs/adding-walks.md) |
| Move prints or swap room positions | [Exhibition layout](docs/rearranging.md) |
| Understand what generates each view | [Architecture](docs/architecture.md) |
| Check the gallery, review movement or release | [Validation and releases](docs/validation.md) |

## Quick check

Run from this repository. These commands need no package installation and leave the working tree untouched.

```sh
node scripts/validate.mjs
node --test tests/*.test.mjs .github/cloudflare/requests.test.mjs
```

The [catalogue](content/catalog.json) is the authoring source. After an intentional edit, run `node scripts/catalog.mjs --write`, inspect the diff and repeat the checks. Preview locally. A push to `main` triggers production deployment.
