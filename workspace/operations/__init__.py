"""ArtNow local operator API. Browser identities never confer operator privileges."""
from collections import deque
import hashlib
import json
import os
from pathlib import Path
import secrets
import tempfile
import threading
import time

from storage import Problem
from . import models, agent
from .report import report

EMAIL = '66445039@qq.com'
COOKIE = 'artnow_ops'
GATE = 'artnow_entry'
ASSETS = Path(__file__).resolve().parents[1] / 'admin'


def derive(password, salt):
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=32768,
                          r=8, p=1, maxmem=64*1024*1024, dklen=32).hex()


def cookie(h, name, value, ttl):
    h.out_cookies.append(f'{name}={value}; HttpOnly; Path=/; SameSite=Strict; Max-Age={ttl}')


def session(h, name):
    return sha((h.read_cookie(name) or '') + ':' + (h.read_cookie('local_session') or ''))


def hidden():
    raise Problem('not_found','页面或服务不存在。',404)



TTL = 8 * 3600


def sha(value):
    return hashlib.sha256(value.encode()).hexdigest()


def initialize(server):
    with server.store.write() as db:
        db.executescript(models.SCHEMA)
    server.ops = Admin(server.store.directory)


class Admin:
    def __init__(self, folder):
        self.path = folder / 'models-config.json'
        self.ticket = folder / '.operator-ticket'
        self.sessions = {}
        self.failures = deque()
        self.lock = threading.Lock()
        self.config = {**models.DEFAULTS, **json.loads(self.path.read_text())} if self.path.is_file() else models.DEFAULTS
        self.password = folder / 'artnow-operator.json'
        self.gates = {}

    def issue(self, pool, name, h, ttl):
        now = time.time()
        for expired in [key for key,until in pool.items() if until<=now]:
            pool.pop(expired,None)
        key = secrets.token_urlsafe(36)
        pool[sha(key + ':' + (h.read_cookie('local_session') or ''))] = now+ttl
        cookie(h,name,key,ttl)

    def revoke(self, h):
        # Invalidate both grants before the workspace changes identity, even
        # when the operator originally entered without a local account.
        with self.lock:
            for name, pool in ((GATE,self.gates),(COOKIE,self.sessions)):
                if h.read_cookie(name):
                    pool.pop(session(h,name),None)
                    cookie(h,name,'',0)

    def enter(self, h, token):
        with self.lock:
            if not (self.ticket.is_file() and time.time()-self.ticket.stat().st_mtime < 60
                    and secrets.compare_digest(self.ticket.read_text().strip(),sha(token))):
                hidden()
            self.ticket.unlink()
            self.issue(self.gates,GATE,h,600)
        return h.redirect('/admin/')

    def login(self, data, h):
        with self.lock:
            now = time.time()
            gate = session(h,GATE)
            if self.gates.get(gate,0)<=now:
                hidden()
            while self.failures and self.failures[0] < now-60:
                self.failures.popleft()
            if len(self.failures)>=8:
                raise Problem('too_many','尝试次数过多，请稍后再试。',429)
            password = data.get('password')
            valid = (str(data.get('email','')).strip().lower()==EMAIL and
                     isinstance(password,str) and 0<len(password)<=256)
            if valid and not self.password.exists():
                if data.get('setup') is not True:
                    raise Problem('setup','请先设置密码。',409)
                if len(password.strip())<10 or password!=data.get('confirmation'):
                    raise Problem('password','密码至少 10 位，两次输入须一致。')
                salt = secrets.token_hex(16)
                record = dict(email=EMAIL, salt=salt, verifier=derive(password,salt))
                with os.fdopen(os.open(self.password,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600),'w') as f:
                    json.dump(record,f)
            elif valid:
                record = json.loads(self.password.read_text())
                valid = (record['email']==EMAIL and
                         secrets.compare_digest(derive(password,record['salt']),record['verifier']))
            if not valid:
                self.failures.append(now)
                raise Problem('denied','账号或密码不正确。',401)
            self.failures.clear()
            self.gates.pop(gate,None)
            cookie(h,GATE,'',0)
            self.issue(self.sessions,COOKIE,h,TTL)

    def save(self, data, store):
        with self.lock:
            result = models.checked(data,self.config)
            old, new = models.public(self.config), models.public(result)
            changed = [key for key in ('vision','text','image','skill','refine','budget')
                       if old[key] != new[key] or (key in ('vision','text','image') and data.get(key,{}).get('key'))]
            with tempfile.NamedTemporaryFile(mode='w',dir=self.path.parent,delete=False) as f:
                json.dump(result,f,ensure_ascii=False)
            os.replace(f.name,self.path)
            self.config = result
            with store.write() as db:
                db.execute("INSERT INTO admin_changes VALUES(?,?)",(time.time(),','.join(changed)))
            return new


