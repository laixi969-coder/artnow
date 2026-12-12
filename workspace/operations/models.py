"""Per-request model routing and usage accounting. No content is stored in the usage log."""
from contextvars import ContextVar
import hashlib
import http.client
import ipaddress
import json
import math
import os
import re
import time
from urllib.parse import urlsplit

from storage import Problem
from . import agent

CURRENT = ContextVar('artnow_request', default=None)
SCHEMA = """
CREATE TABLE IF NOT EXISTS model_usage(
 id INTEGER PRIMARY KEY,at REAL NOT NULL, owner TEXT REFERENCES accounts(id) ON DELETE SET NULL,
 role TEXT NOT NULL, model TEXT NOT NULL, provider TEXT NOT NULL, task TEXT NOT NULL,
 ok INTEGER NOT NULL, duration REAL NOT NULL, input_tokens INTEGER, output_tokens INTEGER,
 images INTEGER NOT NULL, cost REAL, prices TEXT NOT NULL, error TEXT NOT NULL, skill TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS model_usage_at ON model_usage(at);
CREATE TABLE IF NOT EXISTS admin_changes(at REAL NOT NULL, details TEXT NOT NULL);
"""
PRICES = ('input','output','call','image')
VISION_NAME = 'Qwen3-VL-2B-Instruct'
LOCAL_TEXT = os.getenv('ARTNOW_LOCAL_MODEL','artnow-local-copy')
LOCAL_URL = os.getenv('ARTNOW_LOCAL_MODEL_URL','http://127.0.0.1:18891/v1').rstrip('/')
DEFAULTS = {'skill':True, 'refine':False, 'budget':None, 'revision':0,
            'image':{'mode':'off','protocol':'openai','model':'','url':'','key':'','rates':{}},
            'vision':{'mode':'local','model':VISION_NAME,'url':'','key':'','rates':{}},
            'text':{'mode':'local','model':LOCAL_TEXT,'url':LOCAL_URL,'key':'','rates':{}}}


def bind(store, owner, task, config):
    CURRENT.set((store, owner, task, config))


def config():
    return CURRENT.get()[3] if CURRENT.get() else DEFAULTS


def check_text_policy(path, data):
    cfg = config()
    if (path in ('/v1/copy','/v1/copy/selection','/v1/copy/variant') and
            cfg['text']['mode']=='api' and data.pop('artnowRevision',None) != cfg['revision']):
        raise Problem('settings_changed','文字服务已变更，请刷新后再试。',409)


def url_parts(raw, local=False, suffix='/chat/completions', base='/v1'):
    try:
        u = urlsplit(raw)
        if (not u.hostname or u.username is not None or u.password is not None or u.query or
                u.fragment or re.search(r'[\s\\%]',raw) or len(raw)>500):
            raise ValueError
        host = u.hostname.lower()
        try:
            loopback = host == 'localhost' or ipaddress.ip_address(host).is_loopback
        except ValueError:
            loopback = False
        if (u.scheme != 'https' and not (u.scheme=='http' and loopback)) or (local and not loopback):
            raise ValueError
        path = u.path.rstrip('/') or base
        if not path.endswith(suffix):
            path += suffix
        return u.scheme,host,u.port or (443 if u.scheme == 'https' else 80),path
    except (ValueError, TypeError):
        raise Problem('invalid_url','模型接口请填写 HTTPS 地址或本机回环地址，不含密钥、参数或片段。') from None


def public(config):
    result = dict(config)
    for role in ('vision','text','image'):
        model = dict(config[role])
        model['hasKey'] = bool(model.pop('key', ''))
        result[role] = model
    return result


def amount(value):
    if value in ('', None):
        return None
    if type(value) not in (int,float) or not math.isfinite(value) or not 0 <= value <= 1e9:
        raise Problem('price','单价和预算必须是非负数。')
    return float(value)


def checked(payload, old):
    if payload.get('revision') != old['revision']:
        raise Problem('conflict','设置已更新，请刷新后重新编辑。',409)
    result = {'skill':payload.get('skill') is True,'refine':payload.get('refine') is True,
              'budget':amount(payload.get('budget')),'revision':old['revision']+1}
    for role in ('vision','text','image'):
        row = payload.get(role, DEFAULTS['image'] if role=='image' and old['image']['mode']=='off' else None)
        if not isinstance(row,dict) or row.get('mode') not in ('local','api','off'):
            raise Problem('mode','请检查模型运行方式。')
        mode = row['mode']
        model = str(row.get('model','')).strip()
        url = str(row.get('url','')).strip().rstrip('/')
        key = str(row.get('key') or '').strip()
        if role == 'image':
            protocol = row.get('protocol','openai')
            if mode=='local' or protocol not in ('openai','seedream','gemini'):
                raise Problem('protocol','请选择支持的生图接口。')
        if mode == 'local':
            model, url = DEFAULTS[role]['model'], DEFAULTS[role]['url']
        if mode == 'api':
            if not model or len(model)>128 or any(ord(c)<32 for c in model):
                raise Problem('model','请输入模型 ID。')
            if role == 'image':
                from .images import endpoint
                endpoint(dict(url=url,model=model,protocol=protocol))
            else:
                url_parts(url)
            # Never reuse a stored credential on a different endpoint.
            if not key and not row.get('clearKey') and url == old[role]['url'] and (
                    role != 'image' or old[role]['protocol'] == protocol):
                key = old[role]['key']
            if key and not re.fullmatch(r'[!-~]{1,2048}',key):
                raise Problem('key','密钥格式无效。')
        else:
            key = ''
            if mode == 'off':
                model,url = '', ''
        rates = row.get('rates',{})
        if not isinstance(rates,dict):
            raise Problem('rates','费用参数无效。')
        result[role] = dict(mode=mode,model=model,url=url,key=key,
                            rates={k:amount(rates.get(k)) for k in PRICES})
        if role == 'image':
            result[role]['protocol'] = protocol
    if result['refine'] and result['text']['mode']=='off':
        raise Problem('disabled','启用二次润色前请选择文字模型。')
    return result


