import json, sys, numpy as np, pandas as pd
from scipy import stats as st
sys.path.insert(0,'/home/claude/src/regression/regression'); import regression as reg
p=pd.read_pickle('punts_clean.pkl'); M=json.load(open('/home/claude/site/public/data/model.json'))
fp=p[p.in_metric&(p.season<=2025)]
def X(d,m):
    x=pd.DataFrame({'yfog':d.yfog.astype(float)}); x['yfog^2']=x.yfog**2
    if m=='cubic': x['yfog^3']=x.yfog**3
    if m=='quad_dome': x['dome']=d.dome.astype(float)
    return x
out={}
base={}
for m in ['quadratic','cubic','quad_dome']:
    r=reg.LinearRegTrain(fp.ep_end.to_numpy(float),X(fp,m))
    base[m]=p.ep_end-r.predict(X(p,m))
R=p[(p.season_type=='REG')&p.in_metric].copy()
for m in base: R[m]=base[m][R.index]
g=R.groupby(['season','punter_player_id']).agg(n=('epa','size'),q=('quadratic','mean'),c=('cubic','mean'),d=('quad_dome','mean'),all_=('epa_all','mean')).reset_index()
g=g[g.n>=30]
for k,lab in [('c','Cubic'),('d','Quadratic + dome')]:
    out[lab]=dict(pearson=float(st.pearsonr(g.q,g[k])[0]),spearman=float(st.spearmanr(g.q,g[k])[0]),max_abs=float((g.q-g[k]).abs().max()),mean_abs=float((g.q-g[k]).abs().mean()),n=len(g))
# muffs included
A=p[(p.season_type=='REG')&p.end_flag.isin(['change_of_poss','ret_td','safety_against','replay_flag','retained','pos_td','safety_for'])]
ga=A.groupby(['season','punter_player_id']).agg(n=('epa_all','size'),a=('epa_all','mean')).reset_index()
gg=g.merge(ga,on=['season','punter_player_id'])
out['Including muffs recovered']=dict(pearson=float(st.pearsonr(gg.q,gg.a)[0]),spearman=float(st.spearmanr(gg.q,gg.a)[0]),max_abs=float((gg.q-gg.a).abs().max()),mean_abs=float((gg.q-gg.a).abs().mean()),n=len(gg))
# dome-team effect
dsh=R.groupby('punter_player_id').dome.mean()
print(json.dumps(out,indent=1))
M['sensitivity']=out
json.dump(M,open('/home/claude/site/public/data/model.json','w'),indent=1)
