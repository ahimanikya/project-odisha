# Keeping Project Odisha book and media links stable

The public address stays on https://projectodisha.org. Approved releases default to `verified-r2`. Each checks all 81 pinned URLs before staging a smaller Pages upload. The explicit `full-pages` recovery option retains every asset in the uploaded site when the complete build fits. The private R2 bucket holds the originals for those paths. Keep the default configuration `wrangler.jsonc` unrouted. The live Worker uses `wrangler.trial.jsonc` with three HTTPS routes and the same private binding. Neither exposes a workers.dev endpoint. Deploying the unrouted configuration onto a live routed Worker can remove its routes. Check the current service first.

## Prepare and verify a new installation

From projects/site, use a fully checked dist-publish build matching the live release. Keep the checkout stable throughout the upload. Run the following commands in order.

1. Run `node --test tests/r2-*.test.mjs`. Run `node tools/r2/media.mjs plan` only when deliberately preparing a new manifest. Review its diff for unexpected additions, replacements and missing editions. Only public archive and character PDFs, character PNGs and weekly PNG or WebP posters are candidates. Legacy PNG aliases containing other formats stay on Pages.
2. Run `node tools/r2/media.mjs check`. This matches the local publication to the reviewed manifest. Run `node tools/r2/media.mjs verify-origin` before the first upload. It checks every live path, status, media type, byte count and digest, plus partial PDF downloads. Stop if any check fails.
3. With R2 Standard active, check `wrangler whoami` and `wrangler r2 bucket list`. Use the confirmed account in CLOUDFLARE_ACCOUNT_ID. Keep credentials outside the repository. Create the dedicated private bucket once with `wrangler r2 bucket create project-odisha-publications-v1`. Leave public bucket access off. Check ownership before reusing any bucket or Worker. Use WRANGLER_BIN for a non-default Wrangler executable.
4. Run `node tools/r2/media.mjs upload`. It checks all public URLs before writing, uploads each distinct SHA-256 object once per run and reads the full contents back. Run `node tools/r2/media.mjs verify-bucket` independently. After interruption, set R2_RECHECK_FIRST to the number of leading distinct objects already uploaded in the same reviewed manifest. They are fully read back instead of written again. A missing or mismatched object stops the run. Keep existing versions. Never upload source folders, drafts, records or account data.
5. Run `wrangler deploy --dry-run --config tools/r2/wrangler.jsonc`. After bucket verification, an initial deployment to an unused Worker name can use the same command without --dry-run. This alone sends no traffic to R2.

## Recheck the existing batch as the website grows

Run `node tools/r2/readiness.mjs` from projects/site after the full publication build. An optional directory argument selects a different complete build. The report reads the current publication and the exact manifest that the staged Worker imports. It lists additions, changes, missing files and matches. It subtracts only the matched paths from the total when estimating a smaller Pages release. It does not remove files, prove live routing or bypass the Pages size check. The full-pages upload must fit the existing limit. Only the intermediate build can include the extra bytes of the exact R2 batch.

The read-only commands `verify-origin`, `verify-bucket` and `verify-route` now verify the reviewed subset even if more posters have been published. Missing or changed originals stop verification. The strict `check` and `upload` commands still require an exact plan. Never regenerate the manifest just to clear an error. Verify unlisted additions separately against Pages during and after a trial.

## Switch and roll back

