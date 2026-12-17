"""ArtNow local operator API. Only a gated password login grants access to operations."""
from collections import deque
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import tempfile
import threading
import time
import uuid

from storage import Problem, account_view, digest
from . import models, agent
from .report import report

EMAIL = '66445039@qq.com'
COOKIE = 'artnow_ops'
GATE = 'artnow_entry'
BROWSER = 'artnow_signin'
REMEMBER = 30 * 86400
WORKSPACE_TTL = 30 * 86400
OPERATOR_DEVICE = 'operator'  # Outside the set of SHA-256 browser device IDs.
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
        if not any(col[1]=='platform' for col in db.execute("PRAGMA table_info(model_usage)")):
            db.execute("ALTER TABLE model_usage ADD COLUMN platform TEXT NOT NULL DEFAULT ''")
        db.execute("""CREATE TABLE IF NOT EXISTS model_checks(
                      fingerprint BLOB PRIMARY KEY, at REAL NOT NULL, ok INTEGER NOT NULL, ms INTEGER NOT NULL)""")
        db.execute("CREATE TABLE IF NOT EXISTS operator_browsers(id TEXT PRIMARY KEY, expires REAL NOT NULL)")
    server.ops = Admin(server.store.directory)


class Admin:
    def __init__(self, folder):
        self.path = folder / 'models-config.json'
        self.ticket = folder / '.operator-ticket'
        self.sessions = {}
        self.failures = deque()
        self.lock = threading.RLock()
        self.config = {**models.DEFAULTS, **json.loads(self.path.read_text())} if self.path.is_file() else models.DEFAULTS
        self.password = folder / 'artnow-operator.json'
        self.gates = {}

    @staticmethod
    def is_operator(h):
        row = h.user()
        return row is not None and row['email'] == EMAIL and row['device'] == OPERATOR_DEVICE

    def active(self, h):
        # The grant is bound to this exact operator + workspace session pair.
        with self.lock:
            return self.sessions.get(session(h, COOKIE), 0) > time.time() and self.is_operator(h)

    def issue(self, pool, name, h, ttl, workspace=None):
        now = time.time()
        for expired in [key for key,until in pool.items() if until<=now]:
            pool.pop(expired,None)
        key = secrets.token_urlsafe(36)
        pool[sha(key + ':' + (workspace or h.read_cookie('local_session') or ''))] = now+ttl
        cookie(h,name,key,ttl)

    def remembered(self, h):
        if not self.password.is_file() or not h.read_cookie(BROWSER):
            return False
        with h.store.connect() as db:
            return bool(db.execute('SELECT 1 FROM operator_browsers WHERE id=? AND expires>?',
                                   (session(h,BROWSER),time.time())).fetchone())

    def remember(self, h, enable, workspace=None):
        # This grants access to the password prompt only, never an admin session.
        if not enable and not h.read_cookie(BROWSER):
            return
        with h.store.write() as db:
            db.execute('DELETE FROM operator_browsers WHERE id=? OR expires<=?',
                       (session(h,BROWSER),time.time()))
            if enable:
                token = secrets.token_urlsafe(36)
                browser_id = sha(token + ':' + workspace)
                db.execute('INSERT INTO operator_browsers VALUES(?,?)',(browser_id,time.time()+REMEMBER))
                h.out_cookies.append(f'{BROWSER}={token}; HttpOnly; Path=/; SameSite=Lax; Max-Age={REMEMBER}')
            else:
                cookie(h,BROWSER,'',0)

    def revoke(self, h, *, forget=True):
        # Invalidate both grants before the workspace changes identity, even
        # when the operator originally entered without a local account.
        with self.lock:
            for name, pool in ((GATE,self.gates),(COOKIE,self.sessions)):
                if h.read_cookie(name):
                    pool.pop(session(h,name),None)
                    cookie(h,name,'',0)
            if forget:
                self.remember(h,False)

    def enter(self, h, token):
        with self.lock:
            if not (self.ticket.is_file() and time.time()-self.ticket.stat().st_mtime < 60
                    and secrets.compare_digest(self.ticket.read_text().strip(),sha(token))):
                hidden()
            self.ticket.unlink()
            self.issue(self.gates,GATE,h,600)
        return h.redirect('/admin/')

    def start_workspace(self, h):
        # No browser can resume this account via /local/open. Only the
        # password verifier below can mint its workspace sessions.
        key = secrets.token_urlsafe(32)
        now = time.time()
        with h.store.write() as db:
            row = db.execute('SELECT * FROM accounts WHERE email=?', (EMAIL,)).fetchone()
            if row and row['device'] != OPERATOR_DEVICE:
                raise Problem('account_conflict','此邮箱已关联其他本机档案。',409)
            if not row:
                invite = ''.join(secrets.choice('ABCDEFGHJKMNPQRSTUVWXYZ23456789') for _ in range(8))
                db.execute('INSERT INTO accounts(id,email,device,invite,created) VALUES(?,?,?,?,?)',
                           (uuid.uuid4().hex, EMAIL, OPERATOR_DEVICE, invite, now))
                row = db.execute('SELECT * FROM accounts WHERE email=?', (EMAIL,)).fetchone()
            previous = h.read_cookie('local_session') or ''
            db.execute('DELETE FROM sessions WHERE token=? OR expires<=?', (digest(previous), now))
            db.execute('INSERT INTO sessions VALUES(?,?,?)', (digest(key), row['id'], now + WORKSPACE_TTL))
        h.set_cookie('local_session', key, WORKSPACE_TTL)
        return key, account_view(row)

    def login(self, data, h, *, console):
        with self.lock:
            now = time.time()
            if console and self.gates.get(session(h,GATE),0)<=now:
                hidden()
            while self.failures and self.failures[0] < now-60:
                self.failures.popleft()
            if len(self.failures)>=8:
                raise Problem('too_many','尝试次数过多，请稍后再试。',429)
            password = data.get('password')
            valid = (str(data.get('email','')).strip().lower()==EMAIL and
                     isinstance(password,str) and 0<len(password)<=256)
            configured = self.password.is_file()
            valid = valid and (configured or console)
            if valid and not configured:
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
            workspace, user = self.start_workspace(h)
            if console:
                self.remember(h,data.get('remember') is True, workspace)
                self.issue(self.sessions,COOKIE,h,TTL,workspace)
                user['role'] = 'admin'
            return user

    def fingerprint(self, role, row):
        # Match tests to the exact configuration without retaining draft credentials.
        # Changing the operator password invalidates previous test badges as well.
        identity = [role, row.get('id','main'), row['mode'], row.get('protocol'),
                    row['url'], row['model'], row['key']]
        return hmac.digest(self.password.read_bytes(), b'artnow-model-check-v1/' +
                           json.dumps(identity).encode(), 'sha256')

    def record_check(self, store, role, row, ok, ms):
        with store.write() as db:
            db.execute('DELETE FROM model_checks WHERE at<?',(time.time()-90*86400,))
            db.execute('INSERT OR REPLACE INTO model_checks VALUES(?,?,?,?)',
                       (self.fingerprint(role,row),time.time(),ok,ms))

    def settings(self, store):
        saved = self.config
        result = models.public(saved)
        with store.connect() as db:
            for role in models.ROLES:
                for row,public in zip(models.profiles(saved,role),models.profiles(result,role)):
                    status = db.execute('SELECT at,ok,ms FROM model_checks WHERE fingerprint=? AND at>=?',
                                        (self.fingerprint(role,row),time.time()-90*86400)).fetchone()
                    if status:
                        public['lastTest'] = dict(status)
        return result

    def save(self, data, store):
        with self.lock:
            result = models.checked(data,self.config)
            changed = [role for role in models.ROLES
                       if models.profiles(self.config,role) != models.profiles(result,role)]
            changed.extend(k for k in ('skill','refine','budget') if self.config[k] != result[k])
            with tempfile.NamedTemporaryFile(mode='w',dir=self.path.parent,delete=False) as f:
                json.dump(result,f,ensure_ascii=False)
            os.replace(f.name,self.path)
            self.config = result
            with store.write() as db:
                db.execute("INSERT INTO admin_changes VALUES(?,?)",(time.time(),','.join(changed)))
            return models.public(result)


