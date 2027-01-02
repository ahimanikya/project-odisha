"""Assemble the reviewed daily pages in a disposable Actions checkout.

Run once, after the repository checks and site npm ci, before both Astro builds.
The caller selects the last permitted IST date. Rebuilding the full released
prefix keeps earlier articles and their media reachable on manual deployments.
No publication credentials, network calls or Git operations are needed here.
"""
import argparse
from datetime import date
from hashlib import sha256
from html import escape
import json
import os
from pathlib import Path
import re
import struct
import subprocess
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / 'projects/site'
QUEUE = ROOT / 'tools/daily/queue.json'
TEXT = ('review.json', 'article.md', 'caption.txt', 'alt-text.txt', 'write-up.md')
ORIGIN = 'https://projectodisha.org'
FIRST = 25
SLUG = r'[a-z0-9]+(?:-[a-z0-9]+)*'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def day(value):
    require(isinstance(value, str) and re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', value),
            'Expected YYYY-MM-DD')
    return date.fromisoformat(value)


def checked(path):
    # Paths below ROOT are all repository paths. Also reject symlinks that
    # resolve inside the repository, including dangling output symlinks.
    require(path.resolve() == path and path.is_relative_to(ROOT), f'Unsafe path: {path}')
    return path


def selected(queue, through):
    cutoff = day(through)
    require(isinstance(queue, list) and queue, 'Missing daily queue')
    slugs = set()
    previous = day('2027-01-02')
    result = []
    for number, entry in enumerate(queue, FIRST):
        require(isinstance(entry, dict), f'Expected an object for {number}')
        require(type(entry.get('number')) is int and entry['number'] == number,
                f'Expected story {number}')
        require(isinstance(entry.get('sha256'), str) and re.fullmatch(r'[0-9a-f]{64}', entry['sha256']),
                f'Missing reviewed digest at {number}')
        scheduled = day(entry.get('date'))
        require(scheduled > previous, f'Story dates must increase at {number}')
        previous = scheduled
        slug = entry.get('slug')
        require(isinstance(slug, str) and len(slug) <= 100
                and re.fullmatch(SLUG, slug) and slug not in slugs,
                f'Unsafe or repeated slug at {number}')
        slugs.add(slug)
        require(isinstance(entry.get('package'), str) and
                re.fullmatch(rf'kb/collections/{SLUG}/{number}-{SLUG}', entry['package']),
                f'Unexpected package path at {number}')
        if scheduled <= cutoff:
            result.append(entry)
    return result


def verify(entry, files):
    """Verify the complete small package before using any content in a page."""
    number = entry['number']
    route = '/knowledge/' + entry['slug'] + '/'
    url = ORIGIN + route
    # The queue pins these files in order, including both poster hashes in the review.
    digest = sha256(b'\0'.join(files[name] for name in TEXT)).hexdigest()
    require(digest == entry.get('sha256'), f'Unreviewed text or metadata for {number}')
    review = json.loads(files['review.json'])
    require(review['story'] == number and review['proposed_url'] == url,
            f'Wrong story or canonical URL for {number}')
    require(day(review['prepared_ist']) <= day(review['earliest_handoff_ist']) <= day(entry['date']),
            f'Premature story {number}')
    require(review['requires_previous_handoffs'] == [number - 2, number - 1],
            f'Unexpected sequence at {number}')
    require(review['status'] == 'unpublished_draft' and isinstance(review['review'], list)
            and any('Drishti' in line for line in review['review']), f'Missing review for {number}')
    for scale, name in [(1, 'poster.png'), (2, 'poster-2160.png')]:
        png = files[name]
        require(sha256(png).hexdigest() == review['poster_sha256'][name], f'Changed {number}/{name}')
        require(png[:16] == b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR' and
                png[16:24] == struct.pack('>II', 1080 * scale, 1350 * scale),
                f'Unexpected dimensions for {number}/{name}')
    alt = files['alt-text.txt'].decode().strip()
    caption = files['caption.txt'].decode().strip()
    require(alt and len(alt) <= 1000 and alt.isprintable(), f'Invalid alt text for {number}')
    require(0 < len(caption) <= 2200 and url in caption and url in files['write-up.md'].decode(),
            f'Caption or write-up mismatch for {number}')
    title = review['title']
    article = files['article.md'].decode()
    header, sep, body = article.partition('\n---\n')
    body = body.strip()
    require(sep and header.startswith('---\n') and body.startswith(
        f'# {title}\n\n*By Ahimanikya Satapathy*\n\n'), f'Title or byline mismatch for {number}')
    require(body.count('\n## Further reading\n') == 1 and '\n## Footnotes & Sources\n' in body
            and review['source']['url'] in body, f'Incomplete reading or sources for {number}')
    notes = re.findall(r'id="(note-[0-9]+-[0-9]+)"', body)
    require(notes and len(notes) == len(set(notes)) and all(
        body.count(f'](#{note})') == 1 for note in notes), f'Missing citation return for {number}')
    description = caption.split('\n\n')[0]
    require(50 <= len(description) <= 250, f'Invalid preview description for {number}')
    return title, alt, description, body


