# Review Photowalk on your phone

Open [Pull requests](https://github.com/nyolsson/photowalk/pulls), choose the change and tap **Open phone preview** in the GitHub Actions comment. The preview is public. Anyone with the link can open it without signing in. Use only approved display exports.

1. Try the change on your phone. Check portrait and landscape, open a print and enter and leave a walk.
2. Read the Codex review under **Conversation** or **Files changed**. Codex may leave a thumbs up when it finds no issues. Ask for another pass with `@codex review` in a PR comment if needed.
3. Leave feedback on the PR. After another push, reopen the updated link and compare its commit with the newest commit on the PR. A new revision needs a fresh look.
4. Check the test results and unresolved comments. Merge only when ready to publish. Merging to `main` triggers production deployment. Closing without merging leaves production alone.

## For contributors

Use a short branch from the current `origin/main` in the same repository. Choose one prefix and a lowercase name containing only letters and numbers.

| Branch | Purpose |
| --- | --- |
| `feature/phonepreviews` | New work and creative experiments |
| `fix/menu` | Bug fixes |
| `optimizations/lighting` | Performance improvements |

Run the [project checks](validation.md), push just your topic branch and open a PR against `main`. Keep separate changes on separate branches. The [preview job](../.github/workflows/phonepreviews.yml) checks the link and maintains a single comment. [Validation](../.github/workflows/validate.yml) runs independently on the proposed merge. Review both. Forks do not get a hosted preview.

## How it works

The separate `phonepreviews` Worker reads public museum files for the PR's head commit from GitHub. An address looks like `https://phonepreviews.nyolsson.workers.dev/1/1234567890/`. The first number is the PR, the second part identifies the revision. New requests for a closed or superseded revision stop working after the two minute authorization cache expires. Already loaded content can stay on the device.

Use this to check layout and behavior. GitHub can be slower or temporarily rate limited. The preview skips production packaging, server changes, Studio and visitor counting. Test production build changes separately. Studio’s **Publish live** still publishes directly to main.

## Maintaining the preview service

Only changes to the preview Worker or its shared modules need a separate service update. Review the code first in a trusted checkout. From the repository root, install the existing locked Cloudflare dependencies in a temporary directory with a copy of the two package files from `.github/cloudflare`. Make that directory's `node_modules` available at `.github/node_modules` and add its `.bin` to PATH. Then run

```sh
cd .github/phonepreviews
node build.mjs
cf deploy --prebuilt --dry-run
```

Confirm the generated config names only `phonepreviews` and has no production bindings. For an authorized preview service update, run `cf deploy --prebuilt` from that same directory. Never use the production deployment environment for previews.
