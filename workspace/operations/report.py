"""Local calendar days, unique accounts, and historical calls priced at invocation time."""
from collections import Counter, defaultdict
from datetime import date, timedelta, datetime
import hashlib
import json
import math
import time


def midnight(day):
    return datetime.combine(day,datetime.min.time()).timestamp()


def day_of(timestamp):
    return date.fromtimestamp(timestamp).isoformat()


def user_id(uid):
    return 'U-' + hashlib.sha256(uid.encode()).hexdigest()[:8].upper() if uid else '已注销用户'


def journeys(db, start, now):
    # Attribute reopened projects to their first start, even across calendar boundaries.
    rows = {}
    for uid, at, raw in db.execute("""SELECT owner,at,props FROM events
            WHERE name='artnow_flow' AND owner IS NOT NULL AND at<=? AND json_valid(props)
            ORDER BY at""",(now,)):
        p = json.loads(raw)
        if not isinstance(p, dict) or not isinstance(p.get('creation'), str) or not p['creation'] or p.get('test'):
            continue
        key = (uid, p['creation'])
        stage = p.get('stage')
        if stage == 'entry' and key not in rows:
            if p.get('entry') not in ('photo','text','reference','blank','template') or p.get('device') not in ('desktop','mini'):
                continue
            rows[key] = dict(entry=p['entry'], device=p['device'], first=at, draws=0)
        row = rows.get(key)
        if not row or row['first'] < start:
            continue
        if stage == 'draw':
            row['draws'] += 1
        if stage in ('canvas','adopt','style','export_request','generated','download','success','failed'):
            if stage in ('export_request','generated','download','success','failed') and p.get('format') not in ('png','pdf','psd','svg','video'):
                continue
            row.setdefault(stage, at)
            if stage == 'adopt' and isinstance(p.get('style'),str):
                row['choice'] = p['style'][:32]
    groups = defaultdict(Counter)
    choices = Counter()
    for row in rows.values():
        if row['first'] < start:
            continue
        for name in ('全部', row['device']+' / '+row['entry']):
            group = groups[name]
            group['starts'] += 1
            group['draws'] += row['draws']
            for stage in ('canvas','adopt','style','export_request','generated','download','failed'):
                group[stage] += int(stage in row)
            if row['first'] + 86400 <= now:
                group['mature'] += 1
                group['confirmed'] += int(row.get('success',now+1) <= row['first']+86400)
        if 'choice' in row:
            choices[row['choice']] += 1
    return {'groups':[dict(name=name,**counts) for name,counts in groups.items()], 'choices':dict(choices)}


