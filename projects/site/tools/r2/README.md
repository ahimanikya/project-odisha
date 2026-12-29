# Keeping Project Odisha book and media links stable

The public address stays on https://projectodisha.org. GitHub Pages continues to publish every asset. The checked-in Worker configuration has no routes, preview URLs or workers.dev endpoint. Deploying this configuration onto a live routed Worker could remove its routes. Check the current service first.

## Prepare and verify

From projects/site, use a fully checked dist-publish build matching the live release. Keep the checkout stable throughout the upload. Run the following commands in order.

1. Run `node --test tests/r2-*.test.mjs`. Run `node tools/r2/media.mjs plan` only when deliberately preparing a new manifest. Review its diff for unexpected additions, replacements and missing editions. Only public archive and character PDFs, character PNGs and weekly PNG or WebP posters are candidates. Legacy PNG aliases containing other formats stay on Pages.
2. Run `node tools/r2/media.mjs check`. This matches the local publication to the reviewed manifest. Run `node tools/r2/media.mjs verify-origin` before the first upload. It checks every live path, status, media type, byte count and digest, plus partial PDF downloads. Stop if any check fails.
3. With R2 Standard active, check `wrangler whoami` and `wrangler r2 bucket list`. Use the confirmed account in CLOUDFLARE_ACCOUNT_ID. Keep credentials outside the repository. Create the dedicated private bucket once with `wrangler r2 bucket create project-odisha-publications-v1`. Leave public bucket access off. Check ownership before reusing any bucket or Worker. Use WRANGLER_BIN for a non-default Wrangler executable.
4. Run `node tools/r2/media.mjs upload`. It checks all public URLs before writing, uploads each distinct SHA-256 object once per run and reads the full contents back. Run `node tools/r2/media.mjs verify-bucket` independently. After interruption, set R2_RECHECK_FIRST to the number of leading distinct objects already uploaded in the same reviewed manifest. They are fully read back instead of written again. A missing or mismatched object stops the run. Keep existing versions. Never upload source folders, drafts, records or account data.
5. Run `wrangler deploy --dry-run --config tools/r2/wrangler.jsonc`. After bucket verification, an initial deployment to an unused Worker name can use the same command without --dry-run. This alone sends no traffic to R2.

## Recheck the existing batch as the website grows

Run `node tools/r2/readiness.mjs` from projects/site after the full publication build. An optional directory argument selects a different complete build. The report reads the current publication and the exact manifest that the staged Worker imports. It lists additions, changes, missing files and matches. It subtracts only the matched paths from the total when estimating a smaller Pages release. It does not remove files, prove live routing or bypass the Pages size check. The full build must still fit the existing limit.

The read-only commands `verify-origin`, `verify-bucket` and `verify-route` now verify the reviewed subset even if more posters have been published. Missing or changed originals stop verification. The strict `check` and `upload` commands still require an exact plan. Never regenerate the manifest just to clear an error. Verify unlisted additions separately against Pages during and after a trial.

## Switch and roll back

A [Worker route](https://developers.cloudflare.com/workers/configuration/routing/routes/) requires a proxied DNS record in an active Cloudflare zone. Before changing DNS, reconcile the full authoritative record set including mail, verification records and DNSSEC, confirm the existing Pages custom domain and certificates, review other routes and get approval for the switch. Preserve HTTPS to the origin with Full (strict) and leave image transformations off.

Use routes over the Pages origin for https://projectodisha.org/archive/*, https://projectodisha.org/characters/* and https://projectodisha.org/images/weekly/*. Keep routes in the deployed configuration. Avoid a Worker Custom Domain, which would replace the fallback origin. Only the exact listed paths use R2. Other requests, missing objects and mismatched metadata pass through to Pages.

Run `node tools/r2/media.mjs verify-route` and check representative readers, downloads and unlisted pages after routing. It requires a matching SHA-256 ETag in addition to the public checks. Keep Pages copies during the trial. Disable the routes to restore direct origin delivery if any check fails.

For later changes, remove changing paths from routing before updating the origin so older objects cannot mask newer releases. Verify the updated public bytes, update the manifest, upload and recheck before serving the new versions. Keep all old objects. This tool does not remove files from Pages or automatically update on publication. A separate release to reduce the Pages payload needs verified alternate delivery, a tested restoration path and release checks for every affected URL.


## Project Odisha release sequence

1. Recheck the registrar record list, parent DS, assigned nameservers, DNS-only settings and origin certificate. Keep the original records and rollback targets available. Only switch delegation with explicit permission. Keep GoDaddy as registrar and leave every destination pointing to the same service.
2. Verify the new delegation at independent resolvers. Check the home page, www redirect, archive, store and mail-related records. Keep everything DNS-only until the zone and edge certificate are active. Allow for cached GoDaddy answers. See [Cloudflare setup](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) and [certificate timing](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/).
3. After authorization for the HTTPS proxy and media trial, use Full (strict). Only proxy the apex web host. Keep www, archive and store subdomains DNS-only. Check that the apex archive directory and the separate archive subdomain both work. Confirm the Worker version and route ownership. Keep the complete Pages site available while testing the three routes above. Check the current [Worker allowance](https://developers.cloudflare.com/workers/platform/limits/) and origin certificate renewal before relying on this path.
4. Test all listed URLs and PDF range requests, the latest unlisted posters, representative readers, and fallback on a controlled rehearsal. A failed trial can revert to the intact Pages origin. Reverting nameservers requires first confirming the former provider still serves a complete zone with compatible DNSSEC settings.
5. Only after these checks, test a separate smaller publication artifact and its full restoration. Keep source files and version history. Preserve a tested full-size rollback release within the Pages limit and a durable fallback before growth makes full restoration impossible. After exclusions, restore and verify the complete origin before disabling the routes. A route bypass alone would leave excluded URLs unavailable.
