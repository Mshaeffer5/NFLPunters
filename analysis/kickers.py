import sys, json
import numpy as np, pandas as pd
from scipy import stats as st
for d in ['regression','bayes']: sys.path.insert(0,f'/home/claude/src/{d}/{d}')
import regression as reg, bayes
cols=['season','season_type','game_id','play_type','field_goal_attempt','field_goal_result','kick_distance','kicker_player_id','kicker_player_name','posteam','epa','ep','yardline_100']
fg=pd.concat([pd.read_parquet(f'pbp_{y}.parquet',columns=cols) for y in range(2021,2026)])
fg=fg[(fg.field_goal_attempt==1)&(fg.season_type=='REG')&fg.epa.notna()&fg.kick_distance.notna()].copy()
fg['made']=(fg.field_goal_result=='made').astype(float)
d=fg.kick_distance.astype(float)
X=pd.DataFrame({'dist':d,'dist2':d**2})
lin=reg.LinearRegTrain(fg.epa.to_numpy(float),X)
fg['xepa']=lin.predict(X); fg['fgoe']=fg.epa-fg.xepa
logit=reg.LogisticRegTrain(fg.made.to_numpy(float),pd.DataFrame({'dist':d}))
print(reg.format_block(lin,6)); print(reg.format_block(logit,4))
g=fg.groupby(['season','kicker_player_id']).agg(n=('fgoe','size'),mean=('fgoe','mean'),sd=('fgoe','std'),name=('kicker_player_name','first')).reset_index()
q=g[g.n>=15]
sd_k=float(np.sqrt(((q.n-1)*q.sd**2).sum()/(q.n-1).sum()))
var_obs=float(q['mean'].var(ddof=1)); noise=float((sd_k**2/q.n).mean()); s0=float(np.sqrt(max(var_obs-noise,0)))
att=float(fg.groupby(['season','posteam']).size().mean())
z=st.norm.ppf([.75,.90,.95])
# year to year
w=q.pivot(index='kicker_player_id',columns='season',values='mean'); xs=[];ys=[]
for s in range(2021,2025):
    if s in w and s+1 in w:
        ok=w[[s,s+1]].dropna(); xs+=list(ok[s]); ys+=list(ok[s+1])
r=st.pearsonr(xs,ys)
print(f'kickers: sigma_d={sd_k:.3f} var_obs={var_obs:.4f} noise={noise:.4f} sigma0={s0:.4f} att/team={att:.1f} yty r={r[0]:.3f} n={len(xs)} seasons={len(q)} miss_cost')
print('make rate',fg.made.mean(), 'mean epa made', fg[fg.made==1].epa.mean(), 'missed', fg[fg.made==0].epa.mean())
# points per win
gm=pd.read_csv('games.csv'); gm=gm[(gm.season.between(2021,2025))&(gm.game_type=='REG')&gm.home_score.notna()]
rows=[]
for _,x in gm.iterrows():
    rows.append((x.season,x.home_team,x.home_score-x.away_score)); rows.append((x.season,x.away_team,x.away_score-x.home_score))
t=pd.DataFrame(rows,columns=['season','team','pd']); t['w']=(t.pd>0)+0.5*(t.pd==0)
ts=t.groupby(['season','team']).agg(pd=('pd','sum'),w=('w','sum'),g=('w','size')).reset_index()
wr=reg.LinearRegTrain(ts.w.to_numpy(float),pd.DataFrame({'point_diff':ts.pd.astype(float)}))
print(reg.format_block(wr,5)); ppw=1/wr.coef[1]; print('points per win',ppw, 'n team-seasons',len(ts))
json.dump(dict(n_fg=len(fg),make_rate=float(fg.made.mean()),epa_made=float(fg[fg.made==1].epa.mean()),epa_miss=float(fg[fg.made==0].epa.mean()),
  sigma_d=sd_k,var_obs=var_obs,noise=noise,sigma0=s0,att_per_team=att,yty_r=float(r[0]),yty_n=len(xs),n_seasons=len(q),
  above_avg=float(z[0]*s0*att),very_good=float(z[1]*s0*att),great=float(z[2]*s0*att),
  model_text=reg.format_block(lin,6),logit_text=reg.format_block(logit,4),
  wins=dict(points_per_win=float(ppw),coef=[float(c) for c in wr.coef],se=[float(c) for c in wr.se],r2=float(wr.r2),n=len(ts),text=reg.format_block(wr,5))),
  open('/home/claude/site/public/data/kickers.json','w'),indent=1)
