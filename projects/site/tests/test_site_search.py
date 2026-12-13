import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import gzip

spec = importlib.util.spec_from_file_location('site_search', Path(__file__).resolve().parents[1] / 'tools/build-site-search.py')
search = importlib.util.module_from_spec(spec)
spec.loader.exec_module(search)

class SiteSearchTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
    def tearDown(self):
        self.temp.cleanup()
    def page(self, route, body):
        p = self.root / (route.lstrip('/') + ('index.html' if route.endswith('/') else ''))
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text('<!doctype html><title>Fallback</title><nav>globalchrome</nav><main>' + body + '</main><footer>globalfooter</footer>')
    def test_complete_body_bilingual_and_parent_context(self):
        self.page('/books/', '<h1>Books</h1>')
        self.page('/books/memory/', '<h1>Odisha Memory</h1>')
        self.page('/books/memory/poems/', '<h1>Poems</h1><p>' + ('ordinary ' * 50000) + 'raretailword</p><p data-or="ଓଡ଼ିଆ ସାହିତ୍ୟ" data-en="Moonlit storyteller">ଓଡ଼ିଆ ସାହିତ୍ୟ</p><p>Paṭṭa</p><script>scriptsecret</script><template>templatesecret</template><style>stylesecret</style>')
        index = search.build_index(self.root, ['/books/', '/books/memory/', '/books/memory/poems/'])
        doc_id = next(i for i, row in enumerate(index['documents']) if row[0].endswith('/poems/'))
        for word in ['raretailword', 'moonlit', 'storyteller', 'ଓଡ଼ିଆ', 'ସାହିତ୍ୟ', 'patta']:
            self.assertIn(doc_id, index['terms'][word])
        self.assertEqual(index['documents'][doc_id][4], 'Books · Odisha Memory')
        for word in ['globalchrome', 'globalfooter', 'scriptsecret', 'templatesecret', 'stylesecret']:
            self.assertNotIn(word, index['terms'])
    def test_allowlist_only_and_explicit_utility_exclusions(self):
        self.page('/review/', '<h1>Published review</h1><p>publicreport</p>')
        self.page('/draft/', '<h1>Draft</h1><p>privatesentinel</p>')
        self.page('/explore/', '<h1>Search</h1><p>searchchrome</p>')
        self.page('/dhaga/reader.html', '<h1>Router</h1>')
        index = search.build_index(self.root, ['/review/', '/explore/', '/dhaga/reader.html'])
        self.assertEqual([row[0] for row in index['documents']], ['/review/'])
        self.assertNotIn('privatesentinel', index['terms'])
        with self.assertRaises(ValueError):
            search.build_index(self.root, ['/missing/'])
        with self.assertRaises(ValueError):
            search.build_index(self.root, ['/../draft/'])
    def test_rendered_curated_aliases_are_preserved_only_for_allowed_pages(self):
        import html
        self.page('/languages/odia/', '<h1>Odia</h1><p>Language</p>')
        data = html.escape(json.dumps({'label': 'Odia', 'dek': 'A language', 'category': 'Languages', 'regions': ['Across Odisha'], 'aliases': ['Oriya', 'ଓଡ଼ିଆ']}), quote=True)
        self.page('/explore/', '<article data-entry="' + data + '"><a href="/languages/odia/">Odia</a></article><article data-entry="' + data.replace('Oriya', 'privatesentinel') + '"><a href="/draft/">Draft</a></article>')
        index = search.build_index(self.root, ['/explore/', '/languages/odia/'])
        self.assertEqual(index['terms']['oriya'], [0])
        self.assertEqual(index['terms']['ଓଡ଼ିଆ'], [0])
        self.assertNotIn('privatesentinel', index['terms'])

    def test_first_main_h1_is_display_title_but_all_headings_remain_searchable(self):
        self.page('/characters/complete-report.html', '<h1>First <em>report</em><br>title</h1><p>Opening</p><h1>Secondsectionrare</h1><h2>Thirdsectionrare</h2>')
        index = search.build_index(self.root, ['/characters/complete-report.html'])
        row = index['documents'][0]
        self.assertEqual(row[1], 'First report title')
        self.assertIn('Secondsectionrare', row[3])
        self.assertIn('Thirdsectionrare', row[3])
        self.assertIn(0, index['terms']['secondsectionrare'])
        self.assertIn(0, index['terms']['thirdsectionrare'])
        self.page('/fallback/', '<p>No main heading</p><svg><title>Ignored artwork title</title></svg>')
        self.assertEqual(search.build_index(self.root, ['/fallback/'])['documents'][0][1], 'Fallback')

    def test_saying_uses_own_h2_and_excludes_repeated_collection_list(self):
        body = '<h1>Collection title</h1><div><a>unrelatedsidebarsaying</a></div><article class="entry" id="POD-DHAGA-390"><h2>ଓଲୁଅ ତିଆରେ<br>ବଣ ସାରୁକୁ</h2><p>Ownmeaningrare</p><h3>Source</h3><p>Ownsourcerare</p></article><div>anotherunrelatedsaying</div>'
        self.page('/dhaga/sayings/pod-dhaga-390.html', body)
        index = search.build_index(self.root, ['/dhaga/sayings/pod-dhaga-390.html'])
        row = index['documents'][0]
        self.assertEqual(row[1], 'ଓଲୁଅ ତିଆରେ ବଣ ସାରୁକୁ')
        for word in ['ownmeaningrare', 'ownsourcerare']:
            self.assertEqual(index['terms'][word], [0])
        for word in ['collection', 'unrelatedsidebarsaying', 'anotherunrelatedsaying']:
            self.assertNotIn(word, index['terms'])
        self.assertNotIn('unrelated', row[2])
        self.page('/dhaga/sayings/pod-dhaga-001.html', '<h2>Missing own article</h2>')
        with self.assertRaises(ValueError):
            search.build_index(self.root, ['/dhaga/sayings/pod-dhaga-001.html'])

    def test_deterministic_gzip_and_independent_html(self):
        self.page('/stories/personal/', '<h1>Personal story</h1><p>Personal writing remains searchable.</p>')
        path = self.root / 'stories/personal/index.html'
        original = path.read_bytes()
        report = search.write_index(self.root, ['/stories/personal/'])
        first = (self.root / report['path']).read_bytes()
        search.write_index(self.root, ['/stories/personal/'])
        self.assertEqual(first, (self.root / report['path']).read_bytes())
        self.assertEqual(original, path.read_bytes())
        self.assertIn('personal', json.loads(gzip.decompress(first))['terms'])
    def test_unicode_normalization_preserves_non_latin_marks(self):
        self.assertEqual(search.normalise_search('Paṭṭa, Śrī!'), 'patta sri')
        self.assertEqual(search.normalise_search('ଓଡ଼ିଆ ସାହିତ୍ୟ'), 'ଓଡ଼ିଆ ସାହିତ୍ୟ')
        self.assertEqual(search.normalise_search('Café cafe\u0301'), 'cafe cafe')

if __name__ == '__main__':
    unittest.main()
