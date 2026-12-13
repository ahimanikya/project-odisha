"""Build a deterministic search index from the explicit public HTML allowlist only.

The index covers published HTML text, including displayed bilingual attributes.
It does not extract binary downloads or read source manuscripts/private drafts.
"""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, urljoin
import argparse
import gzip
import json
import os
import re
import unicodedata

SITE = Path(__file__).resolve().parents[1]
INDEX_PATH = 'assets/site-search.json.gz'
EXCLUDED_ROUTES = {'/explore/', '/404.html', '/404/', '/dhaga/reader.html'}
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'}
IGNORED = {'script', 'style', 'template', 'svg', 'noscript'}
BLOCKS = {'p', 'div', 'section', 'article', 'main', 'br', 'hr', 'li', 'ul', 'ol', 'table', 'tr', 'td', 'th', 'blockquote', 'figcaption', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'}

def normalise_search(value):
    value = unicodedata.normalize('NFKC', value).lower()
    folded, latin = [], False
    for char in value:
        if 'LATIN' in unicodedata.name(char, '') and unicodedata.category(char).startswith('L'):
            folded.extend(c for c in unicodedata.normalize('NFD', char) if not '\u0300' <= c <= '\u036f')
            latin = True
        elif latin and '\u0300' <= char <= '\u036f':
            continue
        else:
            folded.append(char)
            latin = False
    return ' '.join(''.join(' ' if unicodedata.category(c)[0] in {'P', 'Z'} or c.isspace() else c for c in folded).split())

def clean(value):
    return ' '.join(value.split())

def route_path(root, route):
    if not re.fullmatch(r'/(?:[a-z0-9-]+/)*(?:[a-z0-9-]+\.html)?', route):
        raise ValueError('Unsafe public route: ' + route)
    path = root / (route.lstrip('/') + ('index.html' if route.endswith('/') else ''))
    if path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
        raise ValueError('Search input escapes public output: ' + route)
    return path

class PageText(HTMLParser):
    def __init__(self, title_tag='h1'):
        super().__init__(convert_charrefs=True)
        self.stack, self.body, self.title, self.h1, self.headings = [], [], [], [], []
        self.description, self.parents, self.has_main = '', [], False
        self.h1_seen, self.in_first_h1 = False, False
        self.title_tag = title_tag
    def active(self):
        return 'main' in self.stack and not any(t in IGNORED or t == 'nav' for t in self.stack)
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'meta' and attrs.get('name', '').lower() == 'description':
            self.description = attrs.get('content', '')
        if tag == 'main':
            self.has_main = True
        if tag not in VOID:
            self.stack.append(tag)
        if 'main' in self.stack and tag == 'a' and 'header' in self.stack and attrs.get('href'):
            self.parents.append(attrs['href'])
        if self.active():
            if tag == self.title_tag and not self.h1_seen:
                self.h1_seen, self.in_first_h1 = True, True
            if tag in BLOCKS:
                self.body.append(' ')
            if tag == 'br' and self.in_first_h1:
                self.h1.append(' ')
            for key in ('data-or', 'data-en'):
                if attrs.get(key):
                    self.body.extend((' ', attrs[key], ' '))
                    if re.fullmatch(r'h[1-6]', tag):
                        self.headings.extend((' ', attrs[key], ' '))
            if tag == 'img' and attrs.get('alt'):
                self.body.extend((' ', attrs['alt'], ' '))
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)
    def handle_endtag(self, tag):
        if tag == self.title_tag:
            self.in_first_h1 = False
        if self.active() and tag in BLOCKS:
            self.body.append(' ')
        if tag in self.stack:
            self.stack = self.stack[:len(self.stack) - 1 - self.stack[::-1].index(tag)]
    def handle_data(self, data):
        if 'title' in self.stack and 'svg' not in self.stack and 'main' not in self.stack:
            self.title.append(data)
        if self.active():
            self.body.append(data)
            if self.in_first_h1:
                self.h1.append(data)
            if any(re.fullmatch(r'h[1-6]', t) for t in self.stack):
                self.headings.extend((data, ' '))

class DhagaEntryText(PageText):
    """A saying page repeats the whole collection outside its own entry."""
    def __init__(self, entry_id):
        super().__init__(title_tag='h2')
        self.entry_id, self.entry_depth, self.entry_count = entry_id, None, 0
    def active(self):
        return self.entry_depth is not None and len(self.stack) >= self.entry_depth and super().active()
    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'article' and 'entry' in values.get('class', '').split() and values.get('id') == self.entry_id:
            self.entry_count += 1
            self.entry_depth = len(self.stack) + 1
        super().handle_starttag(tag, attrs)
    def handle_endtag(self, tag):
        super().handle_endtag(tag)
        if self.entry_depth is not None and len(self.stack) < self.entry_depth:
            self.entry_depth = None