def render(entry, files):
    title, alt, description, body = verify(entry, files)
    slug = entry['slug']
    route = f'/knowledge/{slug}/'
    base = f'/images/weekly/{slug}'
    figure = f'''<figure class="weekly-poster">
  <img src="{base}.png" alt="{escape(alt)}" width="1080" height="1350" decoding="async" loading="lazy" />
  <figcaption>Graphic by Project Odisha.</figcaption>
</figure>'''
    article = body.replace('\n## Further reading\n', f'\n{figure}\n\n## Further reading\n')
    article += (f'\n\n[Suggest an update to this article](/contribute/?page={quote(route, safe="")}). '
                'Suggestions submitted through GitHub are public. Please leave out private '
                'contact details and consent documents.\n')
    # The edition finalizer retains both img.src and the Shell's og:image.
    props = dict(title=title, description=description, active='explore',
                 shareImage=dict(src=base + '.jpg', alt=alt, width=1080, height=1350))
    template = f"""---
import Shell from '../../layouts/Shell.astro';
import {{ Content }} from '../../content-notes/{slug}.md';
const page = {json.dumps(props, ensure_ascii=False)};
---
<Shell {{...page}}>
  <article class="wrap prose"><Content /></article>
</Shell>

<style>
  article :global(.weekly-poster) {{ width: min(100%, 28rem); margin: 2rem auto; }}
  article :global(.weekly-poster img) {{ display: block; width: 100%; height: auto; }}
</style>
"""
    return article, template


def jpeg(png):
    # Use only the release's locked sharp dependency. No temporary source file.
    code = """
        const sharp = require('sharp');
        const png = require('node:fs').readFileSync(0);
        sharp(png).flatten({background:'#fff'}).jpeg({quality:95, chromaSubsampling:'4:4:4'})
          .toBuffer().then(bytes => process.stdout.write(bytes));
    """
    result = subprocess.run(['node', '-e', code], cwd=SITE, input=png,
                            stdout=subprocess.PIPE, check=True, timeout=60)
    require(result.stdout.startswith(b'\xff\xd8\xff') and result.stdout.endswith(b'\xff\xd9'),
            'Failed to produce social JPEG')
    return result.stdout


def register(coast, search, entries):
    require('daily_routes' not in coast, 'Use a clean build checkout')
    routes = []
    existing = set(coast['routes']) | {p['route'] for p in search['pages']}
    for entry in entries:
        route = '/knowledge/' + entry['slug'] + '/'
        require(route not in existing, f'Route already registered: {route}')
        routes.append(route)
        existing.add(route)
    coast['daily_routes'] = routes
    coast['routes'].extend(routes)
    for route in routes:
        search['pages'].append(dict(route=route, decision='hold',
                                    reason='Published article outside the approved search-index shortlist.'))


def package(entry):
    folder = checked(ROOT / entry['package'])
    return {name: checked(folder / name).read_bytes()
            for name in (*TEXT, 'poster.png', 'poster-2160.png')}


def materialize(through):
    require(os.environ.get('GITHUB_ACTIONS') == 'true' and os.environ.get('RUNNER_OS') == 'Linux'
            and os.environ.get('GITHUB_WORKSPACE') == str(ROOT),
            'Only a disposable Linux GitHub Actions checkout may generate pages')
    entries = selected(json.loads(checked(QUEUE).read_text()), through)
    if not entries:
        return []
    coast_path = checked(SITE / 'editions/coast.json')
    search_path = checked(SITE / 'editions/search-candidate.json')
    coast, search = (json.loads(p.read_text()) for p in (coast_path, search_path))
    register(coast, search, entries)
    for entry in entries:
        slug = entry['slug']
        files = package(entry)
        article, template = render(entry, files)
        outputs = {
            f'src/content-notes/{slug}.md': article.encode(),
            f'src/pages/knowledge/{slug}.astro': template.encode(),
            f'public/images/weekly/{slug}.png': files['poster.png'],
            f'public/images/weekly/{slug}.jpg': jpeg(files['poster.png']),
        }
        # Ephemeral Linux runner only. Exclusive creation protects any
        # independently checked-in file with the same name. No local staging.
        for rel, data in outputs.items():
            with checked(SITE / rel).open('xb') as f:
                f.write(data)
    for path, data in [(coast_path, coast), (search_path, search)]:
        path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')
    return coast['daily_routes']


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--through', required=True, help='Inclusive date in India (YYYY-MM-DD)')
    print(json.dumps({'daily_routes': materialize(parser.parse_args().through)}))
