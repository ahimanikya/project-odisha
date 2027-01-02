"""Resolve a release using Indian civil dates. Never publish a future package."""
import datetime as dt
import hashlib
import json
import os
import time
import urllib.request
import urllib.error
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

from materialize import QUEUE, ORIGIN, selected, package, verify, require, materialize


def today():
    return dt.datetime.now(ZoneInfo('Asia/Kolkata')).date().isoformat()


def entries(day):
    return selected(json.loads(QUEUE.read_text()), day)


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.text = []

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def handle_data(self, data):
        self.text.append(data)

    def values(self, tag, attr, **match):
        return [a.get(attr) for t, a in self.tags if t == tag and
                all(a.get(k) == v for k, v in match.items())]


def fetch(url):
    with urllib.request.urlopen(url, timeout=35) as res:
        require(res.status == 200 and res.geturl() == url, 'Unexpected response for ' + url)
        return res.read(6000000)


def live(entry, read=fetch):
    files = package(entry)
    title, alt, _, _ = verify(entry, files)
    base = '/images/weekly/' + entry['slug']
    url = ORIGIN + '/knowledge/' + entry['slug'] + '/'
    page = Page()
    page.feed(read(url).decode())
    require(page.values('link', 'href', rel='canonical') == [url], 'Canonical mismatch')
    require(title in ' '.join(page.text) and 'By Ahimanikya Satapathy' in ' '.join(page.text),
            'Article mismatch')
    require(page.values('img', 'alt', src=base+'.png', width='1080', height='1350') == [alt],
            'Poster markup mismatch')
    jpg = ORIGIN + base + '.jpg'
    require(page.values('meta','content',property='og:image') == [jpg], 'Wrong sharing image')
    require(read(ORIGIN + base + '.png') == files['poster.png'], 'Live poster mismatch')
    jpeg = read(jpg)
    require(jpeg.startswith(b'\xff\xd8\xff') and jpeg.endswith(b'\xff\xd9'), 'Invalid JPEG')
    print('Verified', entry['number'], url, hashlib.sha256(jpeg).hexdigest())
    return url, jpg, files['caption.txt'].decode().strip(), alt


def release():
    day = today()
    current = entries(day)
    if os.environ['GITHUB_EVENT_NAME'] == 'workflow_dispatch':
        # Manual website work may retain daily pages but must not unlock a new one.
        day = '2027-01-02'
        for entry in reversed(current):
            try:
                live(entry)
            except urllib.error.HTTPError as exc:
                if exc.code != 404 or exc.url != ORIGIN + '/knowledge/' + entry['slug'] + '/':
                    raise
            else:
                day = entry['date']
                break
    elif os.environ['GITHUB_EVENT_NAME'] == 'schedule':
        require(os.environ['GITHUB_SHA'] == os.environ.get('REVIEWED_MAIN'),
                'Scheduled release needs a reviewed main revision')
        if not current or current[-1]['date'] != day:
            print('No approved article due on', day)
            return
        if len(current) > 1:
            live(current[-2])
        if dt.datetime.now(ZoneInfo('Asia/Kolkata')).hour < 3:
            raise ValueError('Too early for the daily release')
        try:
            live(current[-1])
        except urllib.error.HTTPError as exc:
            if exc.code != 404 or exc.url != ORIGIN + '/knowledge/' + current[-1]['slug'] + '/':
                raise
        else:
            print('Already live')
            return
    else:
        raise ValueError('Unsupported trigger')
    with open(os.environ['GITHUB_OUTPUT'], 'a') as out:
        print('through=' + day, file=out)


if __name__ == '__main__':
    import sys
    mode = sys.argv[1]
    if mode == 'select':
        release()
    elif mode == 'verify':
        batch = entries(sys.argv[2])
        if batch:
            for attempt in range(8):
                try:
                    live(batch[-1])
                    break
                except (OSError, ValueError):
                    if attempt == 7:
                        raise
                    time.sleep(25)
    elif mode == 'preview':
        print(materialize('9999-12-31'))
    else:
        raise ValueError('Unknown mode')
