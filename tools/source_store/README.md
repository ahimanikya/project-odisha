# Project Odisha repository storage

The public site, source assets and Git history use separate storage. Public URL delivery remains under `projects/site/tools/r2`. The private archive contains the GitHub branch and tag snapshot. The private source bucket holds future large binary versions. Never bind the history bucket to the website or to the build reader.

## Adding a large original

Use a regular `git add` followed by a normal staged commit. The local pre-commit hook stores new or changed eligible media, office documents, fonts and archives of at least 5 MiB in private R2 in 16 MiB chunks. See `assets.py` for the extension list. Existing historical blobs listed in `existing-blobs.txt` remain ordinary Git data. Use a fresh filename for a new public edition. Keep all earlier addresses and files.

Only after readback and SHA-256 verification does the hook replace the staged binary with a small version pointer. The full working file stays in place. A failed upload stops the commit and leaves the original staged bytes in Git. Avoid path-limited commits and `--no-verify`. Large new unconverted files fail the hosted review. Ordinary Git staging can still create loose local blobs. The archive process never prunes them. Keep generated previews and intermediate renders outside Git. Retain cited, published and historical evidence.

The source reader accepts short-lived GitHub Actions identities for the two approved workflows, has no write or listing interface, and has no access to the history bucket. Hosted review and publication check the helper checksum, restore pointers in the disposable build and verify the original file digest before building. Reads require the founder actor, repository identity, hosted runner, correct event, ref and verified workflow digest. Other contributors can run ordinary checks but cannot hydrate protected files. Update the pinned workflow digests and redeploy the reader when either workflow changes. The versioned website release and approval process remains separate. The website's current individual upload limit still applies.

## Local installation and recovery

The Mac integration is installed once per shared clone. It uses a pinned copy under the common Git directory and local clean and smudge filters. Existing hook and attributes files must be reviewed before adding a second integration. The installer refuses to replace them. Future versions of the helper require review, refreshed workflow checksums and a deliberate local update.

On a new Mac clone with the Project Odisha clone helper and an authenticated Wrangler, export `WRANGLER_BIN` as the absolute path to Wrangler, then run `python3 -B tools/source_store/install.py` from a trusted commit. Confirm the configured paths and inspect `git status`. An unconfigured clone or GitHub raw file view shows pointers for externalized originals. To read an existing pointer after installation, use `git cat-file --filters HEAD:path/to/file` with output redirected to a **new** destination on a volume with room. Use shell no-clobber and verify length and SHA-256 against the pointer before using it. Never redirect onto an existing original. No automated action should replace a local working file without checking it first. New checkouts use the smudge filter for private originals. Historical Git commits remain readable through their existing Git objects.

## Git snapshot recovery

The versioned archive is a standard complete Git bundle split into individually checked chunks. The receipt contains the immutable manifest key, manifest digest, total byte count and complete SHA-256. It covers the GitHub branch and tag tips captured at the recorded time and their reachable Git objects. Uncommitted work, local-only branches, ignored files, GitHub issues and repository settings are outside that snapshot. Future R2 pointers still require their private source bucket.

On a separate volume with space for the bundle and a fresh mirror, use the matching receipt and authenticated Wrangler. Select previously unused paths. Stop on errors, including shell redirection failure.

```sh
set -eu
set -C
python3 tools/private_bundle.py read "$MANIFEST_KEY" "$MANIFEST_SHA256" > "$NEW_BUNDLE"
shasum -a 256 "$NEW_BUNDLE"
```

Check the digest against the stored receipt. Then run the following from an existing Git repository. Compare all head and tag object IDs with the snapshot. Never push a restored mirror over the working repository.

```sh
git bundle verify "$NEW_BUNDLE"
git bundle list-heads "$NEW_BUNDLE"
git clone --mirror "$NEW_BUNDLE" "$NEW_MIRROR"
git -C "$NEW_MIRROR" fsck --full
git -C "$NEW_MIRROR" for-each-ref --format='%(objectname) %(refname)' refs/heads refs/tags
```

For a newly authorized snapshot, fetch GitHub heads and tags into a **new** `refs/pod-snapshots/<timestamp>/heads/` and `tags/` namespace. Confirm the reference counts and main tip before running `python3 tools/private_bundle.py archive <timestamp> <new-receipt-file>`. Budget for a full history copy each time. Avoid unbounded automatic snapshots. Do not remove or expire any version.

## Growth checks

The repository monitor runs on pushes to main, Mondays at 02:17 UTC and manual dispatch. It records size and change in the GitHub Actions summary. It warns at 100,000 KB of growth or 4,500,000 KB total and flags the monitoring run as failed at 5,000,000 KB. These are project thresholds. The monitor does not block publishing or remove files. Check GitHub, the three R2 buckets and local disk use separately.

## Hosted archive rehearsal

The manual `restore-archive.yml` job checks the 30 December 2026 snapshot on a fresh GitHub-hosted Ubuntu runner. It downloads two pinned verification scripts without checking out the repository. It has no permissions to push, change the website or upload an Actions artifact. The runner needs at least twice the bundle size plus 2 GiB free. The original capture contains the branch and tag history on GitHub at that time. It excludes later commits, external R2 originals, GitHub settings and local-only files.

For an authorized rehearsal, confirm the exact main commit and both script digests before dispatch. Confirm no other rehearsal is active and the temporary service name and route are unused. Test the helper and install the pinned dependencies in this directory. Dispatch the manual workflow on main as the founder. Confirm the run ID, head SHA, event and first attempt from GitHub before provisioning access.

Use the dedicated temporary `wrangler.restore.jsonc` configuration only. Set the Worker variables RUN_ID, REVISION and EXPIRES to the approved run number, full commit SHA and a near-term Unix timestamp within the job window. The reader validates GitHub identity and serves only the designated archive. It has no listing or upload operations. The runner waits briefly for this setup and rejects unsigned, corrupted, incomplete and unexpected data. Never connect the archive to the ordinary source reader or public media service.

When the run ends, remove the temporary restore Worker and route. Confirm the ordinary site remains available, the private bucket has no public domain and all archived objects remain. Compare the aggregate result with the original snapshot. Keep the run link and receipt. Do not publish a restored bundle or mirror. A rerun requires a new dispatch and new temporary authorization.
