"""Install ARTNOW styles and branding in an existing local layout workspace."""
import argparse
from pathlib import Path
import re
import shutil
import subprocess
import textwrap
from title_fonts import install_title_fonts

HERE = Path(__file__).resolve().parent
STUDIO = HERE.parent / 'studio'


def update(path, replacements):
    original = path.read_text()
    result = original
    for old, new in replacements:
        result = result.replace(old, new)
    if result != original:
        path.write_text(result)


def integrate_image_copy(root):
    """Connect the new scene to the pinned editor's leave guard and normal upload."""
    entry = root / 'site/assets/app-BLONGLGC.js'
    api = root / 'editor_api.py'
    scene_hook = 'if(!await e.leaveFor(()=>{}))return;if($.dataset.scene==="blank")'
    scene_adapter = """if(!await e.leaveFor(()=>{}))return;
if($.dataset.scene==="caption"){
  r.dispatchEvent(new CustomEvent("artnow:caption",{detail:{
    back:p,
    start:(file,copy)=>v("caption",()=>e.upload(file,{scene:{scene:null,copy,owned:bl},written:true}))
  }}));
  return;
}
if($.dataset.scene==="blank")"""
    api_hook = '    if path == "/v1/copy/starter" or path == "/v1/scenes/blank/starter":'
    api_adapter = """    if path == "/v1/copy/from-image":
        from image_copy import generate
        result = generate(data)
    elif path == "/v1/copy/starter" or path == "/v1/scenes/blank/starter":"""
    # Upgrade already installed image-copy routes as well as fresh hosts.
    prior_adapter = api_adapter
    api_adapter = api_adapter.replace('    elif path == "/v1/copy/starter"', '''    elif path == "/v1/photos/people":
        from people import preview
        result = preview(data)
    elif path == "/v1/copy/starter"''')
    update(api, [(prior_adapter, api_adapter)])
    state_hook = 'updateScene:Bo,'
    state_adapter = 'updateScene:Bo,previousCaption:T,flushCaption:nn,'
    panel_hook = 'mountStylePanel({'
    panel_adapter = 'mountStylePanel({\n  studio: e,'
    for file, hook, adapter in ((entry, scene_hook, scene_adapter), (api, api_hook, api_adapter),
                                (entry, panel_hook, panel_adapter), (entry, state_hook, state_adapter)):
        source = file.read_text()
        if adapter not in source:
            if source.count(hook) != 1:
                raise SystemExit(f"看图写文案无法接入当前版本的 {file.name}")
            update(file, [(hook, adapter)])
    for name in ('image_copy.py', 'quick_copy.py', 'classify.swift', 'people.py', 'people.swift'):
        shutil.copy2(HERE / name, root / name)


