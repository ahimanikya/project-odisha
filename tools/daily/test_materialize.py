"""Read-only tests against the reviewed packages. Run after site npm ci."""
from datetime import date, timedelta
import io
import json
import os
import sys
from pathlib import Path
from unittest import TestCase, main, mock

if __package__:
    from . import materialize as m
else:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import materialize as m


def queue():
    return json.loads(m.QUEUE.read_text())


class DailyRelease(TestCase):
    def test_prefix_and_rebuild(self):
        rows = queue()
        self.assertEqual([row['number'] for row in rows[:3]], [25, 26, 27])
        for i in range(4):
            stamp = (date(2027, 1, 2) + timedelta(days=i)).isoformat()
            self.assertEqual(m.selected(rows, stamp), rows[:i])

    def test_invalid_queue(self):
        for change in (
            {'sha256': ''}, {'slug': '../escape'}, {'slug': queue()[0]['slug']}, {'slug': 'x/y'},
            {'package': '/tmp/unreviewed'}, {'package': 'kb/collections/../26-hirapur'},
            {'package': queue()[0]['package']}, {'number': 27}, {'date': '2027-01-03'},
            {'date': '2027-01-02'}, {'date': '2027-02-31'}, {'date': '20270104'},
        ):
            rows = queue()
            rows[1].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                m.selected(rows, '2027-01-04')
        with self.assertRaises(ValueError):
            m.selected([], '2027-01-04')
        with self.assertRaises(ValueError):
            m.selected(queue(), '2027-1-4')

    def test_safety_and_integrity(self):
        with mock.patch.dict(os.environ, {}, clear=True), self.assertRaises(ValueError):
            m.materialize('2027-01-03')
        with self.assertRaises(ValueError):
            m.checked(m.ROOT.parent / 'outside')
        item = queue()[0]
        files = m.package(item)
        for name in files:
            corrupted = dict(files)
            corrupted[name] = files[name] + b' '
            with self.subTest(name=name), self.assertRaises(ValueError):
                m.render(item, corrupted)
        for change in ({'sha256': 'f' * 64}, {'date': '2027-01-02'}, {'slug': 'wrong'}, {'number': 26}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                m.render({**item, **change}, files)

    def test_rejected_even_with_new_digest(self):
        item = queue()[0]
        files = m.package(item)
        review = json.loads(files['review.json'])
        for changes in (
            {'review.json': json.dumps({**review, 'review': []}).encode()},
            {'review.json': json.dumps({**review, 'status': 'held'}).encode()},
            {'alt-text.txt': b'\n'},
            {'article.md': files['article.md'].replace(b'(#note-1-1)', b'(#no-such-note)')},
        ):
            updated = {**files, **changes}
            digest = m.sha256(b'\0'.join(updated[name] for name in m.TEXT)).hexdigest()
            with self.assertRaises(ValueError):
                m.render({**item, 'sha256': digest}, updated)

    def test_source_and_photo_preservation(self):
        for row in queue():
            files = m.package(row)
            article, template = m.render(row, files)
            review = json.loads(files['review.json'])
            self.assertTrue(article.startswith('# ' + review['title'] + '\n'))
            self.assertIn(review['source']['url'], article)
            self.assertIn('Suggest an update', article)
            self.assertIn('%2Fknowledge%2F' + row['slug'] + '%2F', article)
            self.assertIn(files['alt-text.txt'].decode().strip(), template)
            self.assertIn('/images/weekly/' + row['slug'] + '.jpg', template)
            self.assertIn('/images/weekly/' + row['slug'] + '.png', article)
            self.assertIn('width="1080" height="1350"', article)
            self.assertLess(article.index('<figure'), article.index('## Further reading'))
            self.assertNotIn('Daily article draft', article)

    def test_route_collision(self):
        route = '/knowledge/' + queue()[0]['slug'] + '/'
        for pages, routes in [([{'route': route}], []), ([], [route])]:
            with self.assertRaises(ValueError):
                m.register({'routes': routes}, {'pages': pages}, queue())

    def test_clean_runner_in_memory(self):
        # Never enable writes in the checkout, even when these tests run on Actions.
        output = {}
        real_open = Path.open

        def capture(path, mode='r', *args, **kwargs):
            if mode in ('r', 'rb'):
                return real_open(path, mode, *args, **kwargs)
            self.assertIn(mode, ('xb', 'w'))
            self.assertNotIn(path, output)
            if mode == 'xb':
                self.assertFalse(path.exists(), path)
            result = output[path] = io.BytesIO() if mode == 'xb' else io.StringIO()
            result.close = lambda: None
            return result

        runner = dict(GITHUB_ACTIONS='true', RUNNER_OS='Linux', GITHUB_WORKSPACE=str(m.ROOT))
        with mock.patch.dict(os.environ, runner), mock.patch.object(Path, 'open', capture):
            self.assertEqual(m.materialize('2027-01-02'), [])
            self.assertFalse(output)
            routes = m.materialize('2027-01-05')
        self.assertEqual(routes, ['/knowledge/' + r['slug'] + '/' for r in queue()[:3]])
        self.assertEqual(len(output), 14)
        coast = json.loads(output[m.SITE / 'editions/coast.json'].getvalue())
        search = json.loads(output[m.SITE / 'editions/search-candidate.json'].getvalue())
        self.assertEqual(coast['daily_routes'], routes)
        self.assertEqual(coast['routes'][-3:], routes)
        self.assertEqual([p['route'] for p in search['pages'][-3:]], routes)
        self.assertTrue(all(p['decision'] == 'hold' for p in search['pages'][-3:]))
        for row in queue()[:3]:
            base = m.SITE / 'public/images/weekly' / row['slug']
            self.assertEqual(output[base.with_suffix('.png')].getvalue(), m.package(row)['poster.png'])
            self.assertTrue(output[base.with_suffix('.jpg')].getvalue().startswith(b'\xff\xd8\xff'))


if __name__ == '__main__':
    main()