A [Worker route](https://developers.cloudflare.com/workers/configuration/routing/routes/) requires a proxied DNS record in an active Cloudflare zone. Before changing DNS, reconcile the full authoritative record set including mail, verification records and DNSSEC, confirm the existing Pages custom domain and certificates, review other routes and get approval for the switch. Preserve HTTPS to the origin with Full (strict) and leave image transformations off.

Use routes over the Pages origin for https://projectodisha.org/archive/*, https://projectodisha.org/characters/* and https://projectodisha.org/images/weekly/*. Keep routes in the deployed configuration. Avoid a Worker Custom Domain, which would replace the fallback origin. Only the exact listed paths use R2. Other requests, missing objects and mismatched metadata pass through to Pages.

Run `node tools/r2/media.mjs verify-route` and check representative readers, downloads and unlisted pages after routing. It requires a matching SHA-256 ETag in addition to the public checks. Keep Pages copies during the trial. Only disable routes during a failed trial if the complete origin is still verified. After exclusions, restore the complete origin first. Check each original directly against the GitHub Pages origin with the production hostname and certificate validation. An ordinary public request can still hit the Worker and mask a missing origin file.

## Operating the live site

Only the 81 reviewed paths are served by the Worker. A new poster remains on Pages until it is added through a separate reviewed migration. Keep the pinned originals and their history. Keep the live routes active while those files are absent from Pages. A missing or mismatched object goes to the origin, which cannot supply excluded files. Monitor delivery errors, account usage and origin certificate renewal.

To replace a pinned file, keep its existing object accessible while preparing the next version. Restore the affected URL at the origin and verify its bytes directly before removing it from the routing manifest. Coordinate the build checks, staged selection and manifest with that change. Never deploy an unrouted configuration to update media. Rehearse any change to the pinned batch and verify every affected address again.

## Project Odisha release sequence

1. Recheck the registrar record list, parent DS, assigned nameservers, DNS-only settings and origin certificate. Keep the original records and rollback targets available. Only switch delegation with explicit permission. Keep GoDaddy as registrar and leave every destination pointing to the same service.
2. Verify the new delegation at independent resolvers. Check the home page, www redirect, archive, store and mail-related records. Keep everything DNS-only until the zone and edge certificate are active. Allow for cached GoDaddy answers. See [Cloudflare setup](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) and [certificate timing](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/).
3. After authorization for the HTTPS proxy and media trial, use Full (strict). Only proxy the apex web host. Keep www, archive and store subdomains DNS-only. Check that the apex archive directory and the separate archive subdomain both work. Confirm the Worker version and route ownership. Keep the complete Pages site available while testing the three routes above. Check the current [Worker allowance](https://developers.cloudflare.com/workers/platform/limits/) and origin certificate renewal before relying on this path.
4. Test all listed URLs and PDF range requests, the latest unlisted posters, representative readers, and fallback on a controlled rehearsal. A failed trial can revert to the intact Pages origin. Reverting nameservers requires first confirming the former provider still serves a complete zone with compatible DNSSEC settings.
5. Rehearse a smaller artifact and restoration offline. Only release it after the live checks pass. Keep source files and version history. Preserve a tested full-size rollback release within the Pages limit and a durable fallback before growth makes full restoration impossible. After exclusions, restore and verify the complete origin before disabling the routes. A route bypass alone would leave excluded URLs unavailable.


## Release controls and restoration

Run the following from projects/site. The full build, coastal checks and disclosure checks still apply.

- `npm run build:publication -- --r2-intermediate` keeps all media in dist-publish. It allows an extra 521,213,974 bytes solely for the pinned 81 paths. The single HTML limit stays in force.
- `node tools/r2/stage-pages.mjs --rehearse` works in a fresh temporary directory. It checks the exact file partition and reassembles it, comparing file counts, sizes and media digests. On the Mac the approved storage-sharing helper is mandatory. Only hosted GitHub Linux runners opt into full copies.
- In a fresh release checkout, `node tools/r2/media.mjs verify-route` must succeed before `node tools/r2/stage-pages.mjs`. The latter creates dist-pages and dist-r2-held as new siblings and leaves dist-publish intact. The Pages checker must accept dist-pages before upload. Never upload the held directory.
- The release workflow defaults to `verified-r2` even if the caller omits delivery. Founder approval and the main-branch check still apply. For a fresh installation, explicitly select `full-pages` until routing is verified. Check all listed media, unlisted posters and readers again after deployment. A route check failure blocks the smaller upload.
- For rollback, use `full-pages` from the approved revision and verify direct origin delivery before changing the routes. If growth has made that too large, `restore-dec29` pins the complete release from run 52436115177. This emergency option takes later site updates offline and needs explicit approval. It never rewrites repository history. Keep the media service active until direct-origin checks pass. Refresh the fallback plan as the site grows.