def integrate_layer_actions(root):
    """Share the pinned editor's selection, clipboard, history and grouping commands."""
    entry = root / 'site/assets/app-BLONGLGC.js'
    source = entry.read_text()
    module = 'import {prepareLayerSwap} from "/styles/keep-layers.js";'
    draw_import = 'import {applyPageInk,carryDrawFonts,carryDrawColors} from "/styles/draw-fonts.js";'
    source = re.sub(r'import [{][^}]+[}] from "/styles/draw-fonts.js";', draw_import, source)
    if module not in source:
        source = module + '\n' + source
    lines = 'import {joinDesignLines} from "/styles/design-lines.js";'
    if lines not in source:
        source = lines + '\n' + source
    # Split out the existing copy/paste operations so Duplicate uses the same
    # item ids, copy fields and offsets without touching the system clipboard.
    hooks = [
        ('studio: e,\n  current: () => t.design',
         'studio: e,\n  ensureFonts: items => Oe.fonts.ensure(items),\n  current: () => t.design'),
        # fi() retains the source bytes next to a JPEG for analysis. The
        # analysis preview flattens transparent style plates onto white.
        ('{...e,image:o.image,video:o.video?{...o.video,importedAt:e.video?',
         '{...e,image:e.design?.stats?.stylePaperLayer&&o.mime==="image/webp"&&o.bytes&&o.descriptor?.name===Af'
         '?await Tg(new Blob([o.bytes],{type:o.mime})):o.image,video:o.video?{...o.video,importedAt:e.video?'),
        ('current: () => t.design ? e.capturePage() : null,',
         'current: () => t.design ? e.capturePage() : null,\n  preview: page => Vt(page,720,"thumb"),'),
        # A wrapped field has one native group per row. Rebuild that field in
        # manuscript order when the editor changes or clears just one row.
        ('function g(te,re){const G=o.design?.stats?.contentFit,',
         'function g(te,re){const flow="artnow:"+re+":";if(f(te).length&&f(te).every(i=>m(i,flow)))return flow;'
         'const G=o.design?.stats?.contentFit,'),
        ('function w(te,re){const G=o.groups.flatMap(f).filter(ve=>m(ve,te))',
         'function w(te,re){if(te.startsWith("artnow:"))return joinDesignLines(o.groups,te);'
         'const G=o.groups.flatMap(f).filter(ve=>m(ve,te))'),
        ('const N=a().map(fe=>{const be=Ao(fe);if(!be.color)',
         'const N=copyLayerItems(),se=JSON.stringify({artnow:"groups",version:1,groups:N});'
         'return I.clipboardData.setData(Je,se),I.clipboardData.setData("text/plain",pt(N)),'
         'Ze={payload:se,text:pt(N)},I.preventDefault(),!0}'
         'function copyLayerItems(){return a().map(fe=>{const be=Ao(fe);if(!be.color)'),
        ('return delete be.autoInk,be}),se=JSON.stringify({artnow:"groups",version:1,groups:N});'
         'return I.clipboardData.setData(Je,se),I.clipboardData.setData("text/plain",pt(N)),'
         'Ze={payload:se,text:pt(N)},I.preventDefault(),!0}',
         'return delete be.autoInk,be})}'),
        ('I.preventDefault(),I.stopImmediatePropagation();const fe=Ao(i.groups),be=e.pageState(),Re=Math.round(',
         'I.preventDefault(),I.stopImmediatePropagation();pasteLayerItems(se)},!0);'
         'function pasteLayerItems(se){const fe=Ao(i.groups),be=e.pageState(),Re=Math.round('),
        ('ct&&t.selectGroups(it.groups.map(nt=>nt.id))},!0);const At=',
         'ct&&t.selectGroups(it.groups.map(nt=>nt.id))}const At='),
        ('{render:ge,renderObjects:n.render}}const ub=',
         '{render:ge,renderObjects:n.render,duplicate:place=>pasteLayerItems({groups:copyLayerItems(),place}),'
         'order:Ke,orders:()=>sb(i.groups,a())}}const ub='),
        ('{render:me,pack:D,unpack:V}}const Kw=',
         '{render:me,pack:D,unpack:V,canUnpack:group=>d(group.items)}}const Kw='),
        ('refreshLayers:()=>Be?.render(),',
         'refreshLayers:()=>Be?.render(),layerTools:()=>({selection:d,text:Ie,groups:Be,objects:p,'
         'history:ym,canUndo:j.length>0,canRedo:F.length>0}),'),
        ('function He(te="",{via:re}={}){if(!o.design', 'function He(te="",{via:re,anchor}={}){if(!o.design'),
        ('De=Ve?Ve.x*ue+Ve.w*ue*.1:ue*.3,Ne=Ve?Ve.y*de+Ve.h*de*.3:de*.45;',
         'De=anchor?.x??(Ve?Ve.x*ue+Ve.w*ue*.1:ue*.3),Ne=anchor?.y??(Ve?Ve.y*de+Ve.h*de*.3:de*.45);'),
        ('de=G.ctrlKey||G.metaKey;if(!G.shiftKey&&!de&&c&&ne-c.at<350',
         'de=G.ctrlKey||G.metaKey||Er("layer-tree").hasAttribute("data-multi");if(!G.shiftKey&&!de&&c&&ne-c.at<350'),
        # Explicitly packed overlapping items are separate even when their
        # baselines make the automatic text detector count them as one block.
        ('d=O=>r().units(O).length>1&&i().blocks(O.filter(Q=>!Q.hidden)).length>1,',
         'd=O=>r().units(O,{near:false}).length>1&&(O.some(item=>item.tree?.length)||i().blocks(O.filter(Q=>!Q.hidden)).length>1),'),
        ('pe=r().units(Q.items).map(Me=>i().refit(', 'pe=r().units(Q.items,{near:false}).map(Me=>i().refit('),
        ('name:"编组",layerName:void 0,dx:0,dy:0,items:ie,',
         'name:"编组",manual:O.some(g=>g.manual),layerName:void 0,dx:0,dy:0,items:ie,'),
        ('d(ie)?r().units(ie).length:', 'd(ie)?r().units(ie,{near:false}).length:'),
        ('r().units(ie).map((G,ne)=>({kind:"unit"', 'r().units(ie,{near:false}).map((G,ne)=>({kind:"unit"'),
        ('jl(e.items).length>1&&yo(e.items.filter(t=>!t.hidden)).length>1;function P0(',
         'jl(e.items,{near:false}).length>1&&(e.items.some(item=>item.tree?.length)||yo(e.items.filter(t=>!t.hidden)).length>1);function P0('),
        ('if(!zh(o))return null;const i=jl(o.items),', 'if(!zh(o))return null;const i=jl(o.items,{near:false}),'),
        ('oe.locked=!oe.locked,e.remember(),e.render()', 'const beforeLock=uo(o.groups);oe.locked=!oe.locked,e.commitEdit(beforeLock,null,{preserveInk:!0}),e.render()'),
        ('i.groups.push(...it.groups),i.copy=it.copy,i.design.groups=i.groups;',
         'if(typeof se.place==="function")se.place(it.groups);i.groups.push(...it.groups),i.copy=it.copy,i.design.groups=i.groups;'),
        # Match font choices by manuscript line before scoring or committing new layouts.
        (module, module + '\n' + draw_import),
        ('if(B!==C)return!1;if(!K)throw ce;let Y=',
         'if(B!==C)return!1;if(!K)throw ce;'
         'if(S&&!A&&b===void 0){await carryDrawFonts(n,K.drafts.map(d=>d.design),Oe);if(B!==C)return!1;}let Y='),
        ('const Z=a0(b,Oe.metrics,R,P,B);let K=l0(b,Z,z),ce;',
         'const Z=a0(b,Oe.metrics,R,P,B);await carryDrawFonts(n,Z,Oe);'
         'if(y!==n.design)return;let K=l0(b,Z,z),ce;'),
        # bo() already strips local font names from server requests. Keep the
        # user's actual settings on the client for the next draw.
        ('n.settings.fonts=_t.serverSettings(n.settings.fonts),n.design=z?.gridFitted',
         'S||z?.gridFitted||(n.settings.fonts=_t.serverSettings(n.settings.fonts)),n.design=z?.gridFitted'),
        ('z=n.groups.filter(Y=>!Y.fontOverride).flatMap(Y=>Y.items).filter(Y=>hc(Y)||Y.anchor)',
         'z=n.groups.filter(Y=>!Y.fontOverride).flatMap(Y=>Y.items).filter(Y=>!Y.fontOverride&&(hc(Y)||Y.anchor))'),
        ('changeStyleInk(n,l)?Ze():Ft()', 'changeStyleInk(n,l)||applyPageInk(n,n.design)?Ze():Ft()'),
        # Restore colors after applying the template palette. On a reference
        # redraw, only touch the chosen candidate, never the earlier edition.
        ('carryStyleColors(n.design,n.groups,l);const P=V;',
         'carryStyleColors(n.design,n.groups,l);if(S||z?.gridFitted)carryDrawColors(n,l);const P=V;'),
        ('Ls(Ic(K,A,n)),ce&&Ii(ce,"reference")',
         'carryDrawColors(n,K),Ls(Ic(K,A,n)),ce&&Ii(ce,"reference")'),
        # Finish pending canvas and inspector edits before reading the next brief.
        ('function gr(){if(u?.close(),n.loading||n.generating||n.rewriting||d?.busy)return;d?.hideZones()',
         'async function gr(){if(u?.close(),n.loading||n.generating||n.rewriting||d?.busy)return;'
         'const page=n.photoId;if(Ie&&!await Ie.flush())return;await nn();if(n.photoId!==page)return;d?.hideZones()'),
        ('let K,ce;if(H){const Ae=Ur();','let K,ce,layerSwap;if(H){const Ae=Ur();'),
        ('K=await pr(H||A||b!==void 0?"compose":"swap",we,',
         'if(S&&!H&&!A&&b===void 0)layerSwap=prepareLayerSwap(n,we);'
         'K=await pr(H||A||b!==void 0?"compose":"swap",we,'),
        ('let Y=K.drafts[0].design,Fe;', 'let Y=layerSwap?.resolve(K)??K.drafts[0].design,Fe;'),
        ('{res:K,gridFitted:!!H}', '{res:K,gridFitted:!!H,layerSwap}'),
        ('n.groups=n.design.groups,Ei(R,S),mr(R,y);',
         'n.groups=n.design.groups;const base=z?.layerSwap?.base||R;Ei(base,S),mr(base,y);'
         'if(z?.layerSwap)n.groups=n.design.groups=z.layerSwap.restore(n.groups,g=>Oe.inner.refit(g));'),
        # Snapshot copy along with the canvas. Otherwise undoing a text edit
        # restores only its glyphs and a subsequent layout reuses stale text.
        ('const Be=ue.value.replace(/\\r/g,""),Ie=Be.split(',
         'const beforeWords=e.pageState(),Be=ue.value.replace(/\\r/g,""),Ie=Be.split('),
        ('if(!Be.trim()){Ge(G,De,ne);return}', 'if(!Be.trim()){Ge(G,De,ne,beforeWords);return}'),
        ('function Ge(te,re,G){const ne=g(te,G);', 'function Ge(te,re,G,page){const ne=g(te,G);'),
        ('t.clearSelection(),e.commitEdit(re),e.render()}function He(te=""',
         't.clearSelection(),e.commitEdit(re,page),e.render()}function He(te=""'),
        ('o.copy={...o.copy},o.design.groups=o.groups,e.commitEdit(De),e.render(),Je()',
         'o.copy={...o.copy},o.design.groups=o.groups,e.commitEdit(De,beforeWords),e.render(),Je()'),
    ]
    for old, new in hooks:
        if new in source:
            continue
        if source.count(old) != 1:
            raise SystemExit('无法接入对象列表，请检查编辑器版本。' + old[:40])
        source = source.replace(old, new)
    if source != entry.read_text():
        entry.write_text(source)


