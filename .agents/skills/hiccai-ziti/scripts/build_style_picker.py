#!/usr/bin/env python3
"""Build the offline style picker from the skill's local catalog."""
from html import escape
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DARK = {"C023", "C026", "C029", "C030", "C032", "C034", "C035", "C039", "C040", "C041"}
PAGE = r"""<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>hiccai-ziti 字体图鉴</title>
<style>
:root{color-scheme:light;--paper:#f4efe4;--ink:#282a24;--muted:#615f53;--rule:#bdb5a4;--accent:#9f3c2e}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.5 Inter,"PingFang SC",system-ui,sans-serif}
main{width:min(1352px,calc(100% - 56px));margin:auto}header{padding:46px 0 30px;border-bottom:1px solid var(--rule)}
h1,p{margin:0}h1{font:650 clamp(42px,7vw,92px)/1.05 "Instrument Serif","Songti SC","Noto Serif CJK SC",serif;letter-spacing:-.035em}
header p{margin-top:11px;color:var(--muted)}.controls{display:grid;grid-template-columns:1fr 1fr auto;gap:16px;align-items:end;padding:20px 0 14px}
label{display:grid;gap:5px}input,textarea,button{font:inherit;color:inherit}input,textarea{background:#fcf9f1;border:1px solid var(--rule);border-radius:3px;padding:9px;width:100%}
.views{display:flex;gap:6px}button{cursor:pointer}button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.views button,.copy{border:1px solid var(--rule);background:#fcf9f1;padding:9px 13px;border-radius:3px;white-space:nowrap}.views button[aria-pressed=true],.copy{color:#fcf9f1;background:var(--ink);border-color:var(--ink)}
.selection{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:end;margin-bottom:16px}.selection[hidden]{display:none}.selection textarea{height:64px;resize:vertical}.message{grid-column:1/-1;color:var(--muted)}
#count{margin:0 0 10px;color:var(--muted)}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(225px,1fr));gap:14px;padding-bottom:44px}
.card{min-width:0;width:100%;text-align:left;padding:0;background:#fcf9f1;border:1px solid var(--rule);border-radius:4px;overflow:hidden}.card:hover,.card[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.card[hidden]{display:none}.sample{display:block;height:220px;background:#f9f6ef;padding:14px}.sample.dark{background:#263632}.sample img{display:block;width:100%;height:100%;object-fit:contain}
.caption{display:grid;gap:3px;padding:10px 12px;border-top:1px solid var(--rule)}.code{font:12px/1.4 "IBM Plex Mono",monospace;color:var(--accent)}.name{font-weight:600}.text{color:var(--muted);font-size:13px}
@media(max-width:640px){main{width:calc(100% - 24px)}header{padding-top:30px}.controls{grid-template-columns:1fr}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.sample{height:160px;padding:8px}.caption{padding:8px}}
</style>
<main>
<header><h1>字体图鉴</h1><p>点选字样，复制调用指令并贴回当前聊天。</p></header>
<div class="controls">
<label>查找风格<input id="query" type="search" placeholder="风格名称、案例编号或样字"></label>
<label>你的文案（可选）<textarea id="text" rows="1"></textarea></label>
<div class="views" aria-label="预览方式"><button id="letters" type="button" aria-pressed="true">原字样</button><button id="posters" type="button" aria-pressed="false">海报</button></div>
</div>
<div id="selection" class="selection" hidden>
<label>调用指令<textarea id="command" readonly></textarea></label><button id="copy" class="copy" type="button">复制指令</button>
<p id="message" class="message" role="status"></p>
</div>
<p id="count" aria-live="polite">__COUNT__ 个案例</p>
<div class="grid">__CARDS__</div>
</main>
<script>
const el = id => document.getElementById(id);
const cards = [...document.querySelectorAll(".card")];
let selected;
function updateCommand() {
  if (!selected) return;
  const copy = el("text").value;
  el("command").value = "用 hiccai-ziti 的 " + selected.dataset.id + " 风格" +
    (copy.trim() ? "。目标文案：\n" + copy : "");
  el("message").textContent = "已选 " + selected.dataset.id + " · " + selected.dataset.name;
}
cards.forEach(card => card.addEventListener("click", () => {
  if (selected) selected.setAttribute("aria-pressed", "false");
  selected = card;
  card.setAttribute("aria-pressed", "true");
  el("selection").hidden = false;
  updateCommand();
  el("command").focus({preventScroll: true});
  el("selection").scrollIntoView({block:"nearest"});
}));
el("text").addEventListener("input", updateCommand);
el("query").addEventListener("input", () => {
  const words = el("query").value.trim().toLowerCase().split(/\s+/);
  cards.forEach(card => card.hidden = !words.every(word => card.dataset.search.includes(word)));
  const count = cards.filter(card => !card.hidden).length;
  el("count").textContent = count ? count + " 个案例" : "没有找到匹配的案例";
});
function preview(posters) {
  el("letters").setAttribute("aria-pressed", String(!posters));
  el("posters").setAttribute("aria-pressed", String(posters));
  cards.forEach(card => {
    const sample = card.querySelector(".sample");
    sample.querySelector("img").src = posters ? card.dataset.poster : card.dataset.lettering;
    sample.classList.toggle("dark", !posters && card.dataset.dark === "true");
    card.querySelector(".text").textContent = posters ? card.dataset.showcase : card.dataset.title;
  });
}
el("letters").addEventListener("click", () => preview(false));
el("posters").addEventListener("click", () => preview(true));
el("copy").addEventListener("click", async () => {
  const command = el("command");
  try {
    await navigator.clipboard.writeText(command.value);
    el("message").textContent = "已复制，贴回当前聊天即可。";
  } catch {
    command.focus();
    command.select();
    el("message").textContent = document.execCommand("copy") ? "已复制，贴回当前聊天即可。" : "已选中指令，请按 ⌘C 或 Ctrl+C 复制。";
  }
});
</script>
</html>
"""


def build_picker():
    manifest = json.loads((ROOT / "manifest.json").read_text())
    styles = json.loads((ROOT / "references/styles.json").read_text())
    names = {style["id"]: style["name"] for style in styles["styles"]}
    cards = []
    for case in manifest["cases"]:
        cid = case["id"]
        name = names[case["style"]]
        poster = "../" + case["image"]
        lettering = "../" + case.get("lettering_reference", case["image"])
        title = " ".join(case.get("lettering_text", case["title"]).splitlines())
        showcase = " ".join(case.get("showcase_text", case["title"]).splitlines())
        search = " ".join([cid, case["style"], name, title, showcase]).lower()
        dark = "true" if cid in DARK else "false"
        cards.append(
            f'<button type="button" class="card" aria-pressed="false"'
            f' data-id="{cid}" data-name="{escape(name)}" data-search="{escape(search)}"'
            f' data-lettering="{escape(lettering)}" data-poster="{escape(poster)}"'
            f' data-dark="{dark}" data-title="{escape(title)}" data-showcase="{escape(showcase)}">'
            f'<span class="sample{" dark" if dark == "true" else ""}"><img loading="lazy"'
            f' src="{escape(lettering)}" alt="{escape(name)}示例"></span>'
            f'<span class="caption"><span class="code">{cid} · {case["style"]}</span>'
            f'<span class="name">{escape(name)}</span><span class="text">{escape(title)}</span></span></button>'
        )
    page = PAGE.replace("__COUNT__", str(len(cards))).replace("__CARDS__", "\n".join(cards))
    (ROOT / "docs/style-picker.html").write_text(page)


if __name__ == "__main__":
    build_picker()
