// Read-only local comparison. A match says nothing about remote delivery or routing.
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {isDeepStrictEqual, promisify} from 'node:util';
import {plan} from './media.mjs';

export function comparePublication(manifest, candidates, regularFileBytes) {
  assert(Object.keys(manifest).length, 'Empty reviewed manifest');
  assert(Number.isSafeInteger(regularFileBytes) && regularFileBytes > 0, 'Invalid publication size');
  const classes = {};
  for (const name of ['matched', 'added', 'changed', 'missing']) {
    classes[name] = {paths: [], manifestBytes: 0, publicationBytes: 0};
  }
  const paths = new Set([...Object.keys(manifest), ...Object.keys(candidates)]);
  for (const path of [...paths].sort()) {
    const before = manifest[path], now = candidates[path];
    const group = !Object.hasOwn(manifest, path) ? classes.added
      : !Object.hasOwn(candidates, path) ? classes.missing
      : isDeepStrictEqual(before, now) ? classes.matched : classes.changed;
    group.paths.push(path);
    for (const [key, files] of [['manifestBytes', manifest], ['publicationBytes', candidates]]) {
      if (!Object.hasOwn(files, path)) continue;
      const bytes = files[path]?.bytes;
      assert(Number.isSafeInteger(bytes) && bytes > 0, 'Invalid byte count for ' + path);
      group[key] += bytes;
    }
  }
  const candidateBytes = Object.values(classes).reduce((sum, group) => sum + group.publicationBytes, 0);
  assert(candidateBytes <= regularFileBytes, 'Candidates exceed publication size');
  return {
    manifestMatches: classes.changed.paths.length === 0 && classes.missing.paths.length === 0,
    regularFileBytes,
    // Pages stores a file per path, even when several paths map to one R2 key.
    estimatedOriginOnlyBytes: regularFileBytes - classes.matched.publicationBytes,
    ...classes
  };
}

async function main(directory) {
  const base = directory ? pathToFileURL(resolve(directory) + sep) : new URL('../../dist-publish/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', import.meta.url), 'utf8'));
  // Count the entire publication, including HTML, hidden files and legacy aliases.
  const checker = fileURLToPath(new URL('../../../../tools/check_pages_payload.py', import.meta.url));
  const {stdout} = await promisify(execFile)('python3', ['-B', checker, fileURLToPath(base)]);
  const {regular_file_bytes} = JSON.parse(stdout);
  const report = comparePublication(manifest, await plan(base), regular_file_bytes);
  console.log(JSON.stringify(report, null, 2));
  if (!report.manifestMatches) process.exitCode = 1;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  assert(process.argv.length <= 3, 'Usage: node tools/r2/readiness.mjs [publication-directory]');
  await main(process.argv[2]);
}