def route(h, method, path, query):
    admin = h.server.ops
    if path=='/api/auth/sign-in/password' and method=='POST':
        if h.header('Origin') != h.origin:
            raise Problem('origin','请从本机工作台登录。',403)
        return h.json({'user':admin.login(h.body_json(),h,console=False)})
    if path=='/v1/copy/policy' and method=='GET':
        h.owner()
        cfg = admin.config
        return h.json({'vision':cfg['vision']['mode'],'text':cfg['text']['mode'],
                       'refine':cfg['refine'],'skill':cfg['skill'],'revision':cfg['revision']})
    if h.command=='GET' and path.startswith('/ops/enter/'):
        return admin.enter(h,path.removeprefix('/ops/enter/'))
    active = admin.active(h)
    gate = admin.gates.get(session(h,GATE),0)>time.time()
    if not active and not gate and path=='/admin/' and h.command=='GET' and admin.remembered(h):
        with admin.lock:
            admin.issue(admin.gates,GATE,h,600)
        gate = True
    if not active and not gate:
        hidden()
    if method=='GET' and path.startswith('/admin/'):
        target = (ASSETS / (path.removeprefix('/admin/') or 'index.html')).resolve()
        if ASSETS not in target.parents or not target.is_file():
            hidden()
        return h.file(target)
    if method=='GET' and path=='/ops/access':
        return h.json({'active':active,'email':EMAIL,'setup':not admin.password.exists(),
                       'remembered':admin.remembered(h)})
    if method == 'POST' and (h.header('X-ArtNow-Admin') != '1' or h.header('Origin') != h.origin):
        raise Problem('origin','请从本机运营后台操作。',403)
    if method=='POST' and path=='/ops/login':
        user = admin.login(h.body_json(),h,console=True)
        return h.json({'ok':True,'user':user})
    if not active:
        raise Problem('denied','请使用超级管理员身份登录。',401)
    if method=='POST' and path=='/ops/logout':
        admin.revoke(h,forget=False)
        return h.json({'ok':True})
    if method=='GET' and path=='/ops/overview':
        try:
            days = int(query.get('days',['30'])[0])
        except ValueError:
            days = 0
        if days not in (7,30,90):
            raise Problem('range','请选择最近 7、30 或 90 天。')
        from .design import catalog
        return h.json({'config':admin.settings(h.store), 'designSkills':catalog()['methods'],
                       'skill':{'name':agent.NAME,'version':agent.VERSION},
                       **report(h.store,days)})
    if method=='POST' and path=='/ops/config':
        return h.json(admin.save(h.body_json(),h.store))
    if method=='POST' and path in ('/ops/test','/ops/models','/ops/verify'):
        from . import catalog
        data = h.body_json()
        role,cfg = catalog.preview(data,admin.config,listing=path!='/ops/test')
        if path=='/ops/models':
            return h.json(catalog.discover(cfg[role],role))
        if path=='/ops/verify':
            from . import atlas
            return h.json(atlas.verify(cfg[role]))
        if role=='image' and data.get('confirmed') is not True:
            raise Problem('confirmation','请刷新后重新确认测试。',409)
        models.bind(h.store,None,'test',cfg)
        started = time.monotonic()
        success = False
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
                                  'max_tokens':120,'response_format':{'type':'json_object'}},test=True)
                if not result or not result.get('candidates'):
                    raise ValueError
                sample = result['candidates'][0]
                if isinstance(sample,dict):
                    sample = sample.get('title') or sample.get('en')
                if not isinstance(sample,str) or not sample.strip():
                    raise ValueError
                sample = sample[:60]
            success = True
        except Problem:
            raise
        except Exception:
            raise Problem('test','未收到有效的测试结果，请核对模型能力、接口格式和调用明细。',502) from None
        finally:
            elapsed = round((time.monotonic()-started)*1000)
            admin.record_check(h.store,role,cfg[role],success,elapsed)
        if cfg[role]['key'] and cfg[role]['key'] in sample:
            sample = '已收到有效回复'
        return h.json({'sample':sample,'ms':elapsed})
    raise Problem('not_found','未知管理操作。',404)