def route(h, method, path, query):
    admin = h.server.ops
    if path=='/v1/copy/policy' and method=='GET':
        h.owner()
        cfg = admin.config
        return h.json({'vision':cfg['vision']['mode'],'text':cfg['text']['mode'],
                       'refine':cfg['refine'],'skill':cfg['skill'],'revision':cfg['revision']})
    if h.command=='GET' and path.startswith('/ops/enter/'):
        return admin.enter(h,path.removeprefix('/ops/enter/'))
    key = session(h,COOKIE)
    active = admin.sessions.get(key,0)>time.time()
    gate = admin.gates.get(session(h,GATE),0)>time.time()
    if not active and not gate:
        hidden()
    if method=='GET' and path.startswith('/admin/'):
        target = (ASSETS / (path.removeprefix('/admin/') or 'index.html')).resolve()
        if ASSETS not in target.parents or not target.is_file():
            hidden()
        return h.file(target)
    if method=='GET' and path=='/ops/access':
        return h.json({'active':active,'email':EMAIL,'setup':not admin.password.exists()})
    if method == 'POST' and (h.header('X-ArtNow-Admin') != '1' or h.header('Origin') != h.origin):
        raise Problem('origin','请从本机运营后台操作。',403)
    if method=='POST' and path=='/ops/login':
        admin.login(h.body_json(),h)
        return h.json({'ok':True})
    if not active:
        raise Problem('denied','请使用超级管理员身份登录。',401)
    if method=='POST' and path=='/ops/logout':
        admin.revoke(h)
        return h.json({'ok':True})
    if method=='GET' and path=='/ops/overview':
        try:
            days = int(query.get('days',['30'])[0])
        except ValueError:
            days = 0
        if days not in (7,30,90):
            raise Problem('range','请选择最近 7、30 或 90 天。')
        return h.json({'config':models.public(admin.config),
                       'skill':{'name':agent.NAME,'version':agent.VERSION},
                       **report(h.store,days)})
    if method=='POST' and path=='/ops/config':
        return h.json(admin.save(h.body_json(),h.store))
    if method=='POST' and path=='/ops/test':
        data = h.body_json()
        role = data.get('role')
        cfg = admin.config
        if role not in ('vision','text','image') or cfg[role]['mode']=='off':
            raise Problem('disabled','请先启用并保存模型。')
        if type(data.get('revision')) is not int or data['revision'] != cfg['revision']:
            raise Problem('settings_changed','模型设置已更新，请刷新后重新测试。',409)
        if role=='image' and data.get('confirmed') is not True:
            raise Problem('confirmation','请刷新后重新确认测试。',409)
        models.bind(h.store,None,'test',cfg)
        started = time.monotonic()
        try:
            if role=='image':
                from . import images
                raw = (Path(__file__).resolve().parents[1] / 'editor_assets/alpine.jpg').read_bytes()
                models.recorded('image',lambda info:images.generate(cfg['image'],raw,'保留参考图山景，转为纸质拼贴，不加文字。',info))
                sample = '已收到 1 张风格图'
            elif role=='vision':
                from image_copy import generate
                from base64 import b64encode
                sample = Path(__file__).resolve().parents[1] / 'editor_assets/alpine.jpg'
                draft = generate({'image':'data:image/jpeg;base64,'+b64encode(sample.read_bytes()).decode(),
                                  'revision':cfg['revision']},test=True)
                if draft['source']=='local':
                    raise ValueError
                sample = draft['summary']
            else:
                result = models.text_chat({'messages':[{'role':'system','content':'Return JSON with candidates, an array of two short English poster titles.'},
                                     {'role':'user','content':'Ocean waves'}],
                                  'max_tokens':120,'response_format':{'type':'json_object'}})
                if not result or not result.get('candidates'):
                    raise ValueError
                sample = result['candidates'][0]
                if isinstance(sample,dict):
                    sample = sample.get('title') or sample.get('en')
                if not isinstance(sample,str) or not sample.strip():
                    raise ValueError
                sample = sample[:60]
        except Exception:
            raise Problem('test','模型测试失败，请检查服务、模型名称、密钥或调用记录。',502) from None
        return h.json({'sample':sample,'ms':round((time.monotonic()-started)*1000)})
    raise Problem('not_found','未知管理操作。',404)