def report(store, days):
    today = date.today()
    first = today - timedelta(days=days-1)
    start = midnight(first)
    calendar = [(first+timedelta(days=i)).isoformat() for i in range(days)]
    daily = {d:Counter() for d in calendar}
    visitors = defaultdict(set)
    people = defaultdict(Counter)
    stages = defaultdict(set)
    features, credits, languages, contexts = (Counter() for _ in range(4))
    groups = {}
    tasks = defaultdict(Counter)
    joined = {}
    totals = Counter()
    latency = []
    table = []

    def activity(owner, at, key):
        day = day_of(at)
        if not owner or day not in daily:
            return
        visitors[owner].add(day)
        daily[day][key] += 1
        stages[key].add(owner)
        people[owner][key] += 1
        people[owner]['last'] = max(people[owner]['last'],at)
        totals[key] += 1

    with store.connect() as db:
        db.execute("BEGIN")
        flow = journeys(db,start,time.time())
        totals['accounts'] = db.execute('SELECT count(*) FROM accounts').fetchone()[0]
        totals['monthCost'],totals['monthUnknown'] = db.execute(
            "SELECT sum(cost),count(*)-count(cost) FROM model_usage WHERE at>=? AND provider!='system'",
            (midnight(today.replace(day=1)),)).fetchone()
        for uid,ts in db.execute('SELECT id,created FROM accounts WHERE created>=?',(start,)):
            activity(uid,ts,'new')
            joined[uid] = date.fromtimestamp(ts)
        for uid,ts,key in db.execute("SELECT owner,at,name FROM events WHERE at>=? AND owner IS NOT NULL",(start,)):
            if key in ('editor_open','poster_shown','edit','words','home_choice','export','save','share','image_copy_apply'):
                activity(uid,ts,'event_'+key)
                features[key] += 1
        for lang,entry,automatic,count in db.execute("""SELECT json_extract(props,'$.language'),json_extract(props,'$.entry'),json_extract(props,'$.automatic'),count(*)
                 FROM events WHERE name='image_copy_apply' AND at>=? AND json_valid(props) GROUP BY 1,2,3""",(start,)):
            totals['autoApplied'] += count if automatic else 0
            if lang in ('both','en','zh'):
                languages[lang] += count
            if entry in ('home','editor','style','upload','background'):
                contexts[entry] += count
        has_photos = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='editor_photos'").fetchone()
        if has_photos:
            for uid,ts,kind in db.execute('SELECT owner,created,kind FROM editor_photos WHERE created>=?',(start,)):
                activity(uid,ts,'photo_'+kind)
        for uid,created,updated in db.execute('SELECT owner,created,updated FROM works WHERE updated>=?',(start,)):
            activity(uid,updated,'saved')
            if created>=start:
                activity(uid,created,'created')
        for uid,ts,amount,action in db.execute("""SELECT owner,at,-delta,action FROM ledger
                WHERE at>=? AND kind='charge' AND refunded=0""",(start,)):
            activity(uid,ts,'charge')
            credits[action] += amount
            daily[day_of(ts)]['credits'] += amount
            totals['credits'] += amount
            if action.startswith('export'):
                activity(uid,ts,'paidExports')
        for row in db.execute('SELECT * FROM model_usage WHERE at>=? ORDER BY at DESC',(start,)):
            uid,ts,role = row['owner'],row['at'],row['role']
            day = day_of(ts)
            if day not in daily:
                continue
            task = row['task']
            if len(table)<200:
                table.append({**dict(row),'owner':'系统测试' if task=='test' else user_id(uid)})
            if row['provider']=='system':
                # A local heuristic is not another model call after an API error.
                totals['quickSuggestions'] += 1
                daily[day]['quickSuggestions'] += 1
                activity(uid,ts,'suggestions')
                continue
            name = row['model']
            idx = (role,name,row['provider'],row['platform'])
            stats, series, timings = groups.setdefault(idx,(Counter(),defaultdict(Counter),[]))
            latency.append(row['duration'])
            timings.append(row['duration'])
            amount = row['cost']
            if uid:
                activity(uid,ts,'uses')
                people[uid]['cost'] += amount or 0
                people[uid]['unknown'] += int(amount is None)
            for bucket in (stats,totals,daily[day],series[day],tasks[task]):
                bucket['tests'] += int(task=='test')
                bucket['imageRequests'] += int(role=='vision' and row['images'] and task!='test' and row['provider']!='system')
                bucket['calls'] += 1
                bucket[role] += 1
                bucket['failures'] += 1-row['ok']
                bucket['tokensIn'] += row['input_tokens'] or 0
                bucket['tokensOut'] += row['output_tokens'] or 0
                bucket['images'] += row['images']
                bucket['duration'] += row['duration']
                bucket['cost'] += amount or 0
                bucket['unknown'] += int(amount is None)
                bucket['missingTokens'] += int(row['input_tokens'] is None or row['output_tokens'] is None)
                bucket['skillCalls'] += int(bool(row['skill']))
        audit = [dict(row) for row in db.execute("SELECT at,details FROM admin_changes ORDER BY at DESC LIMIT 10")]
    def percentile(values):
        return sorted(values)[math.ceil(len(values)*.95)-1] if values else None

    models = [{'role':role,'name':name,'provider':provider,'platform':platform,'stats':stats,'p95':percentile(times),
               'series':[series[d] for d in calendar]}
              for (role,name,provider,platform),(stats,series,times) in groups.items()]
    users = []
    for uid,active in visitors.items():
        for day in active:
            daily[day]['active'] += 1
        users.append(dict(people[uid],name=user_id(uid),days=len(active)))
    # Exclude the unfinished current day and young accounts from retention denominators.
    retention = []
    for lag in (1, 3, 7, 14, 30):
        dates = {uid:created+timedelta(days=lag) for uid,created in joined.items()
                 if created+timedelta(days=lag)<today}
        returned = sum(day.isoformat() in visitors[uid] for uid,day in dates.items())
        retention.append(dict(lag=lag,eligible=len(dates),returned=returned))
    totals['active'] = len(visitors)
    totals['returning'] = sum(len(v)>1 for v in visitors.values())
    totals['p95'] = percentile(latency)
    totals['makers'] = len(stages['saved'])
    totals['aiUsers'] = len(stages['uses'])
    totals['uploaders'] = len(stages['photo_upload'])
    totals['appliedUsers'] = len(stages['event_image_copy_apply'])
    users.sort(key=lambda x:x['last'],reverse=True)
    return dict(days=calendar,series=list(daily.values()),totals=totals,
                tasks=tasks,retention=retention,users=users[:500],models=models,features=features,credits=credits,logs=table,
                flow=flow,languages=languages,contexts=contexts,audit=audit,generated=time.time())
