"""Skill vs luck, trade, value, 2026 out-of-sample, great punts, pinning, Stonehouse.
Runs after pipeline.py + explore.py (centered components)."""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
from scipy import stats as st
for d in ['regression', 'model_test', 'bayes']:
    sys.path.insert(0, f'/home/claude/src/{d}/{d}')
import regression as reg, model_test as mt, bayes

OUT = Path('/home/claude/site/public/data')
p = pd.read_pickle('punts_clean.pkl')
names = json.load(open(OUT / 'players.json'))['names']
MIN_FULL, MIN_2026 = 30, 20
R = p[(p.season_type == 'REG')]
M = R[R.in_metric]

def ps_table(df):
    g = df.groupby(['season', 'punter_player_id'])
    t = g.agg(n=('epa', 'size'), mean=('epa', 'mean'), sd=('epa', 'std'), tot=('epa', 'sum')).reset_index()
    return t

# ------------------------------------------------ variance components (2021-2025 full seasons, n>=30)
t = ps_table(M[M.season <= 2025])
q = t[t.n >= MIN_FULL].copy()
sigma_d = float(np.sqrt(((q.n - 1) * q.sd ** 2).sum() / (q.n - 1).sum()))
var_obs = float(q['mean'].var(ddof=1))
noise = float((sigma_d ** 2 / q.n).mean())
sigma0_mom = float(np.sqrt(max(var_obs - noise, 0)))
# cross-check: covariance of the same punter's consecutive seasons estimates persistent skill variance
w = q.pivot(index='punter_player_id', columns='season', values='mean')
pairs = []
for s in range(2021, 2025):
    if s in w and s + 1 in w:
        ok = w[[s, s + 1]].dropna()
        for pid_, r in ok.iterrows():
            pairs.append((pid_, s, r[s], r[s + 1]))
pairs = pd.DataFrame(pairs, columns=['pid', 's', 'x', 'y'])
cov_yty = float(np.cov(pairs.x, pairs.y, ddof=1)[0, 1])
sigma0_cov = float(np.sqrt(max(cov_yty, 0)))
mean_n = float(q.n.mean())
rel = sigma0_mom ** 2 / (sigma0_mom ** 2 + sigma_d ** 2 / mean_n)
print(f'sigma_d={sigma_d:.4f} var_obs={var_obs:.5f} noise={noise:.5f} sigma0_mom={sigma0_mom:.4f} sigma0_cov={sigma0_cov:.4f} rel(65)={rel:.3f} n_seasons={len(q)} pairs={len(pairs)}')
SIGMA0 = sigma0_mom
MU0 = 0.0

# ------------------------------------------------ year-to-year repeatability of each stat
def season_stats(df):
    rows = []
    for (s, pid_), d in df.groupby(['season', 'punter_player_id']):
        blk = d.blk == 1; att = len(d); b = int(blk.sum()); mm = d[d.in_metric]
        yds = d.loc[~blk, 'kick_distance'].sum()
        rows.append(dict(season=s, pid=pid_, punts=att - b, att=att, gross=yds / (att - b) if att > b else np.nan,
                         net=(yds - d.loc[~blk, 'return_yards'].sum() - 20 * d.loc[~blk, 'touchback'].sum()) / att,
                         in20r=d.punt_inside_twenty.sum() / att, tbr=d.touchback.sum() / att, epa=mm.epa.mean(), n_m=len(mm),
                         leg=mm.leg_c.mean(), ret=mm.retc_c.mean()))
    return pd.DataFrame(rows)
S = season_stats(R)
yty = {}
scatter = []
for stat in ['epa', 'gross', 'net', 'in20r', 'tbr', 'leg', 'ret']:
    xs, ys = [], []
    for s in range(2021, 2025):
        a = S[(S.season == s) & (S.punts >= MIN_FULL)].set_index('pid')
        b = S[(S.season == s + 1) & (S.punts >= MIN_FULL)].set_index('pid')
        j = a.join(b, lsuffix='_a', rsuffix='_b', how='inner')
        xs += list(j[stat + '_a']); ys += list(j[stat + '_b'])
        if stat == 'epa':
            for pid_, r in j.iterrows():
                scatter.append(dict(pid=pid_, name=names[pid_], s=int(s), x=round(r.epa_a, 4), y=round(r.epa_b, 4),
                                    gx=round(r.gross_a, 2), gy=round(r.gross_b, 2), nx=round(r.net_a, 2), ny=round(r.net_b, 2)))
    r_, pv = st.pearsonr(xs, ys)
    yty[stat] = dict(r=float(r_), p=float(pv), n=len(xs))