def integrate_operations(root):
    for name in ('operations', 'skills'):
        shutil.copytree(HERE / name, root / name, dirs_exist_ok=True, ignore=shutil.ignore_patterns('__pycache__'))
    shutil.copytree(HERE / 'admin', root / 'admin', dirs_exist_ok=True)
    shutil.copy2(HERE / 'admin_open.py', root / 'admin_open.py')
    shutil.copytree(HERE / 'password', root / 'site/sign-in/password', dirs_exist_ok=True)
    # Upgrade the existing rewrite confirmation as well as the original import dialog.
    update(root / 'site/assets/app-BLONGLGC.js', [
        ('本次改写会将相关文案发送至管理员配置的文字服务。继续改写？',
         '相关文案会发送至外部服务。继续改写？'),
        ('模型结果改动了原文，已保留原文按段落拆分；请确认字段职责。',
         '已保留原文并按段落拆分，请核对标题和正文。'),
        ('f.refused?f.refused+" 已按段落和标点拆分。":"模型暂不可用，已按段落和标点拆分。"',
         '"已按段落和标点拆分，请核对分组。"'),
    ])
    update(root / 'server.py', [
        ('return hasattr(self.server, "ops") and self.server.ops.active(self)',
         'return hasattr(self.server, "ops") and self.server.ops.is_operator(self)'),
    ])
    # The host serves site/ before the immutable archived frontend.
    credits = root / 'site/assets/app-D9uqEJtT.js'
    if not credits.is_file():
        shutil.copy2(root.parent / 'engineering/raw/assets' / credits.name, credits)
    hooks = [
        ('site/sign-in/index.html', '          <form id="email-form" novalidate>',
         '          <p class="mode-link"><a href="/sign-in/password/">使用密码登录</a></p>\n'
         '          <form id="email-form" novalidate>'),
        ('server.py', '    def account_api(self, method, path):',
         """    def current_account(self):
        user = account_view(self.user())
        if hasattr(self.server, "ops") and self.server.ops.active(self):
            user["role"] = "admin"
        return user

    def account_api(self, method, path):
        if (method, path) == ("POST", "/api/auth/sign-in/password"):
            import operations
            return operations.route(self, method, path, {})"""),
        ('server.py', '"user": account_view(row)} if row else None', '"user": self.current_account()} if row else None'),
        ('server.py', 'return self.json(account_view(self.user()))', 'return self.json(self.current_account())'),
        ('site/assets/app-D9uqEJtT.js', 'e?String(e.balance):"—",o("credits-big").textContent=e?String(e.balance):"—"',
         'e?.unlimited?"无限":e?String(e.balance):"—",o("credits-big").textContent=e?.unlimited?"无限":e?String(e.balance):"—"'),
        ('site/assets/app-D9uqEJtT.js', 'o("credits-today").textContent=e.claimedToday?',
         'o("credits-today").textContent=e.unlimited?"超级管理员 · 外部模型费用另计":e.claimedToday?'),
        ('site/assets/app-D9uqEJtT.js', 'o("credits-earn").replaceChildren(',
         'o("credits-earn").closest("section").hidden=!!e.unlimited,o("credits-earn").replaceChildren('),
        ('site/assets/app-D9uqEJtT.js', 'window.addEventListener("focus",I)',
         'window.addEventListener("focus",S)'),
        ('server.py', '    def charge(self, action, ref=None):\n        oid = self.owner()',
         """    def unlimited(self):
        return hasattr(self.server, "ops") and self.server.ops.is_operator(self)

    def charge(self, action, ref=None):
        oid = self.owner()
        if self.unlimited():
            return None"""),
        ('server.py', '            return self.json(self.store.credits(self.owner()))',
         """            credits = self.store.credits(self.owner())
            if self.unlimited():
                credits["unlimited"] = True
                credits["policy"]["costs"] = dict.fromkeys(credits["policy"]["costs"], 0)
            return self.json(credits)"""),
        ('server.py', '            return self.json(self.store.claim(self.owner()))',
         """            owner = self.owner()
            if self.unlimited():
                return self.json({"granted": False, "amount": 0})
            return self.json(self.store.claim(owner))"""),
        ('server.py', 'self.key("export")))', 'self.key("export"), unlimited=self.unlimited()))'),
        ('server.py', 'self.key("share")))', 'self.key("share"), unlimited=self.unlimited()))'),
        # Exports and shares debit inside their own transactions. Preserve validation,
        # idempotency, invitations and ownership checks even when the price is zero.
        ('storage.py', 'def export(self, owner, fmt, photo_id, ref=None):',
         'def export(self, owner, fmt, photo_id, ref=None, *, unlimited=False):'),
        ('storage.py', '            if action:\n', '            if action and not unlimited:\n'),
        ('storage.py', 'def shares(self, owner, work_id, method, body, origin, ref=None):',
         'def shares(self, owner, work_id, method, body, origin, ref=None, *, unlimited=False):'),
        ('storage.py', '            self.debit(db, owner, "share", ref)',
         '            if not unlimited:\n                self.debit(db, owner, "share", ref)'),
        ('editor_api.py', '            analysis = photo_analysis(raw, w, height)',
         '            analysis = photo_analysis(raw, w, height)\n'
         '            if kind == "upload" and data.get("purpose") != "import":\n'
         '                from people import regions, zones\n'
         '                subjects = zones(regions(raw), w, height)\n'
         '                if subjects:\n'
         '                    analysis["zones"] = subjects'),
        # Only ordinary background changes opt into automatic text. Scene uploads already
        # carry a brief. The ready event must follow the original photo stream's last edit.
        ('site/assets/app-BLONGLGC.js','await du(ze.jobId,z,{awaitCopy:!A,kept:!!A})',
         'await du(ze.jobId,z,{awaitCopy:!A,kept:!!A,caption:!y&&!S})'),
        ('site/assets/app-BLONGLGC.js','function du(l,y,{awaitCopy:b=!1,kept:A=!1}={})',
         'function du(l,y,{awaitCopy:b=!1,kept:A=!1,caption:autoCaption=!1}={})'),
        ('site/assets/app-BLONGLGC.js','done:Ae,lost:()=>{S()&&!z',
         'done:()=>{Ae();if(autoCaption&&S()&&n.design)document.dispatchEvent(new Event("artnow:background"))},lost:()=>{S()&&!z'),
        ('site/assets/app-BLONGLGC.js','Fo(ce.design,Y),Mr()}finally{A===E',
         'Fo(ce.design,Y),Mr();if(!n.video)queueMicrotask(()=>{if(A===E)document.dispatchEvent(new Event("artnow:background"))})}finally{A===E'),
        ('site/assets/app-BLONGLGC.js', 'const vn=async(e,t,{headers:o,signal:r}={})=>{const i=t?.photoId;',
         """const vn=async(e,t,{headers:o,signal:r}={})=>{
if (["/v1/copy","/v1/copy/selection","/v1/copy/variant"].includes(e)) {
  const policy=await fetch("/v1/copy/policy",{signal:r}).then(response=>response.json());
  if (policy.text==="api") {
    if (!confirm("相关文案会发送至外部服务。继续改写？")) throw Error("已取消改写");
    t={...t,artnowRevision:policy.revision};
  }
}
const i=t?.photoId;"""),
        ('editor_api.py', '    data = payload(h)\n    if path == "/v1/copy/from-image":',
         '    data = payload(h)\n    models.check_text_policy(path, data)\n    if path == "/v1/copy/from-image":'),
        ('launcher.py', '        if args.rules_only:\n            env.pop("ARTNOW_LOCAL_MODEL_URL",None)',
         '        if args.rules_only:\n            env["ARTNOW_RULES_ONLY"]="1"\n            env.pop("ARTNOW_LOCAL_MODEL_URL",None)'),
        ('server.py', '            if path == "/comparison" and method == "GET":',
         '            if path == "/v1/images/style":\n                from operations import images\n                return images.route(self, method)\n            if path == "/comparison" and method == "GET":'),
        ('server.py', '    def set_cookie(self, key, value, seconds):',
         '    def set_cookie(self, key, value, seconds):\n'
         '        if key == "local_session" and hasattr(self.server, "ops"):\n'
         '            self.server.ops.revoke(self)'),
        ('server.py', '    server.store=Store(args.data_dir)',
         '    server.store=Store(args.data_dir)\n    import operations\n    operations.initialize(server)'),
        ('server.py', '            if path == "/local/health" and method=="GET":',
         '            if path.startswith(("/ops/","/admin/")) or path == "/v1/copy/policy":\n'
         '                import operations\n                return operations.route(self, method, path, query)\n'
         '            if path == "/local/health" and method=="GET":'),
        ('editor_api.py', '    owner = h.owner()\n    info = re.fullmatch(',
         '    owner = h.owner()\n    from operations import models\n'
         '    if hasattr(h.server, "ops"):\n        models.bind(h.store, owner, path.rsplit("/",1)[-1], h.server.ops.config)\n    info = re.fullmatch('),
        ('editor_api.py', '    if method == "GET" and path == "/v1/scenes":',
         '    if path == "/v1/copy/design" and method in ("GET", "POST"):\n'
         '        from operations import design\n'
         '        h.json(design.catalog() if method == "GET" else design.review(payload(h)))\n'
         '        return True\n'
         '    if method == "GET" and path == "/v1/scenes":'),
        ('editor_model.py', 'def endpoint():',
         'def endpoint():\n    from operations import models\n    if models.CURRENT.get():\n        return models.text_target()'),
        ('editor_model.py', 'def cache_id():\n    config = endpoint()',
         'def cache_id():\n    from operations import models\n    config = (endpoint(),models.revision()) if models.CURRENT.get() else endpoint()'),
        ('editor_model.py', '    # http.client uses the fixed numeric address,',
         '    from operations import models\n    if models.CURRENT.get():\n        return models.text_chat(body)\n    # http.client uses the fixed numeric address,'),
    ]
    for filename, old, new in hooks:
        path = root / filename
        source = path.read_text()
        if new not in source:
            if source.count(old) != 1:
                raise SystemExit(f'无法接入运营后台，请检查 {filename} 版本。')
            update(path, [(old,new)])


