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
| Catalogue and generated files | Wrong IDs, duplicate titles, missing or duplicate placements, invalid tiles, invalid mounts, stale layout, registry and counter mappings |
| Public assets | Broken paths and filename case, missing thumbnail or texture pack, truncated print data, incompatible dimensions, symlinks and camera originals |
| Gallery exercise | Actual geometry, plan drawing, room arrivals, frame and caption visibility across seven screen sizes, numbered rows, Index clicks, featured shortcut, dynamic walk directory, walk URLs, print requests and forward/backward slideshow cycles |
| Walk checks | Missing hooks, wrong script order, shared Three.js revision, broken fallback assets, missing registrations, invalid area bounds |
| Human review | Scene fidelity, stable entry, lighting, control feel, device behavior and visual continuity |

The validator runs local project code in memory. Use a trusted checkout. It does not open the browser, change files or publish. Browser checks still matter.

The [validation workflow](../.github/workflows/validate.yml) runs strict validation and all Node tests, including the Worker request tests. It has read access only. Pull requests and manual runs of **Validate Photowalk** use it without publishing. The [deployment workflow](../.github/workflows/cloudflare.yml) calls the same checks on a push to `main` or a manual deployment. Both jobs check out the triggering commit. Only a successful validation on `main` lets the publish job enter the production environment. A failed, cancelled or skipped validation leaves production untouched.

Before deployment, the build checks the files in the final asset directory against the generated Worker routes, the universal robots exclusions and the bundled request handler. Each photographic file must reach the asset service for an ordinary visitor and return 403 for the test image crawler. Register new gallery photo packs in `galleryPhotoPacks` in [routes.mjs](../.github/cloudflare/routes.mjs). If you use another embedded image format, extend [the detector and its tests](../tests/photo-policy.test.mjs) too.

### Walk counters

Every walk needs a permanent area. The original six use 7–12 and The Keyhole uses 13. A new starter takes the next number. The generator updates the client, the Worker’s list of prints and the shared script revisions across the museum, Photo Index, walk directory, walk pages and starter. Commit these together. Never reuse a number or change it when moving a print. Studio gets its walk list and path endpoints from the Worker’s private report.

The analytics tests exercise the client with a local clock and a mock receiver. They cover direct and embedded visits, privacy settings, preloads, historical paths and future area numbers. Run `zsh test-local.sh --api` from the sibling `Studio/hosted` folder for the private report. Strict validation also flags an unfinished demonstration scene before release.

## Preview

Run `node scripts/preview.mjs` from the site root or double-click **Preview Museum.command** on a Mac. Open [the museum](http://127.0.0.1:4350/) in the Codex in-app browser. The preview serves only the public paths, supports video seeking and keeps visits out of analytics. Keep the process running during the walkthrough and stop it with Control-C.

To try wall colors for The Keyhole, double-click **Edit Keyhole.command** or run `node scripts/keyhole-editor.mjs`. Open the [local paint editor](http://127.0.0.1:4351/) in the Codex in-app browser. Use **Room view** and **At the print** to check a color, then **Show saved** to compare. **Save to local museum** writes only the wall color in `gallery/museum.js`. Reload the museum preview to see the saved choice.

Opening `index.html` directly from disk still supports the museum and eight walks. For Pantheon at Dawn it shows the photograph. Test its one 3D walk over HTTP or HTTPS.

For a room review, open [Half Dome](http://127.0.0.1:4350/#quiet), [In Passing](http://127.0.0.1:4350/#passing), [the R5](http://127.0.0.1:4350/#r5), [the Study](http://127.0.0.1:4350/#foyer), [The Moving City](http://127.0.0.1:4350/#city) or [Through the Frame](http://127.0.0.1:4350/#through) in a fresh tab. Use `#print=56` to check the widest print in both phone orientations.

- Enter the gallery, inspect the changed wall and title, and navigate via the map. Check the full still, actual size and both slideshow directions.
- Open a walk directly at `/3d/<slug>/` and by selecting its photograph again after approaching it. Museum visits already load on demand. Use `/?preload=off` for console timings of the second frame, blackout, 3D readiness and reveal. Confirm a stable reveal, return to the same viewpoint and a second entry.
- Exercise keyboard and touch movement, drag, zoom, still view, help, joystick, walking speed, Escape and motion off. Check portrait and landscape. For a shared player change, repeat on each migrated walk and check the custom entries separately.
- Compare with the approved print, inspect near surfaces, and look for clipping, blur or stuttering during movement. Record the device and any limitations. Avoid hiding failures by reducing image quality without review.

## Release only when requested

1. Check the intended branch, remote `nyolsson/photowalk` and diff. Include new assets, catalogue changes, generated files and shared scripts in the same change. Keep unrelated local edits separate. Never include Studio secrets or camera sources.
2. Review cache revisions on changed scripts. For shared walk scripts, update `versionScripts` in `scripts/catalog.mjs` and run `node scripts/catalog.mjs --write`. The `v` parameter on `gallery/museum.js` identifies a Studio edition. Preserve it for unrelated renderer changes, using `rev` to refresh the renderer. Coordinate a new edition when main layout or catalogue changes could invalidate an active private draft.
3. Recheck the exact revision to release. A merge or push to `main` and **Publish live** in Studio both trigger [production deployment](../.github/workflows/cloudflare.yml). Use only the requested path.
4. Check the validation and publish jobs in the same **Deploy Photowalk to Cloudflare** run for the intended commit. If publication fails, distinguish a deploy error from a later verification failure before retrying. Once the run succeeds, finish local cleanup and stop. Only check the live gallery if explicitly requested.
5. Record the released commit, changed prints and walks, checks, warnings and remaining work. A local preview alone does not establish a successful release.

## Coordinating Studio updates

The private editors are maintained separately. The desktop editor expects the repository and Studio folders side by side. Run `zsh test-local.sh --api` from the private `Studio/hosted` directory for the hosted mock test. It exercises preview, stale edits and mock publication. Run both editor checks after changing shared catalogue exports.

For the first rollout, pause publishing from older editors while the catalogue is introduced. Verify the repository version is live before switching the hosted editor to the matching bundle. Smoke-test a draft and preview without publishing. An older editor can change gallery files without updating the catalogue. Reconcile those edits before regenerating anything.
