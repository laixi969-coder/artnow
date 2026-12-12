"""Atlas Cloud has a public catalog, OpenAI chat and a separate asynchronous image API."""
import http.client
import json
import re
import secrets
import time
from urllib.parse import urlsplit

from storage import Problem

HOST = 'api.atlascloud.ai'
STATIC = 'static.atlascloud.ai'
CATALOG = '/api/v1/models'
GENERATE = '/api/v1/model/generateImage'
PATHS = {'','/v1','/api/v1',CATALOG,'/v1/models','/v1/chat/completions',
         '/api/v1/chat/completions',GENERATE}


def official(url):
    try:
        u = urlsplit(url)
        return u.scheme == 'https' and u.netloc.lower() in (HOST, HOST+':443')
    except ValueError:
        return False


def check_path(path):
    if path.rstrip('/') not in PATHS:
        raise Problem('atlas_path','Atlas Cloud 请填写 https://api.atlascloud.ai/api/v1 或 https://api.atlascloud.ai/v1。')


def supports(entry, role):
    if not isinstance(entry,dict) or entry.get('display_console') is not True:
        return False
    if role == 'image':
        # Exclude text-only, video-reference, segmentation and multi-output workflows.
        return (entry.get('type')=='Image' and 'IMAGE-TO-IMAGE' in (entry.get('categories') or [])
                and re.search(r'/(?:image-edit|edit(?:-developer|-ultra)?)$',str(entry.get('model',''))) is not None)
    return (entry.get('type')=='Text' and 'openai.chat.completions' in (entry.get('supported_protocols') or [])
            and 'text' in (entry.get('output_modalities') or [])
            and ('image' if role=='vision' else 'text') in (entry.get('input_modalities') or []))


def fetch(path, *, key='', body=None, content_type='application/json', timeout=15, static=False, large=False):
    from . import models
    headers = {'Accept':'application/json','User-Agent':'ArtNow/1.0','Cache-Control':'no-cache'}
    if key and not static:
        headers['Authorization'] = 'Bearer '+key
    if body is not None:
        headers['Content-Type'] = content_type
    conn = http.client.HTTPSConnection(STATIC if static else HOST,timeout=timeout)
    try:
        conn.request('POST' if body is not None else 'GET',path,body,headers)
        res = conn.getresponse()
        if not 200<=res.status<300:
            raise models.http_problem(res.status,listing=path==CATALOG)
        limit = (24 if large else 6)*1024*1024
        raw = res.read(limit+1)
        if len(raw)>limit:
            raise Problem('size','Atlas Cloud 返回内容过大。',502)
        data = json.loads(raw)
        if not isinstance(data,dict):
            raise ValueError
        code = data.get('code',200)
        if str(code) not in ('0','200') or data.get('error'):
            if str(code) in ('401','402','403','429'):
                raise models.http_problem(int(code))
            raise Problem('provider','Atlas Cloud 请求失败，请核对密钥、权限和模型。',502)
        return data
    except (OSError,http.client.HTTPException) as exc:
        raise models.connection_problem(exc) from None
    except (ValueError,RecursionError):
        raise Problem('format','Atlas Cloud 未返回有效数据。',502) from None
    finally:
        conn.close()


def entries(role):
    rows = fetch(CATALOG).get('data')
    if not isinstance(rows,list):
        raise Problem('format','Atlas Cloud 目录结构无法识别，请稍后重试。',502)
    return [row for row in rows if supports(row,role)]


def verify(row):
    if not official(row['url']) or not row['key']:
        raise Problem('key','请填写 Atlas Cloud 官方地址和模型 API 密钥。')
    data = fetch('/public/v1/balance',key=row['key'])
    account = data.get('data',data)
    if not isinstance(account,dict) or not (account.get('object')=='balance' or 'balance' in account):
        raise Problem('key','未能验证模型密钥，请检查权限。',502)
    # Never send billing details to the browser or put them in the usage log.
    return {'ok':True}


def image_input(model):
    entry = next((item for item in entries('image') if item.get('model')==model),None)
    if not entry:
        raise Problem('model','请从 Atlas Cloud 目录选择支持参考图的编辑模型。')
    # Read public schema metadata only from the official static host, without a credential.
    match = re.fullmatch(r'https://static\.atlascloud\.ai(/model/schema/[a-zA-Z0-9_.-]+\.json)',
                         str(entry.get('schema','')))
    if not match:
        raise Problem('schema','无法核对该模型的输入格式，未提交生图。',502)
    try:
        schema = fetch(match[1],static=True)['components']['schemas']['Input']
        props = schema['properties']
        field = next(k for k in ('images','reference_images','image_urls','image','image_url')
                     if props.get(k,{}).get('type') in ('array','string'))
        if (set(schema['required'])-{'model','prompt',field} or 'prompt' not in props or
                props.get('enable_base64_output',{}).get('type')!='boolean' or
                props.get(field,{}).get('minItems',1)>1):
            raise ValueError
        return field,props[field]['type']=='array'
    except (KeyError,TypeError,ValueError,AttributeError,StopIteration):
        raise Problem('schema','此模型暂不支持单张参考图和内嵌图片返回，请换一个编辑模型。未提交生图。',502) from None


def edit(row, raw, prompt):
    key = row['key']
    if not key or not official(row['url']):
        raise Problem('key','请先配置 Atlas Cloud 模型密钥和官方地址。')
    field,multiple = image_input(row['model'])
    boundary = secrets.token_hex(24)
    upload = (('--'+boundary+'\r\nContent-Disposition: form-data; name="file"; filename="reference.jpg"\r\n'
               'Content-Type: image/jpeg\r\n\r\n').encode()+raw+('\r\n--'+boundary+'--\r\n').encode())
    result = fetch('/api/v1/model/uploadMedia',key=key,body=upload,timeout=35,
                   content_type='multipart/form-data; boundary='+boundary)
    media = result.get('data',result)
    url = (media.get('download_url') or media.get('url')) if isinstance(media,dict) else None
    if not isinstance(url,str) or not url.startswith('https://') or len(url)>8192:
        raise Problem('upload','Atlas Cloud 未返回有效的参考图地址，未提交生图。',502)
    payload = {'model':row['model'],'prompt':prompt,field:[url] if multiple else url,'enable_base64_output':True}
    # Never resubmit a paid job. Ignore provider-supplied polling or download URLs.
    deadline = time.monotonic()+180
    job = fetch(GENERATE,key=key,body=json.dumps(payload).encode(),timeout=60,large=True).get('data')
    ident = job.get('id') if isinstance(job,dict) else None
    while isinstance(job,dict):
        status = job.get('status')
        if status in ('failed','cancelled','canceled','timeout'):
            raise Problem('generation','Atlas Cloud 生图任务未完成，请在平台核对任务和账单。',502)
        outputs = job.get('outputs')
        if status in ('completed','succeeded') or (not status and outputs):
            if isinstance(outputs,list) and outputs and isinstance(outputs[0],str):
                return outputs[0].split(',',1)[-1] if outputs[0].startswith('data:image/') else outputs[0]
            break
        if not isinstance(ident,str) or not re.fullmatch('[a-zA-Z0-9_-]{1,180}',ident):
            break
        if time.monotonic()+2>=deadline:
            raise Problem('timeout','生图仍在处理中，请先到 Atlas Cloud 核对任务，避免重复计费。',504)
        time.sleep(2)
        job = fetch('/api/v1/model/prediction/'+ident,key=key,timeout=min(25,max(1,deadline-time.monotonic())),
                    large=True).get('data')
    raise Problem('generation','未收到可用的生图结果，请在 Atlas Cloud 核对任务。',502)