def integrate_workspace_entry(root):
    """Retire the local chooser. Keep old links, the mailbox and project URLs working."""
    server = root / 'server.py'
    source = server.read_text()
    if '    def portal(self, path):' in source:
        # The mailbox is still needed by email sign-in. Drop only the old chooser.
        start = source.index('        self.device()\n        account = self.user()', source.index('    def portal('))
        end = source.index('    def account_api(', start)
        source = source[:start] + '\n' + source[end:]
        source = source.replace('    def portal(self, path):\n        if path == "/local/mail":\n',
                                '    def mailbox(self):\n')
        start = source.index('    def mailbox(self):\n') + len('    def mailbox(self):\n')
        end = source.index('    def account_api(', start)
        mail = textwrap.indent(textwrap.dedent(source[start:end]), '        ')
        source = source[:start] + mail + source[end:]
        source = source.replace('href="/local/">返回</a>', 'href="/workspace/">返回工作台</a>')
        source = source.replace('''            if path in ("/local","/local/","/local/mail") and method=="GET":
                return self.portal(path)''', '''            if path == "/local/mail" and method == "GET":
                return self.mailbox()
            if method == "GET" and path in (
                "/", "/index.html", "/app", "/app/", "/app/index.html", "/local", "/local/",
                "/local/open", "/workspace", "/workspace/index.html",
            ):
                return self.redirect("/workspace/" + ("?" + parsed.query if parsed.query else ""))''')
        source = source.replace('''                return self.redirect("/workspace/" if query.get("view") == ["refined"] else "/app/")
            if path in ("/workspace","/workspace/") and method=="GET":''', '''                return self.redirect("/workspace/")
            if path == "/workspace/" and method == "GET":
                # First-time local visitors can start immediately. Never sign a known
                # account back in after explicit logout, or create profiles for probes.
                if (self.command == "GET" and not self.read_cookie("local_session")
                        and self.header("Sec-Fetch-Dest") == "document"
                        and self.header("Sec-Purpose") != "prefetch"):
                    device = self.device()
                    with self.store.connect() as db:
                        known = db.execute("SELECT 1 FROM accounts WHERE device=? LIMIT 1", (device,)).fetchone()
                    if not known:
                        self.login()''')
        source = source.replace(':{server.server_port}/local/', ':{server.server_port}/workspace/')
        if 'self.portal(' in source or 'else "/app/"' in source or 'def mailbox(self)' not in source:
            raise SystemExit("无法识别当前版本的工作台入口。")
        compile(source, str(server), 'exec')
        server.write_text(source)
    update(root / 'launcher.py', [
        (':{port}/local/"', ':{port}/workspace/"'),
        # Mirror ThreadingHTTPServer so an idle browser socket from the previous
        # process doesn't move the workspace to an unrelated ephemeral port.
        ('        with socket.socket() as probe:\n            try:probe.bind(',
         '        with socket.socket() as probe:\n'
         '            probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)\n'
         '            try:probe.bind('),
    ])


