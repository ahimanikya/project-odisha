"""No network or social changes in these checks."""
import datetime as dt
import json
import os
from pathlib import Path
import sys
from unittest import TestCase, main
from unittest.mock import patch, mock_open
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parent))
import release as r
import social as s

DAY='2027-01-03'
NOW=dt.datetime(2027,1,3,7,tzinfo=s.IST)
ITEM=r.entries(DAY)[-1]
URL=r.ORIGIN+'/knowledge/'+ITEM['slug']+'/'
PHOTO=r.ORIGIN+'/images/weekly/'+ITEM['slug']+'.jpg'
CAP='First line\n'+URL
ENV={'GITHUB_EVENT_NAME':'schedule','GITHUB_REF':'refs/heads/main','GITHUB_ACTOR':'ahimanikya',
     'GITHUB_REPOSITORY':s.REPO,'GITHUB_SHA':'ok','REVIEWED_MAIN':'ok','GITHUB_OUTPUT':'test',
     'CLAIM_ID':'111','READY_DATE':DAY,'CLAIM':s.claim_name(ITEM,'facebook'),'GH_TOKEN':'test'}


class Website(TestCase):
    def test_missing_image_is_not_a_missing_article(self):
        for trigger in ('schedule','workflow_dispatch'):
            with patch.dict(os.environ,{**ENV,'GITHUB_EVENT_NAME':trigger}), patch.object(r,'today',return_value=DAY), \
                    patch.object(r,'live',side_effect=HTTPError(PHOTO,404,'',{},None)), self.assertRaises((HTTPError,ValueError)):
                r.release()

    def test_manual_never_unlocks_tomorrow(self):
        with patch.dict(os.environ,{**ENV,'GITHUB_EVENT_NAME':'workflow_dispatch'}), patch.object(r,'today',return_value=DAY), \
                patch.object(r,'live',side_effect=HTTPError(URL,404,'',{},None)),patch('builtins.open',mock_open()) as f:
            r.release()
            f().write.assert_any_call('through=2027-01-02')

    def test_wrong_head(self):
        with patch.dict(os.environ,{**ENV,'REVIEWED_MAIN':'other'}), self.assertRaises(ValueError):
            r.release()

    def test_live_markup(self):
        files=r.package(ITEM)
        title,alt,_,_=r.verify(ITEM,files)
        markup=f'<link rel="canonical" href="{URL}"><meta property="og:image" content="{PHOTO}"><h1>{title}</h1><i>By Ahimanikya Satapathy</i><img src="/images/weekly/{ITEM["slug"]}.png" width="1080" height="1350" alt="{alt}">'
        responses={URL:markup.encode(),PHOTO:b'\xff\xd8\xff\xff\xd9',PHOTO[:-3]+'png':files['poster.png']}
        self.assertEqual(r.live(ITEM,responses.get)[0],URL)
        responses[URL]=markup.replace('canonical','invalid').encode()
        with self.assertRaises(ValueError):
            r.live(ITEM,responses.get)


class Social(TestCase):
    def test_wrong_page_or_account(self):
        for page in ({'id':'other'}, {'id':s.PAGE,'name':'Project Odisha','instagram_business_account':{'username':'other'}}):
            with patch.object(s,'graph',return_value=page), self.assertRaises(ValueError):
                s.accounts()

    def test_photo_requests(self):
        with patch.object(s,'graph',return_value={'id':'42'}) as graph:
            s.publish('facebook','11',PHOTO,CAP,'alt')
            graph.assert_called_once_with(s.PAGE+'/photos',{'url':PHOTO,'caption':CAP,'alt_text_custom':'alt'})
        with patch.object(s,'graph',side_effect=[{'id':'12'},{'status_code':'FINISHED'},{'id':'13'}]) as graph:
            s.publish('instagram','11',PHOTO,CAP,'alt')
            self.assertEqual(graph.call_args_list[0].args,('11/media',{'image_url':PHOTO,'caption':CAP,'alt_text':'alt'}))
            self.assertEqual(graph.call_args_list[-1].args,('11/media_publish',{'creation_id':'12'}))

    def test_no_duplicate_or_ambiguous_resubmission(self):
        self.assertEqual(s.existing([{'message':CAP,'permalink_url':'link'}],URL,CAP),'link')
        with self.assertRaises(ValueError):
            s.existing([{'caption':'First line'}],URL,CAP)

    def test_safe_stop_or_publish(self):
        for mode,env,expect in [('prepare',ENV,False),('publish',{**ENV,'CLAIM':'wrong'},False),
                                ('publish',{**ENV,'GITHUB_EVENT_NAME':'workflow_dispatch'},False),('publish',ENV,True)]:
            with patch.dict(os.environ,env),patch.object(s,'accounts',return_value='11'), \
                patch.object(s,'recent',side_effect=[[],[{'message':CAP,'permalink_url':'https://www.facebook.com/test'}]]), \
                patch.object(s,'live',return_value=(URL,PHOTO,CAP,'alt')),patch.object(r,'fetch',return_value=b'photo'), \
                patch.object(s,'jpeg',return_value=b'photo'),patch.object(s,'request',return_value={'total_count':1}), \
                patch.object(s,'receipt'),patch.object(s,'publish') as publish:
                if expect:
                    s.run(mode,'facebook',NOW)
                    publish.assert_called_once()
                else:
                    with self.assertRaises(ValueError):
                        s.run(mode,'facebook',NOW)
                    publish.assert_not_called()

    def test_read_only_and_early(self):
        with patch.object(s,'accounts'),patch.object(s,'recent'),patch.object(s,'publish') as publish:
            s.run('check','instagram',NOW)
            with self.assertRaises(ValueError):
                s.run('prepare','facebook',NOW.replace(hour=6))
            publish.assert_not_called()


if __name__=='__main__':
    main()
