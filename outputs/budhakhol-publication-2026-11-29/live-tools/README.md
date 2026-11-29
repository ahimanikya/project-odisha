# Budhakhol live delivery checks

Prepared helpers only. No live request, deployment verification, measurement run or visual approval has been performed by this handoff.

`verify-live.py` is an independent APFS-cloned adaptation of the prior Sikharchandi helper. It uses the current Budhakhol contract and local verifier schema, not old evidence. Only five public routes are fetched: Budhakhol, Hills, Destinations, Explore and Jhulana. Captured images are the actual new photograph and its two responsive variants plus the affected Hindola painting and any additional images actually present in the affected painting article. Related-reading images on Budhakhol are preserved through HTML checks; their bytes are outside the bounded fetch scope.

Before network access it requires merged-PR and successful deployment evidence matching the full expected commit and run ID, exact committed contract/source blobs in the local Git object database, all13 matching build stages, local artifact PASS, exact selected photograph/original and local Hindola candidate hashes. The coordinator must independently authenticate the fresh GitHub evidence; supplied JSON cannot establish its own authenticity.

After actual deployment succeeds, run from repository root, with installed Node25 on PATH:

```sh
python3 outputs/budhakhol-publication-2026-11-29/live-tools/verify-live.py \
  --expected-merge FULL_40_CHARACTER_MERGE_SHA \
  --deployment-run ACTUAL_RUN_ID \
  --deployment-evidence /absolute/path/to/fresh-deployment.json \
  --merge-evidence /absolute/path/to/fresh-merged-pr.json
```

The deployment JSON must provide `status: completed`, `conclusion: success`, `databaseId` (or `id`) and `headSha` (or `head_sha`). The PR JSON must provide `state: MERGED`, `mergeCommit.oid` and `mergedAt`. The helper retains response bodies and allowlisted HTTP metadata in a new timestamped `live-tools/captures/` directory. It writes that run's `report.json` and the convenience `live-tools/live-verification.json`. Failed captures retain their actual failure. No cookies, authentication headers or personal network headers are saved.

The helper requires four citation markers, two notes and four distinct valid return anchors; reviewed paragraphs, exact source links, byline, credit, ©eight authors, reading paths, sharing geometry and three source-bound preview credits. Matching the credit caption as well as source URL distinguishes the Budhakhol credit from Kalinga Ghati, which cites the same paper.

Raw pages, scoped fragments and unified diffs remain intact. Text-node sequences and links are exact. A separate classification attempts only responsive URL replacements actually observed in corresponding image elements. Unknown changes stay review-required. Analytics scripts are listed from raw pages, never removed to manufacture equality. Byte differences receive no assumed encoding cause. `CAPTURE_MATCH` means this bounded capture matched, not that the release is complete.

Then run the separate, offline measurement on the timestamped report:

```sh
node outputs/budhakhol-publication-2026-11-29/live-tools/measure-images.mjs \
  /absolute/path/to/live-tools/captures/RUN/report.json
```

Measurement validates five successful unique routes, both required image bases, bounded actual pairs and stable hashes. It decodes actual live/local geometry, reports RGB statistics only for compatible geometry, records embedded metadata hashes and writes full-frame contact sheets with local on the left and live on the right. These are new viewing aids, not replacement evidence. Raw captures are not changed. The measurement status remains `MEASURED_REVIEW_REQUIRED`; root and the independent reviewer must view actual differing images and inspect detail as needed. Pixel identity is reported only after exact decoded byte comparison.

Preparation checks: Python AST parse and Node syntax checks passed. The helpers were not executed against live URLs; no new test suite or build was started. Their files are outside frozen public source and shared records. Actual package-capacity, protected preparations, full export exclusions and browser behavior remain covered by the root's separately run local/release workflow; five HTTP pages are not an exhaustive private-content scan.