class CuratedTerms(HTMLParser):
    """Recover existing public search aliases and labels from rendered cards."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.current, self.href, self.entries = None, None, {}
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'article' and attrs.get('data-entry'):
            self.current, self.href = json.loads(attrs['data-entry']), None
        if tag == 'a' and self.current is not None and self.href is None:
            self.href = attrs.get('href')
    def handle_endtag(self, tag):
        if tag == 'article' and self.current is not None:
            values = [self.current.get(key, '') for key in ('label', 'dek', 'category')]
            values += self.current.get('regions', []) + self.current.get('aliases', [])
            if not all(isinstance(value, str) for value in values):
                raise ValueError('Invalid public discovery metadata')
            if self.href:
                self.entries[self.href] = ' '.join(values)
            self.current, self.href = None, None

def build_index(root, routes):
    root = Path(root)
    if root.is_symlink() or not root.is_dir():
        raise ValueError('Expected a real generated HTML directory')
    if len(routes) != len(set(routes)):
        raise ValueError('Duplicate public routes')
    curated = CuratedTerms()
    if '/explore/' in routes:
        curated.feed(route_path(root, '/explore/').read_text(encoding='utf-8'))
    pages = {}
    for route in sorted(set(routes) - EXCLUDED_ROUTES):
        path = route_path(root, route)
        if not path.is_file():
            raise ValueError('Missing public HTML for search: ' + route)
        saying = re.fullmatch(r'/dhaga/sayings/pod-dhaga-([0-9]{3})\.html', route)
        parser = DhagaEntryText('POD-DHAGA-' + saying.group(1)) if saying else PageText()
        parser.feed(path.read_text(encoding='utf-8'))
        if not parser.has_main:
            raise ValueError('Public search page lacks main content: ' + route)
        if saying and (parser.entry_count != 1 or not clean(''.join(parser.h1))):
            raise ValueError('Saying page lacks its unique titled entry: ' + route)
        title = clean(''.join(parser.h1)) or clean(''.join(parser.title))
        if not title:
            raise ValueError('Public search page lacks a title: ' + route)
        pages[route] = (parser, title)
    documents, postings = [], {}
    for route, (page, title) in pages.items():
        parent_routes = []
        for ref in page.parents:
            url = urlsplit(urljoin('https://projectodisha.org' + route, ref))
            if url.netloc == 'projectodisha.org' and url.path in pages and url.path not in {'/', route} and not url.path.startswith(route):
                parent_routes.append(url.path)
        # A chapter's nearest published ancestor supplies its book/series context.
        ancestors = [p for p in pages if p not in {'/', route} and p.endswith('/') and route.startswith(p)]
        parent = max(ancestors, key=len) if ancestors else next(iter(parent_routes), None)
        context = ' · '.join(pages[p][1] for p in sorted(ancestors, key=len)) if ancestors else (pages[parent][1] if parent else '')
        body, headings = clean(''.join(page.body)), clean(''.join(page.headings))
        description = body[:260] if isinstance(page, DhagaEntryText) else (clean(page.description) or body[:260])
        doc_id = len(documents)
        documents.append([route, title, description, headings, context])
        # No truncation of searchable body, headings or bilingual attribute values.
        tokens = set(normalise_search(' '.join((title, description, headings, context, body, curated.entries.get(route, '')))).split())
        for token in sorted(tokens):
            postings.setdefault(token, []).append(doc_id)
    return {'version': 1, 'documents': documents, 'terms': dict(sorted(postings.items()))}

def write_index(root, routes):
    index = build_index(root, routes)
    raw = json.dumps(index, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    packed = gzip.compress(raw, compresslevel=9, mtime=0)
    output = Path(root) / INDEX_PATH
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.is_symlink():
        raise ValueError('Refusing a symlink index output')
    output.write_bytes(packed)
    return {'path': INDEX_PATH, 'pages': len(index['documents']), 'terms': len(index['terms']), 'json_bytes': len(raw), 'gzip_bytes': len(packed), 'excluded_routes': sorted(set(routes) & EXCLUDED_ROUTES)}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path)
    parser.add_argument('--routes', type=Path, default=SITE / 'editions/coast.json')
    args = parser.parse_args()
    # Coast generation belongs to the finalizer, after scope/link validation.
    if args.root is None and os.environ.get('PUBLIC_UTKAL_EDITION') == 'coast':
        print('Site search will be generated by the coastal finalizer after validation.')
        return
    routes = json.loads(args.routes.read_text())['routes']
    print(json.dumps(write_index(args.root or SITE / 'dist', routes), ensure_ascii=False))

if __name__ == '__main__':
    main()