print('year-to-year', {k: round(v['r'], 3) for k, v in yty.items()})

# ------------------------------------------------ shrunk career ratings (bayes skill)
def shrink(df, label):
    g = df.groupby('punter_player_id').agg(n=('epa', 'size'), xbar=('epa', 'mean'), tot=('epa', 'sum'),
                                          seasons=('season', lambda s: sorted(set(int(x) for x in s)))).reset_index()
    mu, sd = bayes.bayes_normal_array(MU0, SIGMA0, g.n.to_numpy(float), g.xbar.to_numpy(float), sigma_d)
    g['post'] = mu; g['post_sd'] = sd
    g['w'] = [bayes.bayes_normal(MU0, SIGMA0, int(n), float(x), sigma_d).weight_data for n, x in zip(g.n, g.xbar)]
    g['p_above'] = st.norm.cdf(g.post / g.post_sd)
    return g
career_all = shrink(M, 'all')                       # 2021-2026 wk12
career_2125 = shrink(M[M.season <= 2025], '21-25')
recent = shrink(M[M.season >= 2024], '24-26')
active = set(M[M.season == 2026].punter_player_id)
team26 = M[M.season == 2026].groupby('punter_player_id').posteam.agg(lambda s: '/'.join(dict.fromkeys(s)))
def pack(g):
    g = g.copy(); g['name'] = g.punter_player_id.map(names); g['active26'] = g.punter_player_id.isin(active)
    g['team26'] = g.punter_player_id.map(team26)
    g = g.sort_values('post', ascending=False)
    g['rank_active'] = np.where(g.active26, g.groupby('active26').post.rank(ascending=False), np.nan)
    return [dict(pid=r.punter_player_id, name=r['name'], n=int(r.n), xbar=round(r.xbar, 4), tot=round(r.tot, 2), post=round(r.post, 4),
                 post_sd=round(r.post_sd, 4), w=round(r.w, 3), p_above=round(r.p_above, 3), seasons=r.seasons,
                 active26=bool(r.active26), team26=(r.team26 if isinstance(r.team26, str) else None)) for _, r in g.iterrows()]
top_all = [x for x in pack(career_all) if x['active26']][:3]
top_recent = [x for x in pack(recent) if x['active26']][:5]
print('TOP3 all', [(x['name'], x['post'], x['n']) for x in top_all])
print('TOP5 recent', [(x['name'], x['post'], x['n']) for x in top_recent])
# Welch tests among the top-3 and vs #4..#6
act = [x for x in pack(career_all) if x['active26']]
def welch(pa, pb, df):
    a = df[df.punter_player_id == pa].epa; b = df[df.punter_player_id == pb].epa
    tt = st.ttest_ind(a, b, equal_var=False)
    return dict(a=names[pa], b=names[pb], diff=float(a.mean() - b.mean()), t=float(tt.statistic), p_two=float(tt.pvalue), p_one=float(tt.pvalue / 2 if tt.statistic > 0 else 1 - tt.pvalue / 2))
tests = [welch(act[i]['pid'], act[j]['pid'], M) for i, j in [(0, 1), (0, 2), (1, 2), (2, 3), (0, 9)]]
for x in tests: print(x)

# ------------------------------------------------ 2026 as out-of-sample test
pre = M[M.season <= 2025]; y26 = t26 = M[M.season == 2026].groupby('punter_player_id').agg(n26=('epa', 'size'), y=('epa', 'mean'))
s25 = M[M.season == 2025].groupby('punter_player_id').agg(n25=('epa', 'size'), x25=('epa', 'mean'))
c2125 = career_2125.set_index('punter_player_id')
oos = y26.join(s25, how='inner').join(c2125[['n', 'xbar', 'post']], how='inner')
oos = oos[(oos.n26 >= MIN_2026) & (oos.n25 >= MIN_FULL)].copy()
preds = np.column_stack([np.zeros(len(oos)), oos.x25, oos.xbar, oos.post])
labels = ['League average (0)', '2025 season alone', 'Career 2021-25, raw', 'Career 2021-25, shrunk']
mres = mt.model_test(predictions=preds, truth=oos.y.to_numpy(), names=labels)
print(mt.format_matrix(mres))
oos['name'] = [names[i] for i in oos.index]
oos_rows = [dict(pid=i, name=r['name'], n26=int(r.n26), y=round(r.y, 4), n25=int(r.n25), x25=round(r.x25, 4), ncar=int(r.n), xbar=round(r.xbar, 4), post=round(r.post, 4)) for i, r in oos.iterrows()]
# did 2021-25 top punters keep it up?
top2125 = [x for x in pack(career_2125) if x['pid'] in y26.index and y26.loc[x['pid'], 'n26'] >= MIN_2026][:8]
for x in top2125:
    x['y26'] = round(float(y26.loc[x['pid'], 'y']), 4); x['n26'] = int(y26.loc[x['pid'], 'n26'])
    r26 = y26[y26.n26 >= MIN_2026].y.rank(ascending=False); x['rank26'] = int(r26.loc[x['pid']]); x['of26'] = int(len(r26))
