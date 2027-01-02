"""Daily Meta publication. Never print authentication data or raw API responses."""
import argparse
import datetime as dt
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

from materialize import jpeg, package, require
from release import entries, live

PAGE = '1478494368691042'
USERNAME = 'project_odisha'
API = 'https://graph.facebook.com/v27.0/'
REPO = 'ahimanikya/project-odisha'
IST = ZoneInfo('Asia/Kolkata')


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def request(url, token, body=None):
    require(token, 'Publishing credential is missing')
    data = None if body is None else urllib.parse.urlencode(body).encode()
    req = urllib.request.Request(url, data=data, headers={'Authorization': 'Bearer ' + token})
    try:
        with urllib.request.build_opener(NoRedirect).open(req, timeout=45) as response:
            result = json.load(response)
    except urllib.error.HTTPError as e:
        raise RuntimeError('Service returned HTTP ' + str(e.code)) from None
    require(isinstance(result, dict) and 'error' not in result, 'Unexpected service response')
    return result


def graph(path, body=None):
    return request(API + path, os.getenv('META_PAGE_TOKEN'), body)


def accounts():
    page = graph('me?fields=id,name,instagram_business_account{id,username}'.replace('{','%7B').replace('}','%7D'))
    require(page.get('id') == PAGE and page.get('name') == 'Project Odisha', 'Wrong Facebook Page')
    ig = page.get('instagram_business_account', {})
    require(ig.get('username') == USERNAME and re.fullmatch('[0-9]+', ig.get('id', '')),
            'Connect the professional @project_odisha account to this Page')
    print('Verified Project Odisha Page and @project_odisha')
    return ig['id']


def recent(channel, ig):
    path = ig + '/media?fields=caption,permalink' if channel == 'instagram' else PAGE + '/posts?fields=message,permalink_url'
    rows = graph(path + '&limit=40').get('data')
    require(isinstance(rows, list), 'Cannot check existing posts')
    return rows


def existing(rows, url, caption):
    for row in rows:
        text = row.get('caption') or row.get('message') or ''
        if url in text or caption.splitlines()[0] in text:
            link = row.get('permalink') or row.get('permalink_url')
            require(link and url in text, 'Possible duplicate needs review')
            return link


def claim_name(entry, channel):
    return f"daily-{entry['number']}-{channel}-submission"


def output(name, value):
    require('\n' not in str(value) and '\r' not in str(value), 'Invalid output')
    with open(os.environ['GITHUB_OUTPUT'], 'a') as f:
        print(f'{name}={value}', file=f)


def receipt(channel, link, entry):
    target = urllib.parse.urlsplit(link)
    allowed = {'instagram.com','www.instagram.com'} if channel == 'instagram' else {'www.facebook.com','facebook.com'}
    require(target.scheme == 'https' and target.hostname in allowed and not re.search(r'[\s<>]',link),
            'Unexpected publication link')
    print(channel, link)
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as f:
        print(f"Post {entry['number']} · {channel} · <{link}>", file=f)


def publish(channel, ig, jpg, caption, alt):
    if channel == 'facebook':
        result = graph(PAGE + '/photos', {'url':jpg, 'caption':caption, 'alt_text_custom':alt})
    else:
        container = graph(ig + '/media', {'image_url':jpg, 'caption':caption, 'alt_text':alt})['id']
        require(container.isdigit(), 'Invalid container')
        for _ in range(18):
            status = graph(container + '?fields=status_code')['status_code']
            if status == 'FINISHED':
                break
            require(status == 'IN_PROGRESS', 'Instagram processing failed')
            time.sleep(10)
        else:
            raise RuntimeError('Instagram processing timed out')
        result = graph(ig + '/media_publish', {'creation_id':container})
    require(result.get('id'), 'Unknown publication outcome. Check the live account.')


def run(mode, channel, now):
    ig = accounts()
    rows = recent(channel, ig)
    if mode == 'check':
        print('Read-only account check complete', channel)
        return
    date = now.date().isoformat()
    queue = entries(date)
    require(queue and queue[-1]['date'] == date, 'No reviewed story for this date')
    require(now.hour >= 7, 'Before 7 AM IST')
    entry = queue[-1]
    url, jpg, caption, alt = live(entry)
    # Repeat the conversion from the reviewed PNG using the identical locked Linux toolchain.
    from release import fetch
    require(fetch(jpg) == jpeg(package(entry)['poster.png']), 'Sharing JPEG differs from approved art')
    link = existing(rows, url, caption)
    if link:
        receipt(channel,link,entry)
        return
    claim = claim_name(entry, channel)
    if mode == 'prepare':
        artifacts = request('https://api.github.com/repos/'+REPO+'/actions/artifacts?name='+claim,
                            os.environ['GH_TOKEN'])
        require(artifacts.get('total_count') == 0, 'Prior submission pending verification. Inspect the account.')
        output('claim',claim)
        output('date',date)
        with open(os.environ['RUNNER_TEMP']+'/submission.txt','x') as f:
            print(date,channel,entry['number'],url,os.environ['GITHUB_RUN_ID'],file=f)
        return
    require(mode == 'publish' and os.getenv('CLAIM') == claim and os.getenv('READY_DATE') == date
            and os.getenv('GITHUB_REF') == 'refs/heads/main' and os.getenv('GITHUB_REPOSITORY') == REPO
            and os.getenv('GITHUB_EVENT_NAME') == 'schedule' and os.getenv('GITHUB_ACTOR') == 'ahimanikya'
            and os.getenv('GITHUB_SHA') == os.environ['REVIEWED_MAIN'] and os.environ.get('CLAIM_ID','').isdigit(),
            'No valid daily authorization')
    publish(channel, ig, jpg, caption, alt)
    for _ in range(10):
        link = existing(recent(channel, ig), url, caption)
        if link:
            receipt(channel,link,entry)
            return
        time.sleep(6)
    raise RuntimeError('Submitted. Inspect the live post before considering any retry.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('mode',choices=['check','prepare','publish'])
    parser.add_argument('channel',choices=['instagram','facebook'])
    args = parser.parse_args()
    run(args.mode,args.channel,dt.datetime.now(IST))
