"""Poster-writing agent. Read the installed skill, including its medium-specific reference."""
from pathlib import Path
import re

SKILL = Path(__file__).resolve().parents[1] / "skills" / "hiccai-wenan"
GUIDE = (SKILL / "SKILL.md").read_text()
FORMATS = (SKILL / "references/formats.md").read_text()
NAME = re.search(r"^name: (.+)$", GUIDE, re.M)[1]
VERSION = re.search(r"version: ([\d.]+)", GUIDE)[1]
if NAME != 'hiccai-wenan':
    raise ValueError("ArtNow requires hiccai-wenan")


def instructions(enabled, short=False):
    if not enabled:
        return ''
    # Materialize just the relevant instructions to fit local models' context windows.
    tags = ('- **信息精确**', '- **语言有动作**', '- **图文分工**', '品牌主张、主视觉')
    rules = [line for line in GUIDE.splitlines() if line.startswith(tags)]
    poster = FORMATS.split('## 广告语、海报、系列', 1)[1].split('\n## ', 1)[0]
    if short:
        rules = [r for r in rules if r.startswith(('- **信息精确**', '- **语言有动作**'))]
    else:
        rules.extend([line for line in poster.splitlines() if line.startswith(('广告语优先', '交给设计师'))])
    return '\n'.join([f'执行 {NAME} v{VERSION} 的海报写作要求，输出格式服从当前任务。', *rules,
                      'English copy should sound written in English. Prefer an image-specific verb over generic praise.'])


def refine(observations, config):
    """Optional text-only pass. Send the observation and proposed lines, never image bytes."""
    from .models import complete
    from image_copy import SCHEMA, PROMPT, validate
    import json
    return complete('text', [
        {'role':'system','content':instructions(config['skill']) + '\n' + PROMPT},
        {'role':'user','content':'根据以下画面观察与初稿，重写三组中英文海报短句。保留 summary。\n'
         + json.dumps(observations, ensure_ascii=False)}],
        SCHEMA, validate, operation='refine')
