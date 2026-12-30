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

## Nightly backup and Sunday recovery

The `recovery.yml` GitHub Actions workflow targets 02:17 India time daily. Saturday at 20:47 UTC starts the Sunday backup and then a second, independent restore job. The other six runs back up only. Check Actions for failures or missing days. Scheduling can be delayed and GitHub can disable scheduled jobs on inactive public repositories. A missed run can be made up with a fresh manual dispatch on main. Do not use the rerun button. The owner and first attempt are checked.

The existing 30 December 2026 base in the private originals bucket is required. Never expire the base or remove old packs. The backup reconstructs and verifies the prior bare mirror, fetches all current GitHub heads and tags into that isolated mirror, confirms the remote advertisement and records only added packs. It keeps a full set of ref names and IDs plus aggregate commit and object digests for each snapshot. A deletion on GitHub does not remove an old snapshot. Never use a working checkout for this.

The workflow lists every key in both the publications and private source buckets twice. It preserves version, original key, size, ETag, timestamp, storage class, HTTP and custom metadata. New or changed bytes are copied to the private recovery bucket and read back by SHA-256. Unchanged versions reuse verified chunks after a presence and length check. Private originals must reassemble to the expected SHA and match historical pointers. Required publication mappings and prior inventory coverage are checked. Each completed inventory is stored as compressed JSON lines. Each snapshot includes the index parts, cumulative Git pack list, previous snapshot key, base digest and recovery evidence. Snapshot keys sort newest first by inverted run ID. Only conditional creates are supported. There is no retention purge. Monitor growth and billing in R2.

The restore job starts on a fresh hosted runner. It accepts only the historical Git base and recovery bucket reads in its client. It rebuilds Git without fetching repository objects, runs full integrity and inventory checks, reconstructs every indexed key into an isolated directory and rehashes the outputs. It reads the pinned verifier scripts from GitHub. It does not publish files or recreate services. Only summary counts and a snapshot key appear in the Actions log. The temporary directory is removed and no archive is uploaded to Actions. This tests data recovery within the same Cloudflare account. It does not back up DNS, settings, credentials, unsaved local changes, external services, or changes between successful captures.

Use **Run workflow** on main with **both** for a fresh backup and complete rehearsal, **backup** for just a capture, or **restore** for the newest snapshot or an exact recorded snapshot key. **initialize** is reserved for first setup with the verified base and an empty recovery bucket. If a job fails, preserve every prior snapshot. Check the reported phase. For a missing source or interrupted upload, reconcile the version, original bytes and pointer, complete only verified missing chunks using the source owner’s normal upload process and recheck both inventories. Never delete the incomplete version, edit receipt data or lower the baseline to get a pass. For a Git race, wait for a stable remote and dispatch again.

The dedicated recovery Worker limits the signed runner identity to this reviewed workflow on main. It has no public bucket URLs, list or fetch operations for unauthenticated users. No ordinary media or build Worker is given backup access. Before changing any runner logic, review all four pinned script hashes in the workflow and pin the reviewed workflow SHA-256 in `recovery.mjs`. Test with `node --test tools/source_store/recovery.test.mjs` and `python3 -B -m unittest discover -s tools/tests -p 'test_recover*.py'`. Deploy only the dedicated `wrangler.recovery.jsonc` after the exact workflow is merged. If disabling the automation, disable its GitHub schedule and disconnect only the dedicated recovery service. Preserve all four buckets.

## Independent private Google Drive copy

`DriveBackup.gs` and `appsscript.json` belong to a private standalone Apps Script under the personal account. Only the owner should have access to the script or backup folder. The Google-hosted script requests per-file Drive access, identity, external requests and trigger scheduling. No Drive OAuth token or password is stored in GitHub or Cloudflare. Keep Drive desktop mirroring and offline pinning off for this folder.

Run `identify` first and confirm the account in Google. Use its single SHA-256 binding of the Google audience and subject as the private deployment variable BINDING_HASH for the dedicated `wrangler.drive.jsonc` service. Keep personal account details and identity values outside the repository. This service verifies Google signatures, issuer, expiry and the pinned identity before exposing the original Git bundle and the recovery vault for reads. It cannot change these objects through its HTTP interface and has no live publication or source bindings. Leave the existing recovery and website Workers unchanged.

Only after authorization, run `install` once. Check that one trigger exists. It checks for new snapshots in the 04:00 and 08:00 India time windows and resumes pending batches at ten-minute intervals. Manual `backup` is safe after an interruption. The stored file list is the checkpoint. Allow for daily execution quotas during the initial transfer. If a run fails, inspect the private execution history and resolve the reported condition. Do not delete old files or reduce verification thresholds. If a kit update changes file bytes, preserve the previous kit in its original folder and establish a new versioned destination.

A valid copy has all chunks, every snapshot including its media mapping, a recovery kit and a COMPLETE receipt written after Drive metadata and SHA-256 readback. Spot-check receipts against the separate GitHub run. Unreferenced chunks may also be retained. The check is a byte and metadata comparison. An isolated recovery using only those files is a separate exercise. See DRIVE-RECOVERY.txt. No DNS, account credentials or uncommitted local data are included. Keep the Google copy and the Cloudflare archive private. Neither is a substitute for the other.

Test with Node 24+ and Python 3.11+ from the repository root.

```
node --test tools/source_store/drive-export.test.mjs
python3 -B -m unittest discover -s tools/tests -p 'test_drive_restore.py'
```
