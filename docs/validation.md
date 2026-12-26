# Validation and releases

## Local checks

From the repository root with Node 24, run these before review.

```sh
git status --short --branch
node scripts/catalog.mjs
node scripts/validate.mjs --strict
node --test tests/*.test.mjs .github/cloudflare/requests.test.mjs
git diff --check
```

The first generator command is read-only. On a mismatch, review the affected file and preserve any manual work. If the catalogue is correct, use `node scripts/catalog.mjs --write` to refresh the generated parts. Rerun the checks. The parent project’s `node check-site.cjs` runs the same validator.

| Check | What it catches |
| --- | --- |
| Catalogue and generated files | Wrong IDs, duplicate titles, missing or duplicate placements, invalid tiles, conflicting slots, stale layout, registry and counter mappings |
| Public assets | Broken paths and filename case, missing thumbnail or texture pack, truncated print data, incompatible dimensions, symlinks and camera originals |
| Gallery exercise | Actual geometry, plan drawing, numbered rows, Index clicks, featured shortcut, dynamic walk directory, placard URLs, print requests and forward/backward slideshow cycles |
| Walk checks | Missing hooks, wrong script order, shared Three.js revision, broken fallback assets, missing registrations, invalid area bounds |
| Human review | Scene fidelity, stable entry, lighting, control feel, device behavior and visual continuity |

The validator runs local project code in memory. Use a trusted checkout. It does not open the browser, change files or publish. Browser checks still matter.

The [validation workflow](../.github/workflows/validate.yml) runs strict validation and all Node tests, including the Worker request tests. It has read access only. Pull requests and manual runs of **Validate Photowalk** use it without publishing. The [deployment workflow](../.github/workflows/cloudflare.yml) calls the same checks on a push to `main` or a manual deployment. Both jobs check out the triggering commit. Only a successful validation on `main` lets the publish job enter the production environment. A failed, cancelled or skipped validation leaves production untouched.

Before deployment, the build checks the files in the final asset directory against the generated Worker routes, the universal robots exclusions and the bundled request handler. Each photographic file must reach the asset service for an ordinary visitor and return 403 for the test image crawler. Register new gallery photo packs in `galleryPhotoPacks` in [routes.mjs](../.github/cloudflare/routes.mjs). If you use another embedded image format, extend [the detector and its tests](../tests/photo-policy.test.mjs) too.

### Walk counters

Every walk needs a permanent area. The original six use 7–12 and The Keyhole uses 13. A new starter takes the next number. The generator updates the client, the Worker’s list of prints and the activity script revision on the gallery and walk pages. Commit these together. Never reuse a number or change it when moving a print. Studio gets its walk list and path endpoints from the Worker’s private report.

The analytics tests exercise the client with a local clock and a mock receiver. They cover direct and embedded visits, privacy settings, preloads, historical paths and future area numbers. Run `zsh test-local.sh --api` from the sibling `Studio/hosted` folder for the private report. Strict validation also flags an unfinished demonstration scene before release.

## Preview

For a local web preview run `python3 -m http.server 8000 --bind 127.0.0.1` from the site root. Use the Codex in-app browser at `http://127.0.0.1:8000/`. Stop the temporary server with Ctrl+C. Opening `index.html` directly from disk still supports the museum and eight walks. For Pantheon at Dawn it shows the photograph. Test its one 3D walk over HTTP or HTTPS.

- Enter the gallery, inspect the changed wall and title, and navigate via the map. Check the full still, actual size and both slideshow directions.
- Open a walk directly at `/3d/<slug>/` and through its placard. Museum visits already load on demand. Use `/?preload=off` for console timings of the second frame, blackout, 3D readiness and reveal. Confirm a stable reveal, return to the same viewpoint and a second entry.
- Exercise keyboard and touch movement, drag, zoom, still view, help, joystick, walking speed, Escape and motion off. Check portrait and landscape. For a shared player change, repeat on each migrated walk and check the custom entries separately.
- Compare with the approved print, inspect near surfaces, and look for clipping, blur or stuttering during movement. Record the device and any limitations. Avoid hiding failures by reducing image quality without review.

## Release only when requested

1. Check the intended branch, remote `nyolsson/photowalk` and diff. Include new assets, catalogue changes, generated files and shared scripts in the same change. Keep unrelated local edits separate. Never include Studio secrets or camera sources.
2. Review cache revisions on changed scripts, including both registry consumers. The `v` parameter on `gallery/museum.js` identifies a Studio edition. Preserve it for unrelated renderer changes, using `rev` to refresh the renderer. Coordinate a new edition when main layout or catalogue changes could invalidate an active private draft.
3. Recheck the exact revision to release. A merge or push to `main` and **Publish live** in Studio both trigger [production deployment](../.github/workflows/cloudflare.yml). Use only the requested path.
4. Check the validation and publish jobs in the same **Deploy Photowalk to Cloudflare** run for the intended commit. If publication fails, distinguish a deploy error from a later verification failure before retrying. Once the run succeeds, finish local cleanup and stop. Only check the live gallery if explicitly requested.
5. Record the released commit, changed prints and walks, checks, warnings and remaining work. A local preview alone does not establish a successful release.

## Coordinating Studio updates

The private editors are maintained separately. The desktop editor expects the repository and Studio folders side by side. Run `zsh test-local.sh --api` from the private `Studio/hosted` directory for the hosted mock test. It exercises preview, stale edits and mock publication. Run both editor checks after changing shared catalogue exports.

For the first rollout, pause publishing from older editors while the catalogue is introduced. Verify the repository version is live before switching the hosted editor to the matching bundle. Smoke-test a draft and preview without publishing. An older editor can change gallery files without updating the catalogue. Reconcile those edits before regenerating anything.
