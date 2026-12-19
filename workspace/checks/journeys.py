"""Synthetic creation cohort. Does not touch a user's history."""
import json
from pathlib import Path
import sqlite3
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'operations'))
from report import journeys

db=sqlite3.connect(':memory:')
db.execute('CREATE TABLE events(owner,name,props,at)')
def emit(work,stage,when=1,**extra):
    props=dict(creation=work,stage=stage,device='desktop',entry='photo',format='png')
    props.update(extra)
    db.execute("INSERT INTO events VALUES('owner','artnow_flow',?,?)",(json.dumps(props),when))

for i in 'abcde':
    emit(i,'entry')
    if i!='e':
        emit(i,'canvas',2)
        emit(i,'download',3)
for i in 'aab':
    emit(i,'success',4)
emit('b','entry',5)
emit('c','success',90000)
emit('d','success',7,format='project')
emit('f','entry',95000)
emit('f','success',95001)
emit('g','entry',entry='example')
emit('h','entry',test=True)
emit('i','entry',-50)
emit('i','entry',20)
result=journeys(db,0,100000)['groups'][0]
assert (result['starts'],result['canvas'],result['download'],result['mature'],result['confirmed'])==(6,4,4,5,2),result
print('PASS',result)
