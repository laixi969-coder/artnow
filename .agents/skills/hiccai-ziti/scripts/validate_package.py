#!/usr/bin/env python3
"""Validate the portable library using Python 3 standard library only."""
from pathlib import Path, PurePosixPath
import argparse
import collections
import hashlib
import json
import re
import struct
import sys
import zipfile


def digest(data):
    return hashlib.sha256(data).hexdigest()


def validate(root, archive=None, source=None):
    checks = []

    def check(ok, message):
        if not ok:
            raise ValueError(message)
        checks.append(message)

    root = root.resolve()
    m = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
    expected_v05 = [f'C{i:03d}' for i in range(1, 18) if i != 12]
    expected_v06 = [f'C{i:03d}' for i in range(18, 25)]
    expected_v07 = [f'C{i:03d}' for i in range(25, 39)]
    expected_v08 = [f'C{i:03d}' for i in range(39, 42)]
    expected_lettering = expected_v06 + expected_v07 + expected_v08
    expected = expected_v05 + expected_lettering
    actual = [c['id'] for c in m['cases']]
    check(m['version'] == '0.8' and m['case_count'] == len(expected) and actual == expected,
          '40 registered cases, including 3 new lettering styles')
    check(sorted(p.name for p in (root / 'cases').iterdir()) == expected,
          'Case directories match registry')

    expected_images = sorted(c['id'] for c in m['cases'] if c.get('image'))
    actual_images = sorted(p.stem for p in (root / 'assets').iterdir() if p.is_file())
    check(actual_images == expected_images == expected,
          f'{len(actual_images)} images match the registered cases')

    lettering_dir = root / 'assets' / 'lettering'
    check(sorted(p.name for p in lettering_dir.iterdir()) == [f'{cid}.png' for cid in expected_lettering],
          'One original lettering layer per reference-locked case')
    provenance = json.loads((root / 'provenance.json').read_text(encoding='utf-8'))
    check(provenance['version'] == m['version'], 'Provenance version matches the manifest')
    lettering_sources = provenance['v08_lettering']
    check(sorted(lettering_sources) == expected_lettering, 'Lettering provenance covers all locked cases')

    bodies = []
    source_text = source.read_text(encoding='utf-8') if source else None
    for c in m['cases']:
        for field in ['prompt', 'profile', 'audit']:
            p = (root / c[field]).resolve()
            check(root in p.parents and p.is_file(), f'{c["id"]} {field} exists')
        cid = c['id']
        img_p = (root / c['image']).resolve()
        check(root in img_p.parents and img_p.is_file(), f'{cid} image exists')
        if cid in expected_lettering:
            layer = lettering_dir / f'{cid}.png'
            check(c['lettering_reference'] == layer.relative_to(root).as_posix()
                  and all(line.strip() for line in c['lettering_text'].split('\n')),
                  f'{cid} references its original layer and text')
            data = layer.read_bytes()
            check(data.startswith(b'\x89PNG\r\n\x1a\n') and len(data) >= 33 and data[25] in (4, 6),
                  f'{cid} original lettering is a PNG with alpha')
            width, height = struct.unpack('>II', data[16:24])
            if 'lettering_parts' in c:
                parts = c['lettering_parts']
                check(parts['tracking'] >= 0 and parts['line_gap'] >= 0 and bool(parts['boxes']),
                      f'{cid} original parts declare spacing')
                for label, (x0, y0, x1, y1) in parts['boxes'].items():
                    check(label in c['lettering_text'] and 0 <= x0 < x1 <= width and 0 <= y0 < y1 <= height,
                          f'{cid} original part {label!r} is within the source layer')
            refs = lettering_sources[cid]
            check(digest(data) == refs['lettering_sha256'] and digest(img_p.read_bytes()) == refs['image_sha256'],
                  f'{cid} original lettering and showcase checksums match')
            if 'showcase_text' in c:
                review = refs['showcase']['lettering_review']
                check(c['showcase_text'] == refs['showcase']['text']
                      and set(c['showcase_text']) - set(c['lettering_text'])
                      and 19 <= review['checks_passed'] <= 20
                      and review['text_correct'] and review['critical_checks_passed'],
                      f'{cid} full-copy showcase text and review match')

        text = (root / c['prompt']).read_text(encoding='utf-8')
        body = text.split('<!-- EXCERPT START -->\n', 1)[1].split('\n<!-- EXCERPT END -->', 1)[0]
        a = json.loads((root / c['audit']).read_text(encoding='utf-8'))
        check(digest(body.encode()) == c['excerpt_sha256'] == a['excerpt_sha256']
              and len(body) == c['excerpt_characters'], f'{c["id"]} excerpt hash matches')
        cursor = 0
        previous_end = -1
        for i, seg in enumerate(a['segments']):
            sep = '' if i == 0 else seg['separator_before']
            check(body[cursor:cursor + len(sep)] == sep, f'{c["id"]} segment separator {i}')
            cursor += len(sep)
            n = seg['end'] - seg['start']
            s = body[cursor:cursor + n]
            check(seg['start'] >= previous_end and n > 0 and digest(s.encode()) == seg['sha256'],
                  f'{c["id"]} retained segment {i} intact and ordered')
            if source_text is not None and c['id'] in expected_v05:
                check(s == source_text[seg['start']:seg['end']], f'{c["id"]} source segment {i} verbatim')
            previous_end = seg['end']
            cursor += n
        check(cursor == len(body), f'{c["id"]} all excerpt characters accounted for')
        if source_text is not None and c['id'] in expected_v05:
            check(digest(source_text.encode()) == a['source_sha256'], f'{c["id"]} complete source hash matches')
        check(not re.search(r'2\s*版|3\s*[:：]\s*4|摄影|胶片|失焦|FRAGMENTS OF POETRY|MIDSUMMER CHAPTER|篆刻印章', body),
              f'{c["id"]} removed non-typography directives absent')
        bodies.append(body)
    check(len(set(bodies)) == len(expected), 'Distinct typography excerpts')

    styles = json.loads((root / 'references/styles.json').read_text(encoding='utf-8'))
    expected_styles = [
        'S001-A', 'S001-B', 'S001-C', 'S002', 'S003-A', 'S003-B',
        'S004', 'S005', 'S006', 'S007', 'S008',
        'S009-A', 'S009-B', 'S009-C', 'S010-A', 'S010-B', 'S011-A', 'S011-B',
        'S012-A', 'S012-B', 'S013-A', 'S013-B',
        'S014-A', 'S014-B', 'S014-C', 'S014-D',
        'S015-A', 'S015-B', 'S015-C', 'S015-D',
        'S016-A', 'S016-B',
        'S017-A', 'S017-B', 'S017-C',
    ]
    check(styles['version'] == m['version'] and styles['style_count'] == len(expected_styles)
          and [s['id'] for s in styles['styles']] == expected_styles,
          '35 style IDs preserved and extended')
    pairs = [(cid, s['id']) for s in styles['styles'] for cid in s['cases']]
    check(collections.Counter(cid for cid, _ in pairs) == collections.Counter(expected),
          'All cases assigned exactly once in primary style index')
    check(dict(pairs) == {c['id']: c['style'] for c in m['cases']}, 'Style and case machine indices agree')

    human_case_table = (root / 'references/cases.md').read_text(encoding='utf-8')
    human_style_table = (root / 'references/styles.md').read_text(encoding='utf-8')
    case_rows = re.findall(r'^\| (C\d{3}) \|', human_case_table, re.M)
    style_rows = re.findall(r'^\| (S\d{3}(?:-[A-Z])?) \|', human_style_table, re.M)
    check(case_rows == expected and style_rows == expected_styles, 'Human indices agree with machine indices')

    for c in m['cases']:
        row = next(line for line in human_case_table.splitlines() if line.startswith('| ' + c['id'] + ' |'))
        image_ok = (c['image'] in row) if c.get('image') else ('待补齐' in row)
        check(f'| {c["style"]} |' in row and c['prompt'] in row and image_ok,
              f'{c["id"]} human case row agrees')
        if c.get('lettering_reference'):
            check(c['lettering_reference'] in row, f'{c["id"]} human case row links the original lettering')
    for s in styles['styles']:
        row = next(line for line in human_style_table.splitlines() if line.startswith('| ' + s['id'] + ' |'))
        check(re.findall(r'\[(C\d{3})\]', row) == s['cases'], f'{s["id"]} human style row agrees')

    for p in root.rglob('*'):
        if '.git' in p.relative_to(root).parts:
            continue
        check(not p.is_symlink(), 'No symlink: ' + p.relative_to(root).as_posix())
        if not p.is_file() or p.suffix not in {'.md', '.json', '.py'}:
            continue
        text = p.read_text(encoding='utf-8')
        check(not (set(re.findall(r'\bC\d{3}\b', text)) - set(expected)),
              'Only active case IDs in ' + p.relative_to(root).as_posix())
        if p.suffix == '.md':
            for target in re.findall(r'\]\(([^)]+)\)', text):
                if re.match(r'^[a-zA-Z][a-zA-Z0-9+.-]*:', target) or target.startswith('#'):
                    continue
                target = target.split('#', 1)[0]
                path = (p.parent / target).resolve()
                check((root == path or root in path.parents) and path.exists(),
                      f'Local link resolves: {p.relative_to(root).as_posix()} -> {target}')

    for name, h in provenance['v03_review_files_sha256'].items():
        check(digest((root / 'references' / name).read_bytes()) == h, f'V0.3 review preserved: {name}')
    for name, h in provenance['images'].items():
        check(digest((root / name).read_bytes()) == h, f'V0.4 image preserved: {name}')
    for name, original_hash in provenance['v06_extension']['v06_images_sha256'].items():
        cid = Path(name).stem
        check(lettering_sources[cid]['source_sha256'] == original_hash, f'V0.6 lettering source traced: {name}')
    check(provenance['deduplication']['source_occurrences'] == 2
          and provenance['deduplication']['retained_occurrences'] == 1,
          'Duplicate source occurrence resolved to one registered case')

    result = {
        'version': m['version'],
        'status': 'passed',
        'case_count': len(expected),
        'image_count': len(actual_images),
        'pending_image_count': len(expected) - len(actual_images),
        'style_count': len(expected_styles),
        'lettering_reference_count': len(lettering_sources),
        'checks_passed': len(checks),
        'source_verbatim_checked': source_text is not None,
        'image_generation_tested': False,
    }
    if archive:
        check(archive.stat().st_size < 20_000_000, 'ZIP strictly below 20 MB decimal')
        with zipfile.ZipFile(archive) as z:
            check(z.testzip() is None, 'ZIP CRC integrity passed')
            names = z.namelist()
            check(len(names) == len(set(names)), 'ZIP contains no duplicate member names')
            flat_layout = 'SKILL.md' in names
            prefix = '' if flat_layout else root.name + '/'
            expected_names = sorted(prefix + p.relative_to(root).as_posix()
                                    for p in root.rglob('*') if p.is_file())
            check(sorted(names) == expected_names, 'ZIP contains exactly release files')
            for name in names:
                check(not PurePosixPath(name).is_absolute() and '..' not in PurePosixPath(name).parts,
                      'ZIP member path safe: ' + name)
                rel = PurePosixPath(name) if flat_layout else PurePosixPath(name).relative_to(root.name)
                check(z.read(name) == (root / str(rel)).read_bytes(), 'ZIP bytes match: ' + name)
        result.update(zip_bytes=archive.stat().st_size, zip_sha256=digest(archive.read_bytes()),
                      zip_members=len(names), checks_passed=len(checks))
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--zip', type=Path, dest='archive')
    parser.add_argument('--source', type=Path, help='Optional original user source for verbatim comparison')
    args = parser.parse_args()
    try:
        print(json.dumps(validate(args.root, args.archive, args.source), ensure_ascii=False, indent=2))
    except (ValueError, KeyError, IndexError, OSError, zipfile.BadZipFile) as exc:
        print('Validation failed: ' + str(exc), file=sys.stderr)
        sys.exit(1)
