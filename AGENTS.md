# Photowalk project rules

This is the public museum in `nyolsson/photowalk`. Start at the repository root. Check the branch, working tree and relevant diff before editing. Preserve existing edits, including changes in generated files. The private Studio editors live outside this repository.

## Choose the workflow

- A request like “make a walk for this photo” is enough to start. Resolve the picture from the supplied reference, local index or catalogue. Ask only when the work is ambiguous, a creative decision materially changes the result or authorization is needed. Do the routine setup and checks yourself.
- Read the matching guide and the relevant catalogue records first. Use the existing generator and small verification outputs. Avoid reading base64 payloads into chat or rediscovering the whole renderer for a content edit.
- For photos, titles, hanging order or previews, follow [Adding photos](docs/adding-photos.md).
- For a new doorway, a room swap or a scene change, follow [Adding walks](docs/adding-walks.md).
- For moving prints or changing the room order, follow [Rearranging exhibitions](docs/rearranging.md).
- For checks, known limitations and release steps, see [Validation and releases](docs/validation.md).
- Read [the data flow](docs/architecture.md) before changing a generator, Studio integration or shared scene code.

## Protect the collection

- Edit `content/catalog.json` for catalogue changes. Keep each print number permanently attached to its photograph. Append new numbers. Change the wall order to move a print. Preserve existing walk slugs and analytics assignments.
- Each print hangs once. A walk in Through the Frame occupies a room slot. A walk on a main wall keeps its main placement. The featured card is an extra link to a main wall print.
- Use `node scripts/catalog.mjs` to check generated data and `node scripts/catalog.mjs --write` to update it after an intentional catalogue edit. Inspect the diff. Preserve the Studio layout marker, the script version used for drafts and unrelated renderer changes.
- Keep originals, sidecars, private drafts, credentials and temporary renders out of the public repository. Use approved display exports. Never delete source media as part of a build or cleanup.

## Preserve the experience

- Use [the shared typography](gallery/type.css) for all visitor text, including mockups, 3D signs, plaques, captions and controls. Match “Through the Frame” in the header. Use system sans serif with small caps, preserving authored capitalization. Check the smallest copy as well as the title before presenting a design. Leave photographed text and replica markings intact.
- Keep direct links, local file opening, gallery entry and return, the photographed camera pose, keyboard and touch controls, reduced motion and still viewing working together. Use the Codex in-app browser for previews.
- Prefer the shared walk lifecycle for new scenes. Scene geometry, camera limits, collisions, lighting and art direction belong to the individual walk. Check all consumers of a shared change, including custom paths.
- Match the finished frame first. Use fSpy for appropriate perspective guides, Blender for geometry and lil-gui for local tuning when useful. Keep authoring tools out of visitor code. Check smooth movement on the intended devices and prioritize fidelity where visitors can approach.
- The deploy workflow selects `index.html`, `3d/`, `gallery/`, `portals/` and `vendor/`. Keep authoring tools, tests and documentation outside those paths.

## Verify and hand off

Run `node scripts/validate.mjs` and `node --test tests/*.test.mjs .github/cloudflare/requests.test.mjs` with Node 24. Check the diff and preview affected paths. Report warnings, skipped checks and any work still needed in Studio. Never change a baseline just to silence a failure.

Pushing to `main` or publishing from Studio starts a production deployment. Keep local work separate from release. Publish only when requested.

## Branches and pull requests

Keep `main` for production. For museum changes, start a short branch from current `origin/main`. Use `feature/phonepreviews` as the naming pattern for features, `fix/menu` for corrections and `optimizations/fps` for performance work. Use lowercase letters and digits after the slash. Keep existing edits and other worktrees intact.

Use the [phone review workflow](docs/phonepreviews.md) when sharing changes for review. Check the automatic Codex review on GitHub. When an independent agent reviews the work, post its actual findings and verification limits as a clearly attributed PR review. Never post private chat, instructions, local paths or secrets. Share the PR and current preview with Nathan before merging. Wait for his explicit release decision on that revision. Do not auto-merge or push directly to main as a shortcut.

## Review guidelines

Prioritize concrete regressions in mobile use, photograph quality, loading, walk entry and return, privacy and production isolation. Identify the affected file and behavior and give a way to reproduce it. Distinguish device checks from simulations. Keep Studio drafts and visitor counts outside previews.
