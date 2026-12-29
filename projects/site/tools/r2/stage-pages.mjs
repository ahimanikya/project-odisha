// This stages a local artifact only. A separate release gate must verify live R2 delivery.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat, mkdir, mkdtemp, readdir, readFile, rename, rm} from 'node:fs/promises';
import {join, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {copyPublicationTree} from '../storage-copy.mjs';
import {plan, reviewedItems} from './media.mjs';

const site = fileURLToPath(new URL('../../', import.meta.url));
const source = join(site, 'dist-publish');
const manifestPath = fileURLToPath(new URL('manifest.json', import.meta.url));
// A new manifest requires a deliberate change to the staged set after route review.
const trialDigest = 'fc435fe77f9eca5e5348431a258ab2b0893164569b8800b4ae641a7937b4a9e9';
export const pagesLimit = 1_000_000_000;
export const trialBytes = 521_213_974;

function pinned(rawManifest) {
  assert.equal(createHash('sha256').update(rawManifest).digest('hex'), trialDigest, 'Unexpected trial manifest');
  return JSON.parse(rawManifest);
}

export function selection(files, rawManifest) {
  const entries = reviewedItems(files, pinned(rawManifest), 'verify-route');
  assert.equal(entries.length, 81, 'Incomplete trial manifest');
  assert.equal(entries.reduce((total, [, file]) => total + file.bytes, 0), trialBytes, 'Unexpected trial size');
  return entries;
}

// A path match is provisional. Only verified bytes can leave the final Pages budget.
export function preflightSizes(sizes, rawManifest, isAutomaticPath) {
  const fixed = pinned(rawManifest);
  return new Map([...sizes].filter(([path]) => path.endsWith('.html') ||
    (!Object.hasOwn(fixed, '/' + path) && !isAutomaticPath('/' + path))));
}

export function releaseEntries(files, frozen, automatic, proof) {
  const entries = selection(files, frozen);
  if (proof !== undefined) assert.deepEqual(proof, automatic, 'R2 verification proof differs from automatic media');
  const fixed = new Set(entries.map(([path]) => path));
  for (const [path, file] of Object.entries(automatic)) {
    assert(!fixed.has(path), 'Automatic media overlaps pinned media: ' + path);
    assert(path.startsWith('/') && !path.includes('\\') && !path.endsWith('.html')
      && path.slice(1).split('/').every(part => part && part !== '.' && part !== '..'), 'Invalid media path: ' + path);
    assert(Number.isSafeInteger(file.bytes) && file.bytes > 0, 'Invalid media size: ' + path);
    entries.push([path, file]);
  }
  return entries;
}

export function hostedCopy(platform, env) {
  return platform === 'linux' && env.CI === 'true' && env.GITHUB_ACTIONS === 'true'
    && env.RUNNER_ENVIRONMENT === 'github-hosted';
}

async function absent(path) {
  try {
    await lstat(path);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  throw Error('Destination already exists: ' + path);
}

async function regular(path) {
  const stat = await lstat(path);
  assert(stat.isFile() && stat.nlink === 1, 'Expected an independent regular file: ' + path);
  return stat.size;
}

// Validate the entire publication, including files outside the media plan.
async function inventory(root) {
  const sizes = new Map();
  async function walk(dir, prefix) {
    assert((await lstat(dir)).isDirectory(), 'Expected a real directory: ' + dir);
    for (const entry of await readdir(dir, {withFileTypes: true})) {
      const path = join(dir, entry.name), relative = prefix + '/' + entry.name;
      if (entry.isDirectory()) await walk(path, relative);
      else sizes.set(relative, await regular(path));
    }
  }
  await walk(root, '');
  return sizes;
}

function totals(sizes) {
  return {files: sizes.size, bytes: [...sizes.values()].reduce((a, b) => a + b, 0)};
}

async function inspectIntermediate(root) {
  const complete = await inventory(root);
  assert(complete.get('/index.html') > 0, 'Missing root index');
  return complete;
}

export async function measureIntermediate(root = source) {
  const path = resolve(root instanceof URL ? fileURLToPath(root) : root);
  return totals(await inspectIntermediate(path));
}

export function checkIntermediate(complete, entries) {
  const expectedPages = new Map(complete);
  const expectedHeld = new Map();
  for (const [path, file] of entries) {
    assert.equal(expectedPages.get(path), file.bytes, 'Unexpected original size: ' + path);
    expectedPages.delete(path);
    expectedHeld.set(path, file.bytes);
  }
  assert(totals(expectedPages).bytes < pagesLimit, 'Projected Pages artifact reaches or exceeds the 1 GB limit');
  return {expectedPages, expectedHeld};
}

export function verifySplit(complete, pages, held, entries) {
  const {expectedPages, expectedHeld} = checkIntermediate(complete, entries);
  assert.deepEqual(pages, expectedPages, 'Unexpected Pages file set or size');
  assert.deepEqual(held, expectedHeld, 'Unexpected held file set or size');
  assert(totals(pages).bytes < pagesLimit, 'Staged Pages artifact reaches or exceeds the 1 GB limit');
  return {complete: totals(complete), pages: totals(pages), held: totals(held)};
}

async function move(from, to, entries) {
  for (const [path, file] of entries) {
    // Paths come exclusively from the pinned manifest and validated automatic plan.
    const input = join(from, path), output = join(to, path);
    const directories = path.slice(1).split('/').slice(0, -1);
    let parent = to;
    for (const part of directories) {
      parent = join(parent, part);
      try { await mkdir(parent); } catch (e) { if (e.code !== 'EEXIST') throw e; }
      assert((await lstat(parent)).isDirectory(), 'Unsafe directory: ' + parent);
    }
    assert.equal(await regular(input), file.bytes, 'Staged file changed: ' + path);
    await absent(output);
    await rename(input, output);
  }
}

const media = dir => plan(pathToFileURL(dir + sep),true);

export async function inspectRelease(base, proof) {
  const {automaticPlan} = await import('./automatic.mjs');
  const dir = resolve(base instanceof URL ? fileURLToPath(base) : base);
  await regular(manifestPath);
  const frozen = await readFile(manifestPath);
  const complete = await inspectIntermediate(dir);
  const original = await media(dir);
  const automatic = await automaticPlan(dir);
  const entries = releaseEntries(original, frozen, automatic, proof);
  checkIntermediate(complete, entries);
  return {complete, original, automatic, entries, frozen};
}

async function stage(root, rehearse, verified) {
  const pages = join(root, 'dist-pages'), held = join(root, 'dist-r2-held');
  await absent(pages);
  await absent(held);
  let proof;
  if (verified) {
    const folder = join(site, '.astro'), path = join(folder, 'r2-verified.json');
    assert((await lstat(folder)).isDirectory(), 'Expected a real proof directory');
    await regular(path);
    proof = JSON.parse(await readFile(path, 'utf8'));
  }
  const {automaticPlan} = await import('./automatic.mjs');
  const {complete, original, automatic, entries, frozen} = await inspectRelease(source, proof);

  // No moves from dist-publish. Both destinations must be new siblings.
  const allowNonMacFullCopy = hostedCopy(process.platform, process.env);
  assert(process.platform === 'darwin' || allowNonMacFullCopy, 'Staging requires APFS or hosted Actions Linux');
  await mkdir(held, {mode: 0o700});
  await copyPublicationTree(source, pages, {allowNonMacFullCopy});
  assert.deepEqual(await inventory(pages), complete, 'Publication copy differs');
  assert.deepEqual(await media(pages), original, 'Copied media differs');
  assert.deepEqual(await automaticPlan(pages), automatic, 'Copied automatic media differs');
  await move(pages, held, entries);
  const report = verifySplit(complete, await inventory(pages), await inventory(held), entries);
  selection(await media(held), frozen);
  assert.deepEqual(await automaticPlan(held), automatic, 'Held automatic media differs');
  if (rehearse) {
    await move(held, pages, entries);
    assert.deepEqual(await media(pages), original, 'Restored media differs');
    assert.deepEqual(await automaticPlan(pages), automatic, 'Restored automatic media differs');
    const restored = await inventory(pages);
    assert.deepEqual(restored, complete, 'Restored publication differs');
    assert.equal((await inventory(held)).size, 0, 'Held files remain after rehearsal');
    report.restored = totals(restored);
  }
  if (report.pages.bytes >= 800_000_000) console.warn('::warning::Pages is at or above 80% of its 1 GB budget. Review retained files before further releases.');
  return report;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  assert(new Set(args).size === args.length && args.every(arg => ['--rehearse', '--verified'].includes(arg)),
    'Usage: node tools/r2/stage-pages.mjs [--rehearse] [--verified]');
  const rehearse = args.includes('--rehearse');
  const root = rehearse ? await mkdtemp(join(site, '.r2-rehearsal-')) : site;
  try {
    console.log(JSON.stringify(await stage(root, rehearse, args.includes('--verified')), null, 2));
  } finally {
    // Only discard the private scratch tree created by this rehearsal.
    if (rehearse) await rm(root, {recursive: true});
  }
}