def text_target():
    cfg = config()['text']
    if cfg['mode']=='off' or os.environ.get('ARTNOW_RULES_ONLY')=='1':
        return None
    return (*url_parts(cfg['url'],cfg['mode']=='local'),cfg['model'])


def revision():
    return str(config()['revision']) + ':' + agent.VERSION


def token(n):
    return n if type(n) is int and 0 <= n <= 10**10 else None


def price(rates, incoming, outgoing, images):
    if not any(rates.get(k) is not None for k in PRICES):
        return None
    if (rates.get('input') and incoming is None) or (rates.get('output') and outgoing is None):
        return None
    return ((rates.get('call') or 0) + images * (rates.get('image') or 0) +
            ((incoming or 0)*(rates.get('input') or 0) + (outgoing or 0)*(rates.get('output') or 0))/1e6)


def recorded(role, fn, *, operation='', fallback=False):
    ctx = CURRENT.get()
    if not ctx:
        return fn({})
    store,owner,task,cfg = ctx
    row = cfg[role]
    provider = 'system' if fallback else row['mode']
    name = 'Vision / 色彩推荐' if fallback else row['model']
    rates = {} if fallback else row['rates']
    info = {}
    start = time.monotonic()
    error = ''
    try:
        return fn(info)
    except Exception as exc:
        error = info.get('code') or type(exc).__name__
        raise
    finally:
        ms = round((time.monotonic()-start)*1000)
        incoming, outgoing = token(info.get('prompt_tokens')), token(info.get('completion_tokens'))
        images = int(role=='vision' or (role=='image' and not error))
        cost = price(rates,incoming,outgoing,images) if not error or incoming is not None else None
        with store.write() as db:
            # An account may have been removed while the provider was working.
            # Retain the billable attempt without recreating its owner.
            if owner and not db.execute("SELECT 1 FROM accounts WHERE id=?", (owner,)).fetchone():
                owner = None
            db.execute("""INSERT INTO model_usage(at,owner,role,model,provider,task,ok,duration,input_tokens,
                       output_tokens,images,cost,prices,error,skill) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                       (time.time(),owner,role,name,provider,'test' if task=='test' else operation or task,int(not error),ms,incoming,
                        outgoing,images,cost,json.dumps(rates),error,agent.VERSION if cfg['skill'] and not fallback and role!='image' else ''))


def decode_completion(response, info, validate):
    data = json.loads(response.read(512*1024))
    if isinstance(data.get('usage'),dict):
        info.update({k:data['usage'].get(k) for k in ('prompt_tokens','completion_tokens')})
    text = data['choices'][0]['message']['content']
    if isinstance(text,list):
        text = ''.join(p['text'] for p in text if p.get('type')=='text')
    text = re.sub(r'^\s*<think>.*?</think>', '', text, flags=re.S).strip()
    return validate(json.loads(text[text.index('{'):text.rindex('}')+1]))


def complete(role, messages, schema, validate, *, operation='', limit=900, response_format=None):
    cfg = config()[role]
    scheme,host,port,path = url_parts(cfg['url'],cfg['mode']=='local')
    connection = http.client.HTTPSConnection if scheme=='https' else http.client.HTTPConnection
    body = dict(model=cfg['model'],messages=messages,temperature=.65,max_tokens=limit,stream=False)
    body['response_format'] = response_format or {'type':'json_schema','json_schema':{
        'name':'poster_copy','strict':True,'schema':schema}}
    headers = {'Content-Type':'application/json','Accept':'application/json'}
    if cfg['key']:
        headers['Authorization'] = 'Bearer ' + cfg['key']

    def request(info):
        conn = connection(host,port,timeout=60)
        try:
            conn.request('POST',path,body=json.dumps(body,ensure_ascii=False).encode(),headers=headers)
            response = conn.getresponse()
            if response.status != 200:
                info['code'] = 'HTTP ' + str(response.status)
                if response.status in (400,422):
                    raise UnsupportedFormat
                raise ValueError('model service')
            return decode_completion(response,info,validate)
        finally:
            conn.close()
    try:
        return recorded(role,request,operation=operation)
    except UnsupportedFormat:
        body.pop('response_format')
        return recorded(role,request,operation=operation)


class UnsupportedFormat(ValueError):
    pass


def text_chat(body):
    try:
        body['messages'][0]['content'] += '\n' + agent.instructions(config()['skill'], short=True)
        def validate(data):
            if not isinstance(data,dict) or not isinstance(data.get('candidates'),list):
                raise ValueError
            return data
        return complete('text',body['messages'],None,validate,limit=body['max_tokens'],
                        response_format=body['response_format'])
    except (OSError,http.client.HTTPException,ValueError,KeyError,TypeError,IndexError,AttributeError):
        return None
