# Live helper review and release binding

Final helper: `verify-live.py`, SHA256 `feb57e2367470233e13e9a763760019da8effccb6a2e89ac00a05f07014a6d1b`. Main execution and all live HTTP requests remain unperformed. This is implementation evidence, not publication or delivery approval.

## Corrected independent-review finding

The earlier helper checked consistent supplied merge/deployment JSON but did not establish that the successful commit contained the reviewed inputs. `verify_merge_tree()` now runs before the first network request and requires:

- An exact full40-character commit object, resolving without Git replacement objects.
- The canonical repository-relative contract path as a regular file in that commit, with byte-for-byte identity to the current reviewed contract.
- Every frozen source path as a regular committed file with the contract’s exact SHA256. Missing paths, different source blobs, symlinks, path traversal and non-commit objects fail.

The report records commit/tree IDs, contract blob/hash and every source blob/hash/size. Parent independently authenticates fresh GitHub merge/deployment JSON and fetches the intended commit; supplied JSON and local Git consistency do not independently prove remote evidence authenticity. Existing successful-deployment/run/head and actual merged-PR gates remain in force. No contract or public source was changed.

## Other retained safeguards

Five exact routes only: Sikharchandi, Hills, Destinations, Explore and Ashta Nayika. Timestamped raw HTML, metadata allowlist, extracted local/live fragments and raw diffs remain. Exact parsed text-node sequences and ordered links are compared separately from raw equality; observed responsive URLs and analytics are never silently removed or accepted. Actual Sharp decoding and pixel/metadata differences cover scoped image pairs. Related-reading URL differences outside that image scope remain explicitly unmeasured and review-required. Additional painting images are derived from the actual page, currently zero; no unrelated Radha asset is requested. Chakulia is public and has no obsolete exclusion.

## Actual bounded checks

Python syntax passed. Existing tracked HEAD/AGENTS.md produced a valid regular-file commit/blob proof. Five negative probes rejected: wrong source hash, missing committed source, non-commit object, parent-path traversal, and the current as-yet-uncommitted release contract. These tests used read-only Git object access and did not run the main helper or write live-verification.json. All 23 frozen source inputs remained exact after the fix.

Invocation after actual publication: `python3 verify-live.py --expected-merge FULL40 --deployment-run RUN --deployment-evidence deployment.json --merge-evidence publication-merge.json`, with installed Node25 on PATH. Independent Drishti review is requested before use.
