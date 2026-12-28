# Keeping Project Odisha book and media links stable

The public address stays on https://projectodisha.org. GitHub Pages continues to publish every asset. The checked-in Worker configuration has no routes, preview URLs or workers.dev endpoint. Deploying this configuration onto a live routed Worker could remove its routes. Check the current service first.

## Prepare and verify

From projects/site, use a fully checked dist-publish build matching the live release. Keep the checkout stable throughout the upload. Run the following commands in order.

1. Run `node --test tests/r2-*.test.mjs`. Run `node tools/r2/media.mjs plan` only when deliberately preparing a new manifest. Review its diff for unexpected additions, replacements and missing editions. Only public archive and character PDFs, character PNGs and weekly PNG or WebP posters are candidates. Legacy PNG aliases containing other formats stay on Pages.
2. Run `node tools/r2/media.mjs check`. This matches the local publication to the reviewed manifest. Run `node tools/r2/media.mjs verify-origin` before the first upload. It checks every live path, status, media type, byte count and digest, plus partial PDF downloads. Stop if any check fails.
3. With R2 Standard active, check `wrangler whoami` and `wrangler r2 bucket list`. Use the confirmed account in CLOUDFLARE_ACCOUNT_ID. Keep credentials outside the repository. Create the dedicated private bucket once with `wrangler r2 bucket create project-odisha-publications-v1`. Leave public bucket access off. Check ownership before reusing any bucket or Worker. Use WRANGLER_BIN for a non-default Wrangler executable.
4. Run `node tools/r2/media.mjs upload`. It checks all public URLs before writing, uploads each distinct SHA-256 object once per run and reads the full contents back. Run `node tools/r2/media.mjs verify-bucket` independently. After interruption, set R2_RECHECK_FIRST to the number of leading distinct objects already uploaded in the same reviewed manifest. They are fully read back instead of written again. A missing or mismatched object stops the run. Keep existing versions. Never upload source folders, drafts, records or account data.
5. Run `wrangler deploy --dry-run --config tools/r2/wrangler.jsonc`. After bucket verification, an initial deployment to an unused Worker name can use the same command without --dry-run. This alone sends no traffic to R2.

## Switch and roll back

A [Worker route](https://developers.cloudflare.com/workers/configuration/routing/routes/) requires a proxied DNS record in an active Cloudflare zone. Before changing DNS, reconcile the full authoritative record set including mail, verification records and DNSSEC, confirm the existing Pages custom domain and certificates, review other routes and get approval for the switch. Preserve HTTPS to the origin with Full (strict) and leave image transformations off.

Use routes over the Pages origin for https://projectodisha.org/archive/*, https://projectodisha.org/characters/* and https://projectodisha.org/images/weekly/*. Keep routes in the deployed configuration. Avoid a Worker Custom Domain, which would replace the fallback origin. Only the exact listed paths use R2. Other requests, missing objects and mismatched metadata pass through to Pages.

Run `node tools/r2/media.mjs verify-route` and check representative readers, downloads and unlisted pages after routing. It requires a matching SHA-256 ETag in addition to the public checks. Keep Pages copies during the trial. Disable the routes to restore direct origin delivery if any check fails.

For later changes, remove changing paths from routing before updating the origin so older objects cannot mask newer releases. Verify the updated public bytes, update the manifest, upload and recheck before serving the new versions. Keep all old objects. This tool does not remove files from Pages or automatically update on publication. A separate release to reduce the Pages payload needs verified alternate delivery, a tested restoration path and release checks for every affected URL.