def integrate_people(root):
    update(root / 'site/styles/palette.js', [
        ("if (item.color && !same(item.color, original)", "if (item.autoInk && !global && !group.color) continue;\n      if (!item.autoInk && item.color && !same(item.color, original)"),
        ("if (global || slot.color === 'ink' || group.color) delete item.color;",
         "if (global || slot.color === 'ink' || group.color) { delete item.color; delete item.autoInk; }"),
        ("'styleGlobalInk', 'stylePaperLayer']", "'styleGlobalInk', 'stylePaperLayer', 'avoidPeople', 'generatedPlate']"),
        ("'avoidPeople', 'generatedPlate']", "'avoidPeople', 'generatedPlate', 'plateDraw']"),
    ])
    update(root / 'editor_api.py', [
        ('            "这组文字与避让区未能装入画面。请调整画幅、字号或锁定范围。",',
         '''            ("人物周围的留白不足，请精简文案、换个构图或调整锁定文字。"
             if any(str(z.get("id", "")).startswith("person-") for z in
                    (message.get("request", {}).get("zones") or []) if isinstance(z, dict))
             else "这组文字与避让区未能装入画面。请调整画幅、字号或锁定范围。"),'''),
    ])
    renderer = root / 'render-design.mjs'
    marker = 'export function renderDesign(input={}) {'
    if 'renderWithPeople(input, renderWithZones)' not in renderer.read_text():
        if renderer.read_text().count(marker) != 1:
            raise SystemExit('无法接入人物避让，请检查排版引擎版本。')
        update(renderer, [(marker, """import {renderWithPeople} from './site/styles/people.js';
export function renderDesign(input={}) {
  return renderWithPeople(input, renderWithZones);
}
function renderWithZones(input) {""")])


