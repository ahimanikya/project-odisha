"""Hosted-only append-only Git and R2 backup. No credentials or object names in logs."""
import base64
import concurrent.futures
import contextlib
import gzip
import hashlib
import http.client
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import sys
import tempfile
import threading
import time
import urllib.parse


def load(name):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


base = load('restore_archive')
check = load('restore_check')
git = load('recovery_git')
require = check._require
BLOCK = 16 * 1024 * 1024
SNAP = r'snap/[0-9]{20}-[0-9a-f]{64}'
SHA = r'[0-9a-f]{64}'
PHASE = 'startup'


def phase(message):
    global PHASE
    PHASE = message
    print(message, flush=True)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return json.dumps(value, ensure_ascii=True, sort_keys=True, separators=(',', ':')).encode()


class Client:
    def __init__(self, restore):
        self.restore = restore
        self.lock = threading.Lock()
        self.local = threading.local()
        self.until = 0

    def identity(self):
        with self.lock:
            if time.monotonic() >= self.until:
                url = urllib.parse.urlsplit(os.environ['ACTIONS_ID_TOKEN_REQUEST_URL'])
                require(url.scheme == 'https' and url.hostname.endswith('.actions.githubusercontent.com')
                        and not url.username and not url.password, 'Unexpected identity endpoint')
                conn = http.client.HTTPSConnection(url.hostname, timeout=30)
                try:
                    query = url.query + ('&' if url.query else '') + 'audience=project-odisha-recovery-v1'
                    conn.request('GET', url.path + '?' + query, headers={
                        'Authorization': 'Bearer ' + os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']})
                    response = conn.getresponse()
                    require(response.status == 200, 'Unable to get runner identity')
                    self.token = json.loads(response.read(32768))['value']
                    self.until = time.monotonic() + 100
                finally:
                    conn.close()
            return self.token

    def request(self, op, key='', body=None, limit=2**25, extra=None):
        if self.restore:
            require(op in ('latest', 'vault', 'base') and body is None, 'Unexpected recovery operation')
        code = 0
        for attempt in range(6):
            conn = getattr(self.local, 'conn', None)
            if conn is None:
                self.local.conn = conn = http.client.HTTPSConnection('projectodisha.org', timeout=120)
            try:
                headers = {'Authorization': 'Bearer ' + self.identity(), 'Accept-Encoding': 'identity',
                           'X-Pod-Key': base64.b64encode(key.encode()).decode(), **(extra or {})}
                conn.request('GET' if body is None else 'PUT', '/_pod-recovery/v1/' + op, body, headers)
                res = conn.getresponse()
                code = res.status
                data = res.read(limit+1)
                if code == 200:
                    require(len(data) <= limit, 'Read exceeds limit')
                    return data
                if code == 404:
                    self.until = 0
            except (OSError, http.client.HTTPException):
                pass
            conn.close()
            self.local.conn = None
            time.sleep(2 ** attempt)
        raise check.RestoreError(f'Private transfer failed for {op} (HTTP {code})')

    def get(self, name, limit, attempts):
        return self.request('base', name, limit=limit)

    def listing(self, kind):
        cursor = ''
        while True:
            page = json.loads(self.request('list-' + kind, cursor))
            yield from page['rows']
            if page['cursor'] is None:
                return
            require(page['cursor'] and page['cursor'] != cursor, 'Incomplete R2 listing')
            cursor = page['cursor']

    def read(self, key):
        require(re.fullmatch(SNAP, key) or re.fullmatch('data/' + SHA, key), 'Unexpected backup key')
        data = self.request('vault', key)
        require(sha(data) == key[-64:], 'Stored checksum mismatch')
        return data

    def save(self, data, seal=False):
        digest = sha(data)
        response = json.loads(self.request('seal' if seal else 'data', digest, data))
        key = response['key']
        require((re.fullmatch(SNAP, key) if seal else key == 'data/' + digest)
                and key.endswith(digest), 'Unexpected write receipt')
        require(self.read(key) == data, 'Readback mismatch')
        return key if seal else digest


def save_file(client, path):
    with path.open('rb') as stream:
        return [client.save(block) for block in iter(lambda: stream.read(BLOCK), b'')]


def recover_file(client, path, parts):
    with path.open('xb') as out:
        for digest in parts:
            out.write(client.read('data/' + digest))


def init_db(db):
    db.executescript('''
        PRAGMA cache_size=-4096;
        PRAGMA temp_store=FILE;
        CREATE TABLE inventory(kind TEXT, name TEXT, meta BLOB, receipt BLOB, seen INTEGER DEFAULT 0,
                               PRIMARY KEY(kind,name)) WITHOUT ROWID;
        CREATE TABLE saved(hash TEXT PRIMARY KEY, size INTEGER) WITHOUT ROWID;
    ''')


def index_read(db, path):
    with gzip.open(path, 'rb') as source:
        for line in source:
            kind, meta, receipt = json.loads(line)
            require(kind in ('source', 'media'), 'Unexpected source bucket')
            db.execute('INSERT INTO inventory(kind,name,meta,receipt) VALUES (?,?,?,?)',
                       (kind, meta['key'], encode(meta), encode(receipt)))


def index_write(db, path):
    with path.open('xb') as out, gzip.GzipFile(filename='', mode='wb', fileobj=out, mtime=0) as stream:
        for kind, meta, receipt in db.execute('SELECT kind,meta,receipt FROM inventory ORDER BY kind,name'):
            stream.write(encode([kind, json.loads(meta), json.loads(receipt)]) + b'\n')


def store_item(client, pair):
    kind, m = pair
    h = hashlib.sha256()
    parts = []
    for start in range(0, m['size'], BLOCK):
        length = min(BLOCK, m['size']-start)
        data = client.request(kind, m['key'], limit=length, extra={
            'X-Pod-Start': str(start), 'X-Pod-Size': str(length), 'X-Pod-Version': m['version']})
        require(len(data) == length, 'Truncated live object')
        h.update(data)
        parts.append(client.save(data))
    digest = h.hexdigest()
    if kind == 'media':
        if m['key'].startswith('v1/sha256/'):
            require(m['key'] == 'v1/sha256/' + digest, 'Pinned publication digest mismatch')
        if m['key'].startswith('v2/public/') or 'sha256' in m['custom']:
            require(m['custom'].get('sha256') == digest, 'Uploaded media checksum mismatch')
    return kind, m, dict(sha=digest, parts=parts)


def scan(client, db):
    for row in client.listing('data'):
        db.execute('INSERT INTO saved VALUES (?,?)', (row['key'][5:], row['size']))
    for kind in ('source', 'media'):
        def changed():
            for meta in client.listing(kind):
                name = meta['key']
                row = db.execute('SELECT meta,receipt,seen FROM inventory WHERE kind=? AND name=?',
                                 (kind, name)).fetchone()
                if row is not None:
                    require(not row[2], 'Duplicate listing')
                    if row[0] == encode(meta):
                        receipt = json.loads(row[1])
                        parts = receipt['parts']
                        if len(parts) == (meta['size'] + BLOCK - 1)//BLOCK and all(
                            db.execute('SELECT size FROM saved WHERE hash=?', (part,)).fetchone()
                            == (min(BLOCK, meta['size'] - i*BLOCK),) for i, part in enumerate(parts)):
                            db.execute('UPDATE inventory SET seen=1 WHERE kind=? AND name=?', (kind, name))
                            continue
                yield kind, meta
        count = 0
        for bucket, m, rec in parallel(changed(), lambda pair: store_item(client, pair)):
            db.execute('INSERT OR REPLACE INTO inventory VALUES (?,?,?,?,1)',
                       (bucket, m['key'], encode(m), encode(rec)))
            count += 1
            if count % 250 == 0:
                print('Copied and verified', count, kind, flush=True)
        print('New or changed objects checked', kind, count, flush=True)
    require(not db.execute('SELECT 1 FROM inventory WHERE seen=0').fetchone(), 'Previously archived object absent')
    # A second complete listing catches changes during transfer, including additions.
    for kind in ('source', 'media'):
        for meta in client.listing(kind):
            matched = db.execute('UPDATE inventory SET seen=2 WHERE kind=? AND name=? AND meta=? AND seen=1',
                                 (kind, meta['key'], encode(meta))).rowcount
            require(matched == 1, 'Inventory changed during backup')
    require(not db.execute('SELECT 1 FROM inventory WHERE seen<>2').fetchone(), 'Incomplete second inventory')


def parallel(items, task):
    import itertools
    iterator = iter(items)
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        while group := list(itertools.islice(iterator, 48)):
            yield from pool.map(task, group)


def destination(root, kind, key):
    # Untrusted object keys never become filesystem paths.
    return root / kind / sha(key.encode())


def restore_media(client, db, root, sources_only=False):
    for kind in (('source',) if sources_only else ('source', 'media')):
        (root / kind).mkdir()
    def restore(row):
        kind, name, meta, receipt = row
        m, rec = json.loads(meta), json.loads(receipt)
        dest = destination(root, kind, name)
        recover_file(client, dest, rec['parts'])
        with dest.open('rb') as file:
            require(dest.stat().st_size == m['size'] and hashlib.file_digest(file, 'sha256').hexdigest() == rec['sha'],
                    'Recovered media bytes mismatch')
    rows = db.execute('SELECT kind,name,meta,receipt FROM inventory' + (" WHERE kind='source'" if sources_only else ''))
    for i, _ in enumerate(parallel(rows, restore), 1):
        if i % 250 == 0:
            print('Reconstructed and rehashed', i, 'R2 objects', flush=True)


def pointer_audit(repo, db):
    # Scan only pointer-sized Git blobs, including past versions. Never execute repository code.
    with tempfile.TemporaryFile(dir=repo.parent) as ids:
        def select(stream):
            for line in stream:
                oid, kind, size = line.split()
                if kind == b'blob' and 120 <= int(size) <= 160:
                    ids.write(oid + b'\n')
        check._git(repo, 'cat-file', '--batch-all-objects', '--batch-check', consume=select)
        ids.seek(0)
        def parse(stream):
            count = 0
            for line in stream:
                _, kind, size = line.split()
                require(kind == b'blob' and int(size) <= 160, 'Unexpected pointer record')
                raw = stream.read(int(size))
                require(stream.read(1) == b'\n', 'Malformed pointer response')
                if not raw.startswith(b'project-odisha-private-asset-v1 '):
                    continue
                match = re.fullmatch(rb'project-odisha-private-asset-v1 ([0-9a-f]{32}) ([0-9a-f]{64}) ([1-9][0-9]{0,12})\n', raw)
                require(match, 'Malformed private pointer')
                version, digest, length = (x.decode() for x in match.groups())
                found = db.execute('SELECT bytes FROM originals WHERE version=? AND sha=?', (version, digest)).fetchone()
                require(found == (int(length),), 'Private pointer lacks complete backup')
                count += 1
            return count
        return check._git(repo, 'cat-file', '--batch', input_file=ids, consume=parse)


def audit(repo, db, root=None):
    stats = {}
    for kind in ('media', 'source'):
        count, total = 0, 0
        for meta, rec in db.execute('SELECT meta,receipt FROM inventory WHERE kind=?', (kind,)):
            m, r = json.loads(meta), json.loads(rec)
            require(re.fullmatch(SHA, r['sha']) and len(r['parts']) == (m['size']+BLOCK-1)//BLOCK,
                    'Invalid object receipt')
            count += 1
            total += m['size']
        stats[kind] = count
        stats[kind+'_bytes'] = total
    require(stats['media'] >= 2181 and stats['source'] >= 1, 'Inventory below verified baseline')
    def manifest(file):
        return check._git(repo, 'show', 'HEAD:projects/site/tools/r2/' + file, consume=json.load)
    for pinned in manifest('manifest.json').values():
        entry = db.execute("SELECT meta,receipt FROM inventory WHERE kind='media' AND name=?", (pinned['key'],)).fetchone()
        require(entry, 'Missing pinned publication')
        meta, receipt = map(json.loads, entry)
        require((meta['size'], meta['etag'], receipt['sha']) == (pinned['bytes'], pinned['etag'], pinned['sha256']),
                'Pinned publication differs')
    for path in manifest('pages-media.json'):
        require(db.execute("SELECT 1 FROM inventory WHERE kind='media' AND name=?", ('v2/public'+path,)).fetchone(),
                'Missing migrated media')
    db.execute('CREATE TABLE originals(version TEXT, sha TEXT, bytes INTEGER, PRIMARY KEY(version,sha))')
    prev = None
    def finish():
        if prev:
            if root:
                require(h.hexdigest() == prev[1], 'Full private original checksum mismatch')
            db.execute('INSERT INTO originals VALUES (?,?,?)', (*prev, length))
    for key, meta in db.execute("SELECT name,meta FROM inventory WHERE kind='source' ORDER BY name"):
        match = re.fullmatch(r'v1/([a-f0-9]{32})/([a-f0-9]{64})/([0-9]{6})', key)
        if not match:
            require(not key.startswith('v1/'), 'Unknown original format')
            continue
        group = match.groups()[:2]
        if group != prev:
            finish()
            prev, h, length = group, hashlib.sha256(), 0
        size = json.loads(meta)['size']
        require(int(match[3])*BLOCK == length and 0 < size <= BLOCK, 'Incomplete original chunk sequence')
        if root:
            with destination(root, 'source', key).open('rb') as source:
                while data := source.read(1024*1024):
                    h.update(data)
        length += size
    finish()
    stats['originals'] = db.execute('SELECT COUNT(*) FROM originals').fetchone()[0]
    stats['pointers'] = pointer_audit(repo, db)
    return stats


def space(root, size):
    require(shutil.disk_usage(root).free >= size + 2*1024**3, 'Insufficient hosted storage')


def run(client, mode, root, db, run_id, selected=''):
    phase('Checking private snapshot inventory')
    init_db(db)
    latest = selected or json.loads(client.request('latest'))
    require(latest or mode == 'initialize', 'No previous backup. Explicit initialization required')
    previous = None
    packs = []
    if latest:
        require(re.fullmatch(SNAP, latest), 'Unexpected snapshot key')
        previous = json.loads(gzip.decompress(client.read(latest)))
        require(previous['format'] == 1 and previous['base'] == base.MANIFEST, 'Unknown recovery format')
        if mode == 'verify':
            require(previous['run'] == run_id, 'Expected the new snapshot')
        packs = previous['packs']
        old = root/'previous.gz'
        recover_file(client, old, previous['index'])
        index_read(db, old)
    phase('Rebuilding Git from the private base and incremental packs')
    space(root, base.SIZE*2)
    bundle, repo = root/'original.bundle', root/'mirror.git'
    base.download(client, bundle)
    git.init(bundle, repo, dict(base.EXPECTED, objects=base.OBJECTS))
    bundle.unlink()  # Only this job's transient download.
    for parts in packs:
        pack = root/'delta.pack'
        space(root, 2*BLOCK*len(parts))
        recover_file(client, pack, parts)
        git.apply_pack(repo, pack)
        pack.unlink()
    if previous:
        git.restore_refs(repo, previous['git'])
    if client.restore:
        phase('Restoring every publication and private source from the sealed backup')
        stats = previous['stats']
        space(root, stats['media_bytes'] + stats['source_bytes'])
        restore_media(client, db, root)
        phase('Checking publication mappings and complete private originals')
        require(stats == audit(repo, db, root), 'Recovered inventory differs')
        return latest, previous
    phase('Capturing all current GitHub branches and tags')
    state = git.capture(repo, lambda path: packs.append(save_file(client, path)))
    phase('Backing up both live R2 buckets and verifying new bytes')
    scan(client, db)
    phase('Reconciling Git references, media metadata and original pointers')
    restore_media(client, db, root, sources_only=True)
    stats = audit(repo, db, root)
    index = root/'inventory.gz'
    index_write(db, index)
    receipt = dict(format=1, run=run_id, created=int(time.time()), previous=latest, base=base.MANIFEST,
                   git=state, packs=packs, stats=stats, index=save_file(client, index))
    phase('Sealing and reading back the snapshot')
    require(json.loads(client.request('latest')) == latest, 'Concurrent backup detected')
    key = client.save(gzip.compress(encode(receipt), mtime=0), seal=True)
    require(json.loads(client.request('latest')) == key, 'Snapshot was not published in order')
    return key, receipt


def main():
    env = os.environ
    require(env.get('RUNNER_ENVIRONMENT') == 'github-hosted' and env.get('RUNNER_OS') == 'Linux'
            and env.get('GITHUB_REPOSITORY') == 'ahimanikya/project-odisha'
            and env.get('GITHUB_ACTOR_ID') == '308499' and env.get('GITHUB_REF') == 'refs/heads/main'
            and env.get('GITHUB_RUN_ATTEMPT') == '1' and env.get('GITHUB_EVENT_NAME') in ('schedule','workflow_dispatch'),
            'Hosted main workflow only')
    mode = env['RECOVERY_MODE']
    require(mode in ('initialize','backup','verify','restore'), 'Unexpected mode')
    selection = env.get('SNAPSHOT','')
    require(not selection or (mode == 'restore' and re.fullmatch(SNAP, selection)), 'Invalid snapshot selection')
    client = Client(mode in ('restore', 'verify'))
    with tempfile.TemporaryDirectory(dir=env['RUNNER_TEMP'], prefix='pod-recovery-') as scratch:
        root = Path(scratch)
        with contextlib.closing(sqlite3.connect(root/'audit.db')) as db:
            key, receipt = run(client, mode, root, db, env['GITHUB_RUN_ID'], selection)
    require(not root.exists(), 'Temporary recovery directory remains')
    g, s = receipt['git'], receipt['stats']
    label = 'Full restoration' if client.restore else 'Backup'
    evidence = (f"## {label} passed\n\nSnapshot `{key}`\n\n"
                f"Git integrity passed for {g['heads']} branches, {g['tags']} tags, "
                f"{g['commits']} commits and {g['objects']} objects.\n\n"
                f"Publications {s['media']} ({s['media_bytes']} bytes). "
                f"Private source objects {s['source']} ({s['source_bytes']} bytes). "
                f"Private originals {s['originals']}. Historical pointers {s['pointers']}.\n\n"
                "Temporary data removed. No site publication or downloadable artifacts.\n")
    print(evidence)
    with open(env['GITHUB_STEP_SUMMARY'], 'a') as summary:
        summary.write(evidence)


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        # Only fixed messages from the reviewed helpers may enter the public log.
        print('Stopped during', PHASE, str(exc) if isinstance(exc, (check.RestoreError, RuntimeError))
              and type(exc) in (check.RestoreError, RuntimeError) else type(exc).__name__, file=sys.stderr)
        raise SystemExit(1)
