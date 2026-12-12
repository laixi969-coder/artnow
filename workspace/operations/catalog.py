"""Operator-only model discovery. Query only the configured host and never run inference."""
import http.client
import json
import re
import time
from urllib.parse import urlencode

from storage import Problem
from . import models, atlas

MAX_BYTES = 4 * 1024 * 1024
MAX_PAGES = 20
MAX_ITEMS = 5000


def preview(payload, saved, *, listing=False):
    """Validate just this card with the same key-reuse rules as Save. Never publish the draft."""
    role = payload.get('role')
    if role not in ('vision','text','image'):
        raise Problem('role','请选择看图、文字或生图服务。')
    if type(payload.get('revision')) is not int or payload['revision'] != saved['revision']:
        raise Problem('settings_changed','设置已更新，请刷新后再试。',409)
    draft = payload.get('draft', models.public(saved)[role])
    if not isinstance(draft,dict):
        raise Problem('draft','请检查当前配置。')
    if listing:
        if draft.get('mode') != 'api':
            raise Problem('disabled','请选择外部接口后再同步。')
        # Listing precedes the model selection. A full Gemini generation URL
        # may already name an ID, which the shared validator must match.
        match = re.search(r'/models/([a-zA-Z0-9_.-]+):generateContent/?$', str(draft.get('url','')))
        draft = dict(draft,model=match[1] if match else 'catalog',rates={})
    elif draft.get('mode') == 'off':
        raise Problem('disabled','请先选择要测试的服务。')
    return role, {**saved,role:models.checked_row(role,draft,saved)}


def endpoint(row):
    protocol = row.get('protocol','openai')
    base = {'openai':'/v1','seedream':'/api/v3','gemini':'/v1beta'}[protocol]
    scheme, host, port, path = models.url_parts(row['url'], suffix='', base=base)
    path = re.sub(r'/(?:chat/completions|images/(?:edits|generations)|models/[^/]+:generateContent)$','',path)
    if not path.endswith('/models'):
        path += '/models'
    return scheme,host,port,path


def request(scheme, host, port, path, headers, timeout):
    cls = http.client.HTTPSConnection if scheme=='https' else http.client.HTTPConnection
    conn = cls(host,port,timeout=timeout)
    try:
        conn.request('GET',path,headers=headers)
        response = conn.getresponse()
        if response.status != 200:
            raise models.http_problem(response.status, listing=True)
        raw = response.read(MAX_BYTES+1)
        if len(raw)>MAX_BYTES:
            raise Problem('size','列表超过大小限制，请手动填写模型 ID。',502)
        return json.loads(raw)
    finally:
        conn.close()


def discover(row, role):
    started = time.monotonic()
    if atlas.official(row['url']):
        entries = atlas.entries(role)
        ids = {item['model'].strip() for item in entries if isinstance(item.get('model'),str)
               and 0<len(item['model'].strip())<=128 and item['model'].isprintable()}
        if not ids:
            raise Problem('empty','Atlas Cloud 公开目录没有匹配当前用途的模型，请核对接口或稍后重试。',502)
        return {'models':sorted(ids,key=str.casefold),'source':'atlas','at':time.time(),
                'ms':round((time.monotonic()-started)*1000)}
    scheme,host,port,path = endpoint(row)
    gemini = row.get('protocol') == 'gemini'
    headers = {'Accept':'application/json','Cache-Control':'no-cache'}
    if row['key']:
        if gemini:
            headers['x-goog-api-key'] = row['key']
        else:
            headers['Authorization'] = 'Bearer ' + row['key']
    ids, tokens = set(), set()
    received = False
    params = {'pageSize':1000} if gemini else {}
    try:
        for _ in range(MAX_PAGES):
            left = 25 - (time.monotonic()-started)
            if left<=0:
                raise TimeoutError
            page = path + ('?'+urlencode(params) if params else '')
            result = request(scheme,host,port,page,headers,min(12,left))
            if isinstance(result,list):
                result = {'data':result}
            if not isinstance(result,dict) or result.get('error'):
                raise ValueError
            entries = result.get('data',result.get('models'))
            if not isinstance(entries,list):
                raise ValueError
            received = received or bool(entries)
            for entry in entries:
                value = entry
                if isinstance(entry,dict):
                    value = next((entry[k] for k in ('id','model','model_id','name')
                                  if isinstance(entry.get(k),str) and entry[k].strip()),None)
                if not isinstance(value,str):
                    continue
                value = value.strip()
                if gemini:
                    value = value.removeprefix('models/')
                if not value or len(value)>128 or not value.isprintable():
                    continue
                if value==row['key'] or (len(row['key'])>=6 and row['key'] in value):
                    continue
                if gemini and not re.fullmatch('[A-Za-z0-9_.-]+',value):
                    continue
                ids.add(value)
            if len(ids)>MAX_ITEMS:
                raise Problem('size','模型数量超出上限，请手动填写模型 ID。',502)
            # Only use opaque cursors, never follow returned URLs or redirects.
            token = result.get('nextPageToken') if gemini else result.get('last_id') if result.get('has_more') else None
            if not token and not result.get('has_more'):
                break
            if not isinstance(token,str) or not 0<len(token)<=2048 or token in tokens:
                raise ValueError
            tokens.add(token)
            params['pageToken' if gemini else 'after'] = token
        else:
            raise Problem('size','模型列表分页过多，请手动填写模型 ID。',502)
    except (TimeoutError,OSError,http.client.HTTPException) as exc:
        raise models.connection_problem(exc) from None
    except (ValueError,RecursionError):
        raise Problem('format','未收到可用的模型列表，请检查接口格式或手动填写模型 ID。',502) from None
    if not ids:
        if received:
            raise Problem('format','服务返回了列表，但没有可识别的模型 ID。请核对接口格式或手动填写。',502)
        raise Problem('empty','服务返回了空列表。请核对基础地址及模型权限，也可手动填写模型 ID。',502)
    return {'models':sorted(ids,key=str.casefold),'ms':round((time.monotonic()-started)*1000),'at':time.time()}