def integrate_delivery(root):
    """Wire document identity and actual file delivery into the pinned host once."""
    script = root / 'site/assets/app-BLONGLGC.js'
    source = script.read_text()
    hook = 'import * as artDelivery from "/styles/delivery.js";'
    if hook not in source:
        for old, new in [
            ('function be(){return{format:', 'function be(){return{journey:artDelivery.journey(),format:'),
            ('Pe("project-name").value=String(T.title', 'artDelivery.resumeJourney(T.journey),Pe("project-name").value=String(T.title'),
            ('Math.min(2,4096/Math.max(h,m))', 'artDelivery.pngScale(h,m)'),
            ('Math.min(2,4096/Math.max(b.width,b.height))', 'artDelivery.pngScale(b.width,b.height)'),
            ('c=await o(s)}catch(n){r(n?.message||"保存失败', 'c=await o(s);artDelivery.delivered("png",c)}catch(n){r(n?.message||"保存失败'),
            ('p=await ml(u,i,{download:e.download,offer:e.offer});', 'p=await ml(u,i,{download:e.download,offer:e.offer});artDelivery.delivered(r,p);'),
            ('S=await ml(b,ue("svg"),{download:Ka,offer:Ya});', 'S=await ml(b,ue("svg"),{download:Ka,offer:Ya});artDelivery.delivered("svg",S);'),
        ]:
            if source.count(old) != 1:
                raise SystemExit('编辑器版本不符，无法接入作品交付 ' + old)
            source = source.replace(old, new)
        script.write_text(hook + '\n' + source)
    # Allow retries of the already generated file without invoking the paid permit twice.
    if 'artDelivery.permit(' not in source:
        update(script, [
            ('Mc=(e,t="png")=>Po(vn("/v1/exports",{format:t,...e?{photoId:e}:{}}))',
             'Mc=(e,t="png")=>artDelivery.permit(t,Po(vn("/v1/exports",{format:t,...e?{photoId:e}:{}})))'),
            ('async function ml(e,t,o){const r=o.nav??navigator',
             'async function ml(e,t,o){artDelivery.retain(e,t,o.download);const r=o.nav??navigator'),
            ('return o.download(e,t),"downloaded"', 'return artDelivery.initiate(e,t,o.download),"downloaded"'),
        ])
    storage = root / 'storage.py'
    if 'result["receipt"]' not in storage.read_text():
        update(storage, [
            ('history=[dict(at=stamp(r["at"]), kind=r["kind"]', 'history=[dict(receipt=r["id"], at=stamp(r["at"]), kind=r["kind"]'),
            ('                self.debit(db, owner, action, ref)\n            result = {"ok": True}',
             '                charge = self.debit(db, owner, action, ref)\n'
             '            result = {"ok": True}\n'
             '            if action and not unlimited and charge is not None:\n'
             '                result["receipt"] = charge\n'
             '            elif action and ref and not unlimited:\n'
             '                row = db.execute("SELECT id FROM ledger WHERE owner=? AND ref=? AND refunded=0", (owner,ref)).fetchone()\n'
             '                if row:\n                    result["receipt"] = row[0]'),
        ])
    server = root / 'server.py'
    event = '            name = str(body.get("name",""))'
    if 'if name == "artnow_flow"' not in server.read_text():
        update(server, [(event, event + '\n            if name == "artnow_flow" and self.unlimited():\n                return self.json({"ok": True})')])


