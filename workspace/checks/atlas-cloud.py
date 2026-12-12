"""Run in the installed workbench with python3 -B checks/atlas-cloud.py. No network."""
import base64
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from operations import atlas, catalog, images, models
from storage import Problem


class AtlasCloud(unittest.TestCase):
    def setUp(self):
        self.key = 'fixture-only'
        self.base = 'https://api.atlascloud.ai/api/v1'
        self.row = dict(url=self.base,mode='api',key=self.key,model='fixture/edit',protocol='atlas')
        self.photo = (ROOT/'editor_assets/alpine.jpg').read_bytes()
        self.image = dict(type='Image',categories=['IMAGE-TO-IMAGE'],display_console=True,model='fixture/edit',
                          schema='https://static.atlascloud.ai/model/schema/fixture-edit.json')
        self.text = dict(type='Text',display_console=True,model='fixture/text',input_modalities=['text'],
                         output_modalities=['text'],supported_protocols=['openai.chat.completions'])

    def test_discovery(self):
        rows = [self.image,self.text,dict(self.text,model='fixture/vision',input_modalities=['text','image']),
                dict(self.image,model='private/edit',display_console=False),
                dict(self.image,model='other/edit',categories=['TEXT-TO-IMAGE']),
                dict(self.image,model='other/segmentation'),dict(self.text,model='not-chat',supported_protocols=[])]
        with patch.object(atlas,'fetch',return_value={'data':rows}) as get:
            for base in ['/api/v1','/v1','/','/api/v1/models','/v1/chat/completions']:
                url='https://api.atlascloud.ai'+base
                for role,expected in [('vision',['fixture/vision']),('text',['fixture/text','fixture/vision']),
                                      ('image',['fixture/edit'])]:
                    row={'url':url,'mode':'api','protocol':'gemini','key':self.key}
                    _,cfg=catalog.preview({'role':role,'revision':0,'draft':row},models.DEFAULTS,listing=True)
                    self.assertEqual(catalog.discover(cfg[role],role)['models'],expected)
                    get.assert_called_with('/api/v1/models')
                    if role=='image':
                        self.assertEqual(cfg['image']['protocol'],'atlas')
                        self.assertEqual(images.endpoint(cfg[role])[-1],atlas.GENERATE)
                    else:
                        self.assertEqual(models.url_parts(cfg[role]['url'])[-1],'/v1/chat/completions')
        with self.assertRaises(Problem):
            models.checked_row('image',dict(self.row,url='https://api.atlascloud.ai.invalid/api/v1'),models.DEFAULTS)

    def test_check(self):
        with patch.object(atlas,'fetch',return_value={'object':'balance','available':{'value':'100'}}) as get:
            self.assertEqual(atlas.verify(self.row),{'ok':True})
            get.assert_called_once_with('/public/v1/balance',key=self.key)
        with patch.object(atlas,'fetch') as get:
            for invalid in [dict(self.row,key=''),dict(self.row,url='https://example.com/v1')]:
                with self.assertRaises(Problem):
                    atlas.verify(invalid)
            get.assert_not_called()

    def test_job(self):
        encoded=base64.b64encode(self.photo).decode()
        for name in ['reference_images','images','image_urls']:
            schema={'properties':{name:{'type':'array'},'enable_base64_output':{'type':'boolean'},'prompt':{}},
                    'required':['prompt','model',name]}
            responses=[{'data':[self.image]},{'components':{'schemas':{'Input':schema}}},
                       {'data':{'download_url':'https://static.atlascloud.ai/reference.jpg'}},
                       {'data':{'id':'job-1','status':'starting'}},{'data':{'status':'processing'}},
                       {'data':{'status':'completed','outputs':['data:image/jpeg;base64,'+encoded]}}]
            with patch.object(atlas,'fetch',side_effect=responses) as request, patch.object(atlas.time,'sleep'):
                self.assertEqual(images.generate(self.row,self.photo,'prompt',{}),'data:image/jpeg;base64,'+encoded)
                calls=request.call_args_list
                self.assertEqual([c.args[0] for c in calls],[atlas.CATALOG,'/model/schema/fixture-edit.json',
                    '/api/v1/model/uploadMedia',atlas.GENERATE,'/api/v1/model/prediction/job-1','/api/v1/model/prediction/job-1'])
                self.assertEqual(calls[1].kwargs,{'static':True})
                self.assertNotIn('key',calls[0].kwargs)
                self.assertTrue(all(c.kwargs['key']==self.key for c in calls[2:]))
                self.assertEqual(json.loads(calls[3].kwargs['body']),{
                    'model':'fixture/edit','prompt':'prompt',name:['https://static.atlascloud.ai/reference.jpg'],
                    'enable_base64_output':True})

    def test_preflight_and_no_retry(self):
        with patch.object(atlas,'fetch',return_value={'data':[dict(self.image,schema='https://example.com/other')]}) as get:
            with self.assertRaises(Problem):
                images.generate(self.row,self.photo,'prompt',{})
            get.assert_called_once_with(atlas.CATALOG)
        with patch.object(atlas,'image_input',return_value=('images',True)):
            for job in [{'id':'../unexpected','status':'processing'},{'status':'failed'},
                        {'status':'completed','outputs':['https://example.com/image.jpg']}]:
                with patch.object(atlas,'fetch',side_effect=[{'url':'https://example.org/tmp'},{'data':job}]) as get:
                    with self.assertRaises(Problem):
                        images.generate(self.row,self.photo,'prompt',{})
                    self.assertEqual(get.call_count,2)


if __name__=='__main__':
    unittest.main()
