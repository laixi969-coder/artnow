"""Offline alternatives when the full vision model is unavailable."""
import colorsys
import json
from pathlib import Path
import shutil
import subprocess
import sys

# Prefer specific subjects over the broader parent classes returned by Vision.
SUBJECTS = [
    ('boat sailboat watercraft', '船', '离岸', 'Offshore', '船头指向岸上看不见的地方。', 'The bow points beyond the shore.'),
    ('seashell scallop conch', '贝壳', '一枚海岸', 'A Pocket Coast', '每一道纹路，都是海退去的地方。', 'Each ridge marks a retreating tide.'),
    ('mountain mountain_peak hill', '山峦', '山的另一面', 'Over the Ridge', '越过一条山脊，天又宽了一点。', 'Beyond the ridge, the sky opens up.'),
    ('book bookshelf', '书籍', '字里行间', 'Between the Lines', '翻过这一页，换一个人的眼睛。', 'Turn a page and borrow another pair of eyes.'),
    ('cat kitten', '猫', '猫的时间', 'Cat Time', '今天的日程，留给一场长觉。', 'The afternoon is booked for a nap.'),
    ('dog puppy', '狗', '再走一圈', 'One More Walk', '同一条路，每天都有新气味。', 'Same street, a different scent every day.'),
    ('bird', '鸟', '借一阵风', 'On the Wing', '不用地图，也能找到来时的路。', 'Finding the way back without a map.'),
    ('flower bouquet blossom', '花', '花期', 'In Bloom', '从第一片花瓣打开的那天算起。', 'Count from the day the first petal opened.'),
    ('coffee espresso latte', '咖啡', '醒来之前', 'First Pour', '让清晨从一杯咖啡开始。', 'Start the morning with a cup of coffee.'),
    ('food dish fruit vegetable dessert', '食物', '趁现在', 'Take a Bite', '把这一口，留给先到的人。', 'The first bite goes to the early arrival.'),
    ('beach sea ocean coast', '海岸', '听潮', 'Tide Notes', '海把同一句话说了很多遍。', 'The sea repeats itself in waves.'),
    ('waterfall river lake water', '水面', '水的形状', 'Waterlines', '风一经过，水就换了笔迹。', 'Each gust changes the handwriting of water.'),
    ('forest tree foliage plant leaf', '植物', '向光生长', 'Leaf by Leaf', '叶子的方向，记着光从哪里来。', 'Each leaf remembers where the light came from.'),
    ('building architecture city street', '建筑', '街角停一停', 'Street Level', '抬头看，楼与楼之间还有一线天。', 'Look up at the slice of sky between buildings.'),
    ('portrait person people face human', '人物', '镜头这边', 'A Portrait', '把这一刻留给画面里的人。', 'This moment belongs to the person in the frame.'),
    ('automobile car motorcycle bicycle', '车', '换条路走', 'A Different Route', '下个路口，我们往另一边转。', 'At the next turn, take the other way.'),
    ('sunset sunrise sky cloud cloudy', '天空', '天色渐变', 'Open Sky', '抬头时，天空又换了一种颜色。', 'Look up and the sky has changed again.'),
    ('art illustrations painting drawing', '绘画', '纸上相逢', 'On Paper', '线条停下来的地方，颜色接着走。', 'Where the line stops, colour carries on.'),
]


def subjects(path):
    if sys.platform != 'darwin' or not shutil.which('swift'):
        return []
    try:
        result = subprocess.run(['swift', str(Path(__file__).with_name('classify.swift')), str(path)],
                                capture_output=True, check=True, timeout=12)
        return json.loads(result.stdout)
    except (OSError, ValueError, subprocess.SubprocessError):
        return []


def palette(raw):
    from editor_vision import thumbnail, flatten_rgba

    _, _, pixels = thumbnail(raw, 48)
    bins = [0] * 9
    for r, g, b in flatten_rgba(pixels):
        hue, sat, val = colorsys.rgb_to_hsv(r/255, g/255, b/255)
        if sat < .16 or val < .18:
            bins[6 if val < .28 else 7 if val < .72 else 8] += .35
        else:
            bins[round(hue * 6) % 6] += sat
    return [('红', 'Red'), ('金黄', 'Gold'), ('绿', 'Green'), ('青', 'Teal'),
            ('蓝', 'Blue'), ('紫', 'Violet'), ('黑', 'Black'), ('灰', 'Grey'),
            ('白', 'White')][bins.index(max(bins))]


def suggest(path, raw, alternate=False):
    labels = subjects(path)
    zh, en = palette(raw)
    matches = [row for tags, *row in SUBJECTS if set(tags.split()).intersection(labels)]
    lines = []
    if matches:
        name, *first = matches[0]
        summary = f'识别到{name}，画面带有{zh}色。'
        lines.append(first)
        if name == '贝壳':
            lines.append(('听见海了吗', 'Can You Hear It?', '贴近耳朵，试试海有多远。', 'Hold it to your ear. How far away is the sea?'))
        elif name == '船':
            lines.append(('下一道浪', 'The Next Wave', '船头刚落下，又抬了起来。', 'The bow dips, then lifts again.'))
        elif name == '山峦':
            lines.append(('上山去', 'Take the High Road', '走到云影落在脚下的地方。', 'Walk until the clouds cast shadows at your feet.'))
    else:
        summary = f'画面带有{zh}色，试试从色彩和光影起笔。'
    lines.extend([
        (f'一点{zh}', f'A Hint of {en}', f'视线先落在那一抹{zh}上。', f'The eye goes straight to that touch of {en.lower()}.'),
        ('画外', 'Beyond the Frame', '取景框之外，还留着半个故事。', 'Half the story lies outside the frame.'),
        (f'{zh}色底片', f'{en} Exposure', f'这一天，在记忆里是{zh}色的。', f'I remember that day in {en.lower()}.'),
        ('停一秒', 'Hold Still', '让脚步慢下来，让眼睛再走一会儿。', 'Stand still and let your eyes wander.'),
        ('光的落点', 'Where Light Falls', '顺着明暗交界处，再看一遍。', 'Follow the edge of the shadow. Look again.'),
    ])
    return {'source': 'local', 'summary': summary,
            'candidates': [dict(zip(('zh','en','lineZh','lineEn'), row))
                           for row in (lines[-3:] if alternate else lines[:3])]}