def install(root):
    site = root / 'site'
    styles = site / 'styles'
    editor = root.parent / 'engineering/raw/app/index.html'
    if not all(p.is_file() for p in (editor, root / 'style-compose.mjs', styles / 'panel.js',
                                     styles / 'material.js', root / 'tools/style_metrics.py')):
        raise SystemExit('请选择包含 server.py 和 site/styles 的排版工作台目录。')

    rules = subprocess.check_output(['node', str(HERE / 'build-poster-rules.cjs')])
    (styles / 'poster-rules.js').write_bytes(rules)
    integrate_image_copy(root)
    integrate_layer_actions(root)
    integrate_operations(root)
    integrate_workspace_entry(root)
    integrate_delivery(root)
    for name in ('layout.js', 'strategies.js', 'reference.js'):
        shutil.copy2(STUDIO / 'engine' / name, root.parent / 'studio/engine' / name)
    # The host supplies the original portfolio frames alongside the shared layout engine.
    integrate_people(root)
    renderer = root / 'render-design.mjs'
    # Install into the base host or upgrade the earlier plain-draft-only hook.
    source = renderer.read_text()
    if "import {composeVisualStyle,planDraft,finishDraft}" not in source:
        source = source.replace("import {tunePlainDraft} from './site/styles/visual-layout.js';\n", "")
        source = source.replace("""      const layoutMethods=hasPhoto||ref||grid?.locked||zones.length||locked.length||sample
        ? [] : tunePlainDraft(groups,width,height,paper);
""", "").replace("stats:{layoutMethods,lockedGridTemplate:template,", "stats:{lockedGridTemplate:template,")
        for marker, change in [
            ("import {composeVisualStyle}", "import {composeVisualStyle,planDraft,finishDraft}"),
            ("const font=inkFonts(e,fontSettings)", """const font=inkFonts(e,field?.role===fontSettings?.posterRole && fontSettings?.posterFace
    ? {...fontSettings,zh:'bk-'+fontSettings.posterFace.face,zhW:fontSettings.posterFace.weight} : fontSettings)"""),
            ("      const groups=layoutGroups(candidate.elements,links,settings.fonts,locked)", """      const plan=ref||grid?.locked||zones.length||locked.length||sample||settings.exact ? null : planDraft(copy,settings);
      const fonts=plan?.profile ? {...settings.fonts,posterFace:plan.profile,posterRole:plan.role} : settings.fonts;
      const groups=layoutGroups(candidate.elements,links,fonts,locked)"""),
            ("      const design={seed:serial,pageSeed:serial,", """      const decisions=plan ? finishDraft(groups,copy,width,height,paper,plan,hasPhoto) : {layoutMethods:[]};
      const design={seed:serial,pageSeed:serial,"""),
            ("stats:{lockedGridTemplate:template,", "stats:{...decisions,lockedGridTemplate:template,"),
        ]:
            if source.count(marker) != 1:
                raise SystemExit('普通起稿入口版本不匹配 ' + marker[:50])
            source = source.replace(marker, change)
        renderer.write_text(source)
    install_title_fonts(root)
    update(root / 'render-design.mjs', [
        ("  const lockBatch=request.count===4&&!settings.first;",
         "  const last = request.recent?.at(-1);\n"
         "  const start = op === 'swap' && request.seed == null && Number.isSafeInteger(last?.drawIndex)"
         " ? last.drawIndex + 1 : seed;"),
        ("const serial=(seed+index+trial)>>>0;", "const serial=(start+index+trial)>>>0;"),
        ("const variants=lockBatch?['a','b','c','inset']:['a','b','c',null,null,null];",
         "const variants = request.count===4 && !settings.first && index>=2 ? ['a','b','c'] : ['a','b','c','inset',...Array(12).fill(null)];"),
        ("generateLayout({width,height,seed:serial,fields,excludedPhotoStrategies,grid:grid||nativeRoom,",
         "generateLayout({width,height,seed:serial,fields,excludedPhotoStrategies,"
         "previousReferenceId:op==='swap' ? drafts.at(-1)?.design.signature.structure || last?.structure : null,grid:grid||nativeRoom,"),
        ("signature:{positions:groups.slice", "signature:{drawIndex:serial,positions:groups.slice"),
    ])
    for source in (HERE / 'styles').iterdir():
        if source.is_file():
            shutil.copy2(source, styles / source.name)
    for name in ('refined.css', 'refined.js', 'style-compose.mjs'):
        shutil.copy2(HERE / name, root)
    shutil.copytree(HERE / 'scene-art', site / 'scene-art', dirs_exist_ok=True)
    shutil.copytree(HERE / 'checks', root / 'checks', dirs_exist_ok=True)
    for name in ('directions.js', 'editorial.js', 'direction-art.js', 'draw-layouts.js'):
        shutil.copy2(STUDIO / 'styles' / name, styles)
    for name in ('plates', 'previews'):
        shutil.copytree(STUDIO / 'styles' / name, styles / name, dirs_exist_ok=True)
    shutil.copy2(STUDIO / 'favicon.svg', styles / 'artnow-icon.svg')

    shutil.copy2(STUDIO / 'storage-upgrade.js', styles)
    for variant in ('raw', 'readable'):
        assets = root.parent / 'engineering' / variant / 'assets'
        if assets.is_dir():
            shutil.copy2(STUDIO / 'storage-upgrade.js', assets)
    workspace_page = site / 'app/index.html'
    workspace_page.parent.mkdir(exist_ok=True)
    if not workspace_page.exists():
        shutil.copy2(editor, workspace_page)
    update(workspace_page, [('向开发者吐槽', '意见反馈')])
    for page in (workspace_page, site / 'index.html', site / 'sign-in/index.html', styles / 'index.html'):
        content = page.read_text()
        content = re.sub(r'(/site/assets/favicon\.png)" type="image/png"', '/styles/artnow-icon.svg" type="image/svg+xml"', content)
        for src in ('/logo.webp','/site/assets/logo.webp','/brand-mark.webp'):
            content = content.replace('src="' + src + '"', 'src="/styles/artnow-wordmark.svg"')
        page.write_text(content)
    update(root / 'server.py', [('original=(ARCHIVE/"app/index.html").read_bytes()',
                                 'original=(SITE/"app/index.html").read_bytes()')])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('workspace', type=Path)
    install(parser.parse_args().workspace.resolve())