corr_oos = {k: float(st.pearsonr(oos[c], oos.y)[0]) for k, c in [('2025 season alone', 'x25'), ('Career 2021-25, raw', 'xbar'), ('Career 2021-25, shrunk', 'post')]}
print('oos corr', corr_oos)

# ------------------------------------------------ value question
team_seasons = R[R.season <= 2025].groupby(['season', 'posteam']).size()
punts_per_team = float(team_seasons.mean())
ppt_2125 = punts_per_team
z75, z90, z95 = st.norm.ppf([.75, .90, .95])
best = act[0]
value = dict(punts_per_season=ppt_2125, sigma0=SIGMA0, sigma_d=sigma_d,
             above_avg=dict(z=float(z75), epa=float(z75 * SIGMA0), pts=float(z75 * SIGMA0 * ppt_2125)),
             very_good=dict(z=float(z90), epa=float(z90 * SIGMA0), pts=float(z90 * SIGMA0 * ppt_2125)),
             great=dict(z=float(z95), epa=float(z95 * SIGMA0), pts=float(z95 * SIGMA0 * ppt_2125)),
             best_now=dict(name=best['name'], epa=best['post'], pts=best['post'] * ppt_2125),
             obs_best_season=None)
fs = S[(S.season <= 2025) & (S.punts >= MIN_FULL)].copy()
fs['tot'] = fs.epa * fs.n_m
b = fs.sort_values('tot', ascending=False).iloc[0]; w_ = fs.sort_values('tot').iloc[0]
value['obs_best_season'] = dict(name=names[b.pid], season=int(b.season), epa=float(b.epa), tot=float(b.tot), n=int(b.n_m))
value['obs_worst_season'] = dict(name=names[w_.pid], season=int(w_.season), epa=float(w_.epa), tot=float(w_.tot), n=int(w_.n_m))
value['obs_sd_season_mean'] = float(np.sqrt(var_obs))
print('value', json.dumps(value, indent=1))

# ------------------------------------------------ skill.json
json.dump(dict(min_full=MIN_FULL, min_2026=MIN_2026, sigma_d=sigma_d, var_obs=var_obs, noise=noise, sigma0=SIGMA0, sigma0_cov=sigma0_cov,
               n_punter_seasons=len(q), mean_n=mean_n, reliability_65=float(SIGMA0 ** 2 / (SIGMA0 ** 2 + sigma_d ** 2 / 65)),
               punts_half_signal=float(sigma_d ** 2 / SIGMA0 ** 2), n_pairs=len(pairs),
               yty=yty, scatter=scatter, career_all=pack(career_all), career_2125=pack(career_2125), career_recent=pack(recent),
               top3=top_all, top_recent=top_recent, tests=tests,
               oos=dict(rows=oos_rows, labels=labels, rmse=[float(x) for x in mres.metric],
                        pmatrix=[[None if np.isnan(v) else float(v) for v in r] for r in mres.pmatrix], text=mt.format_matrix(mres, 4),
                        corr=corr_oos, n=len(oos), top2125=top2125),
               value=value), open(OUT / 'skill.json', 'w'), indent=1, default=float)

