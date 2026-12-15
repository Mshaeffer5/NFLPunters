import json, numpy as np, pandas as pd
from scipy import stats as st
p=pd.read_pickle('punts_clean.pkl')
OUT='/home/claude/site/public/data/'
m=p[p.in_metric & (p.season<=2025)]
# hero: by yfog benchmark + typical opponent start
by=m[m.blk==0].groupby('yfog').agg(n=('epa','size'),opp=('opp_own','median'),opp_mean=('opp_own','mean'),b=('b','first'),gross=('kick_distance','mean')).reset_index()
hero=[dict(yfog=int(r.yfog),n=int(r.n),opp_med=None if np.isnan(r.opp) else float(r.opp),opp_mean=None if np.isnan(r.opp_mean) else round(float(r.opp_mean),1),b=round(float(r.b),4),gross=round(float(r.gross),1)) for _,r in by.iterrows() if 5<=r.yfog<=65]
# raw EPA vs punt EPA by yards-to-go, own 25-35
z=m[m.yfog.between(25,35)].copy()
z['togo']=pd.cut(z.ydstogo,[0,2,5,9,14,99],labels=['1-2','3-5','6-9','10-14','15+'])
t=z.groupby('togo',observed=True).agg(n=('epa','size'),raw=('raw_epa','mean'),punt=('epa','mean'),ep=('ep','mean'),ep_end=('ep_end','mean')).reset_index()
print(t)
r1=st.ttest_ind(z[z.ydstogo<=2].raw_epa, z[z.ydstogo>=10].raw_epa, equal_var=False)
r2=st.ttest_ind(z[z.ydstogo<=2].epa, z[z.ydstogo>=10].epa, equal_var=False)
print(r1, r2)
# net vs EPA disagreement across punter-seasons
R=p[(p.season_type=='REG')]
rows=[]
for (s,pid),d in R.groupby(['season','punter_player_id']):
    blk=d.blk==1; att=len(d); b=blk.sum(); mm=d[d.in_metric]
    if att-b<30: continue
    yds=d.loc[~blk,'kick_distance'].sum()
    rows.append(dict(s=s,pid=pid,gross=yds/(att-b),net=(yds-d.loc[~blk,'return_yards'].sum()-20*d.loc[~blk,'touchback'].sum())/att,epa=mm.epa.mean(),yfog=d.yfog.mean()))
S=pd.DataFrame(rows)
cg=st.pearsonr(S.gross,S.epa); cn=st.pearsonr(S.net,S.epa)
# how much of EPA's variance does net explain; residual from field position
print('corr gross-epa',cg, 'net-epa',cn, len(S))
json.dump(dict(hero=hero, togo=dict(rows=[dict(togo=str(r.togo),n=int(r.n),raw=round(float(r.raw),3),punt=round(float(r.punt),3),ep=round(float(r.ep),3)) for _,r in t.iterrows()],
     p_raw=float(r1.pvalue), p_punt=float(r2.pvalue), diff_raw=float(z[z.ydstogo<=2].raw_epa.mean()-z[z.ydstogo>=10].raw_epa.mean()), diff_punt=float(z[z.ydstogo<=2].epa.mean()-z[z.ydstogo>=10].epa.mean()), n=len(z)),
     corr=dict(gross=float(cg[0]),net=float(cn[0]),n=len(S))), open(OUT+'demo.json','w'))
