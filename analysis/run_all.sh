set -e
cd /home/claude/analysis
python3 pipeline.py > /tmp/pipe.log 2>&1
python3 analysis2.py > /tmp/a2.log 2>&1
python3 - <<'PY'
import json
D='/home/claude/site/public/data/'
g=json.load(open(D+'great.json')); g.pop('games',None); json.dump(g,open(D+'great.json','w'),separators=(',',':'))
d=json.load(open(D+'desc.json'))
if isinstance(d,dict): json.dump(d['desc'],open(D+'desc.json','w'),separators=(',',':'))
PY
echo done
python3 demo.py > /tmp/demo.log 2>&1
python3 sens.py > /tmp/sens.log 2>&1
(cd /home/claude/ext && python3 kickers.py > /tmp/k.log 2>&1)
echo all-done
