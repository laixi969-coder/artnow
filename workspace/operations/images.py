"""Reference-image generation. Never automatically retry a billable request."""
import base64
import http.client
import json
import re
import secrets
import threading

from editor_api import decode_image
from editor_vision import size_of
from storage import Problem
from . import models, atlas

_active = set()
_lock = threading.Lock()


def endpoint(row):
    protocol = row['protocol']
    if protocol=='atlas' or atlas.official(row['url']):
        if not atlas.official(row['url']):
            raise Problem('atlas_url','Atlas Cloud 协议仅支持 https://api.atlascloud.ai 官方地址。')
        scheme,host,port,_ = models.url_parts(row['url'],suffix='')
        return scheme,host,port,atlas.GENERATE
    if protocol == 'gemini':
        if not re.fullmatch(r'[a-zA-Z0-9_.-]+', row['model']):
            raise Problem('model', '请填写 Gemini 模型 ID，省略 models/ 前缀。')
        suffix = '/models/' + row['model'] + ':generateContent'
        if ':generateContent' in row['url'] and not row['url'].endswith(suffix):
            raise Problem('model', '请检查接口地址中的模型 ID，或填写基础地址。')
        return models.url_parts(row['url'], suffix=suffix, base='/v1beta')
    if protocol == 'seedream':
        return models.url_parts(row['url'], suffix='/images/generations', base='/api/v3')
    return models.url_parts(row['url'], suffix='/images/edits')


def encode(row, raw, prompt):
    headers = {'Accept':'application/json', 'Content-Type':'application/json'}
    if row['key']:
        if row['protocol'] == 'gemini':
            headers['x-goog-api-key'] = row['key']
        else:
            headers['Authorization'] = 'Bearer ' + row['key']
    if row['protocol'] == 'openai':
        boundary = secrets.token_hex(24)
        headers['Content-Type'] = 'multipart/form-data; boundary=' + boundary
        start = '--' + boundary + '\r\nContent-Disposition: form-data; name='
        body = ''.join(start + '"' + key + '"\r\n\r\n' + val + '\r\n'
                       for key,val in [('model',row['model']),('prompt',prompt),('n','1')])
        body += start + '"image"; filename="reference.jpg"\r\nContent-Type: image/jpeg\r\n\r\n'
        return headers, body.encode() + raw + ('\r\n--' + boundary + '--\r\n').encode()
    data = base64.b64encode(raw).decode()
    if row['protocol'] == 'gemini':
        payload = {'contents':[{'parts':[{'text':prompt},
                   {'inlineData':{'mimeType':'image/jpeg','data':data}}]}],
                   'generationConfig':{'responseModalities':['TEXT','IMAGE']}}
    else:
        payload = dict(model=row['model'], prompt=prompt, image='data:image/jpeg;base64,'+data,
                       response_format='b64_json', size='2K', stream=False)
    return headers, json.dumps(payload,ensure_ascii=False).encode()


def decode(protocol, data, info):
    if protocol == 'gemini':
        usage = data.get('usageMetadata') or {}
        info.update(prompt_tokens=usage.get('promptTokenCount'), completion_tokens=usage.get('candidatesTokenCount'))
        parts = data['candidates'][0]['content']['parts']
        result = next(part['inlineData']['data'] for part in parts if 'inlineData' in part and not part.get('thought'))
    else:
        usage = data.get('usage') or {}
        info.update(prompt_tokens=usage.get('input_tokens',usage.get('prompt_tokens')),
                    completion_tokens=usage.get('output_tokens',usage.get('completion_tokens')))
        result = data['data'][0]['b64_json']
    raw = base64.b64decode(result,validate=True)
    if raw.startswith(b'\x89PNG\r\n\x1a\n'):
        mime = 'png'
    elif raw.startswith(b'\xff\xd8'):
        mime = 'jpeg'
    elif raw.startswith(b'RIFF') and raw[8:12] == b'WEBP':
        mime = 'webp'
    else:
        raise ValueError
    w,h = size_of(raw)
    if len(raw)>16*1024*1024 or min(w,h)<64 or max(w,h)>4096 or max(w/h,h/w)>4:
        raise ValueError
    return 'data:image/'+mime+';base64,'+result


def generate(row, raw, prompt, info):
    scheme,host,port,path = endpoint(row)
    if atlas.official(row['url']):
        result = atlas.edit(row,raw,prompt)
        try:
            return decode('atlas',{'data':[{'b64_json':result}]},info)
        except (ValueError,TypeError,Problem,IndexError,KeyError):
            info['code'] = 'invalid_response'
            raise Problem('invalid_response','Atlas Cloud 未返回可用的内嵌图片，请到平台核对任务，避免重复计费。',502) from None
    headers,body = encode(row,raw,prompt)
    cls = http.client.HTTPSConnection if scheme=='https' else http.client.HTTPConnection
    conn = cls(host,port,timeout=180)
    try:
        conn.request('POST',path,body=body,headers=headers)
        res = conn.getresponse()
        if res.status != 200:
            info['code'] = 'HTTP ' + str(res.status)
            raise Problem('provider','生图服务返回 HTTP %d，请检查模型设置或稍后再试。'%res.status,502)
        response = res.read(24*1024*1024+1)
        try:
            if len(response)>24*1024*1024:
                raise ValueError
            return decode(row['protocol'],json.loads(response),info)
        except (ValueError,AttributeError,TypeError,KeyError,IndexError,StopIteration,Problem):
            info['code'] = 'invalid_response'
            raise Problem('invalid_response','服务未返回可用的图片数据，请检查接口格式或调整提示词。',502) from None
    except (OSError,http.client.HTTPException,UnicodeError):
        raise Problem('unavailable','生图连接中断，服务商可能已计费，请先核对记录。',502) from None
    finally:
        conn.close()


def route(h, method):
    owner = h.owner()
    cfg = h.server.ops.config
    row = cfg['image']
    enabled = row['mode']=='api'
    if method=='GET':
        policy = dict(enabled=enabled, revision=cfg['revision'])
        if enabled:
            policy.update(host=endpoint(row)[1],model=row['model'],fee=models.price(row['rates'],None,None,1))
        return h.json(policy)
    if method!='POST' or h.header('Origin') != h.origin:
        raise Problem('origin','请从工作台发起生图。',403)
    data = h.body_json()
    if not enabled or data.get('revision')!=cfg['revision']:
        raise Problem('disabled','生图设置已变更，请重新打开生成风格图。',409)
    if data.get('confirmed') is not True:
        raise Problem('confirmation','需要确认生成。',400)
    prompt = data.get('prompt')
    if not isinstance(prompt,str) or not 1<=len(prompt.strip())<=2000:
        raise Problem('prompt','请填写 1 至 2000 字的提示词。')
    image = data.get('image')
    if not isinstance(image,str) or len(image)>6*1024*1024 or not image.startswith('data:image/jpeg;base64,'):
        raise Problem('image','请提供缩小后的 JPEG 参考图。')
    _,raw = decode_image(image)
    w,height = size_of(raw)
    if not raw.startswith(b'\xff\xd8') or max(w,height)>1536 or min(w,height)<16:
        raise Problem('image','参考图尺寸不合适。')
    with _lock:
        if owner in _active:
            raise Problem('busy','上一张还在生成，请稍后再试。',409)
        _active.add(owner)
    try:
        models.bind(h.store,owner,'style-image',cfg)
        result = models.recorded('image',lambda info:generate(row,raw,prompt.strip(),info))
        return h.json({'image':result})
    finally:
        with _lock:
            _active.discard(owner)