# ------------------------------------------------ great punts / games (all games, incl. playoffs)
desc = p.desc
mp = p[p.in_metric].copy()
mp['name'] = mp.punter_player_id.map(names)
def punt_row(r):
    return dict(i=int(r.name), season=int(r.season), st=r.season_type, week=int(r.week), gid=r.game_id, date=r.game_date, name=r['name'], pid=r.punter_player_id,
                team=r.posteam, opp=r.defteam, yfog=int(r.yfog), kd=None if pd.isna(r.kick_distance) else int(r.kick_distance),
                opp_own=None if pd.isna(r.opp_own) else int(r.opp_own), epa=round(r.epa, 3), flag=r.end_flag, desc=r.desc)
best_p = [punt_row(r) for _, r in mp.sort_values('epa', ascending=False).head(25).iterrows()]
worst_p = [punt_row(r) for _, r in mp.sort_values('epa').head(25).iterrows()]
gg = mp.groupby(['game_id', 'punter_player_id']).agg(season=('season', 'first'), st=('season_type', 'first'), week=('week', 'first'), date=('game_date', 'first'),
                                                       team=('posteam', 'first'), opp=('defteam', 'first'), n=('epa', 'size'), tot=('epa', 'sum'),
                                                       gross=('kick_distance', 'mean')).reset_index()
gg['name'] = gg.punter_player_id.map(names)
gg = gg.sort_values('tot', ascending=False).reset_index(drop=True); gg['rank'] = np.arange(1, len(gg) + 1)
games = [dict(gid=r.game_id, pid=r.punter_player_id, name=r['name'], season=int(r.season), st=r.st, week=int(r.week), date=r.date, team=r.team, opp=r.opp,
              n=int(r.n), tot=round(r.tot, 3), rank=int(r['rank'])) for _, r in gg.iterrows()]
sb = gg[gg.game_id == '2025_22_SEA_NE']
print(sb)
dick = p[(p.game_id == '2025_22_SEA_NE') & (p.posteam == 'SEA')][['week', 'qtr', 'yfog', 'kick_distance', 'return_yards', 'opp_own', 'epa', 'desc']]
print(dick.to_string())
json.dump(dict(best=best_p, worst=worst_p, games=games, n_games=len(games)), open(OUT / 'great.json', 'w'), indent=None, default=float)

# ------------------------------------------------ pinning deep (regular + playoffs, change_of_poss + ret_td, unblocked)
pin = p[p.in_metric & (p.blk == 0) & (p.season <= 2026)].copy()
bands = [(0, 29, 'Own 1-29'), (30, 39, 'Own 30-39'), (40, 49, 'Own 40-49'), (50, 59, 'Opp 50-41'), (60, 69, 'Opp 40-31'), (70, 100, 'Opp 30 or closer')]
def band(y):
    for lo, hi, lab in bands:
        if lo <= y <= hi: return lab
pin['band'] = pin.yfog.apply(band)
pin['in10'] = (pin.opp_own <= 9).astype(float)
pin['in20'] = (pin.opp_own <= 19).astype(float)
pin_tab = pin.groupby('band').agg(n=('epa', 'size'), tb=('touchback', 'mean'), in10=('in10', 'mean'), in20=('in20', 'mean'), epa=('epa', 'mean'), opp_own=('opp_own', 'mean')).reindex([b[2] for b in bands]).reset_index()
print(pin_tab)
plus = pin[pin.yfog >= 50]
pp = plus.groupby('punter_player_id').agg(n=('epa', 'size'), tb=('touchback', 'mean'), in10=('in10', 'mean'), epa=('epa', 'mean')).reset_index()
pp = pp[pp.n >= 40]; pp['name'] = pp.punter_player_id.map(names)
# league inside-10 and TB by exact yfog (for the line chart)
by_y = pin[pin.yfog.between(45, 75)].groupby('yfog').agg(n=('epa', 'size'), tb=('touchback', 'mean'), in10=('in10', 'mean'), epa=('epa', 'mean')).reset_index()
json.dump(dict(bands=pin_tab.to_dict('records'), plus=pp.round(4).to_dict('records'), by_yfog=by_y.round(4).to_dict('records'),
               corr_tb_in10=float(st.pearsonr(pp.tb, pp.in10)[0]), corr_in10_epa=float(st.pearsonr(pp.in10, pp.epa)[0]), corr_tb_epa=float(st.pearsonr(pp.tb, pp.epa)[0])),
          open(OUT / 'pinning.json', 'w'), default=float)
print('pin corr', st.pearsonr(pp.tb, pp.in10)[0], st.pearsonr(pp.in10, pp.epa)[0], st.pearsonr(pp.tb, pp.epa)[0])
