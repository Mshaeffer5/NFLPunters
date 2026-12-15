"""NFL punter analytics pipeline (B8131 final).

Cleans the punt file, fits/chooses b(yfog) with the course regression + model_test
skills, checks calibration with the calibration skill, scores every punt, and
builds the skill-vs-luck numbers with the bayes skill. Writes JSON for the site.
"""
import json, math, re, sys
from pathlib import Path
import numpy as np
import pandas as pd

SK = Path('/home/claude/src')
for d in ['regression', 'model_test', 'calibration', 'bayes']:
    sys.path.insert(0, str(SK / d / d))
import regression as reg      # noqa: E402
import model_test as mt       # noqa: E402
import calibration as cal     # noqa: E402
import bayes                  # noqa: E402

HERE = Path(__file__).parent
OUT = Path('/home/claude/site/public/data'); OUT.mkdir(parents=True, exist_ok=True)
SEED = 8131
N_SPLITS = 1000
MIN_FULL, MIN_2026 = 30, 20

p = pd.read_csv(HERE / 'nfl_punt_2021_2026.txt', sep=';')
e = pd.read_csv(HERE / 'espn_punting_2021_2026.txt', sep=';')
p['row'] = np.arange(len(p))
p['fix'] = ''
fixes = []

def clock(s):
    if not isinstance(s, str):
        return np.nan
    m = re.match(r'\((\d*):(\d\d)\)', s)
    return int(m.group(1) or 0) * 60 + int(m.group(2)) if m else np.nan

# ---------------------------------------------------------------- data fixes
# 1. touchbacks overturned on replay still carry touchback = 1
m = p.desc.str.contains('touchback ruling, and the play was REVERSED', case=False) & (p.touchback == 1)
for i in p.index[m]:
    fixes.append(dict(row=int(i), game=p.at[i, 'game_id'], punter=p.at[i, 'punter_player_name'], field='touchback',
                      old=1, new=0, why='Touchback ruling was challenged and REVERSED (see play text); flag was never cleared.'))
p.loc[m, 'touchback'] = 0; p.loc[m, 'fix'] += 'tb;'

# 2. return yards on a nullified return (penalty enforced at the end of the kick)
m = (p.game_id == '2022_11_LA_NO') & p.desc.str.contains('19-B.Powell to LA 27 for -5 yards. Lateral')
assert m.sum() == 1
i = p.index[m][0]
fixes.append(dict(row=int(i), game=p.at[i, 'game_id'], punter=p.at[i, 'punter_player_name'], field='return_yards',
                  old=float(p.at[i, 'return_yards']), new=0.0,
                  why='Return was -5 yards and the holding penalty was enforced at the spot where the kick ended (LA 32), so the official return is 0; file had +5.'))
p.loc[m, 'return_yards'] = 0.0; p.loc[m, 'fix'] += 'rety;'

# 3. ep_end with flipped sign
m = (p.game_id == '2023_12_PIT_CIN') & p.desc.str.startswith('(6:30) 10-B.Robbins punts 44 yards to PIT 40')
assert m.sum() == 1
i = p.index[m][0]
fixes.append(dict(row=int(i), game=p.at[i, 'game_id'], punter=p.at[i, 'punter_player_name'], field='ep_end',
                  old=float(p.at[i, 'ep_end']), new=-float(p.at[i, 'ep_end']),
                  why='Ordinary punt, PIT 1st-and-10 at its own 45: every comparable punt has ep_end near -1.86. The file has +1.84, the same size with the wrong sign.'))
p.loc[m, 'ep_end'] = -p.loc[m, 'ep_end']; p.loc[m, 'fix'] += 'ep_end;'

# 4. 'retained' punts whose next-play link points backward in time
p['c0'] = p.desc.apply(clock); p['c1'] = p.np_desc.apply(clock)
m = (p.end_flag == 'retained') & (p.c1 > p.c0) & (p.c1 < 900)
for i in p.index[m]:
    fixes.append(dict(row=int(i), game=p.at[i, 'game_id'], punter=p.at[i, 'punter_player_name'], field='end_flag',
                      old='retained', new='change_of_poss',
                      why=f"np_ columns describe a play at {p.at[i,'np_desc'][:7]}, earlier than the punt at {p.at[i,'desc'][:7]}. The punt itself was an ordinary change of possession and ep_end already reflects that."))
p.loc[m, 'end_flag'] = 'change_of_poss'; p.loc[m, 'fix'] += 'flag;'
assert len(fixes) == 3 + 1 + 1 + 5, len(fixes)

# ---------------------------------------------------------------- features & rules
p['yfog'] = 100 - p.yardline_100
p['dome'] = p.roof.isin(['dome', 'closed']).astype(int)
p['blk'] = (p.punt_blocked == 1).astype(int)
METRIC_FLAGS = ['change_of_poss', 'ret_td', 'safety_against', 'replay_flag']
p['in_metric'] = p.end_flag.isin(METRIC_FLAGS)
fit_pool = p[p.in_metric & (p.season <= 2025)].copy()

def design(df, model):
    X = pd.DataFrame({'yfog': df.yfog.astype(float)})
    X['yfog^2'] = X.yfog ** 2
    if model == 'cubic':
        X['yfog^3'] = X.yfog ** 3
    if model == 'quad_dome':
        X['dome'] = df.dome.astype(float)
    return X

MODELS = ['quadratic', 'cubic', 'quad_dome']
LABEL = {'quadratic': 'Quadratic', 'cubic': 'Cubic', 'quad_dome': 'Quadratic + dome'}

def fit(df, model):
    return reg.LinearRegTrain(df.ep_end.to_numpy(float), design(df, model))

def run_split(df, seed):
    rng = np.random.default_rng(seed)
    idx = rng.permutation(len(df))
    half = len(df) // 2
    tr, te = df.iloc[idx[:half]], df.iloc[idx[half:]]
    fits = {m: fit(tr, m) for m in MODELS}
    preds = np.column_stack([fits[m].predict(design(te, m)) for m in MODELS])
    res = mt.model_test(predictions=preds, truth=te.ep_end.to_numpy(float), names=[LABEL[m] for m in MODELS])
    return tr, te, fits, res

def block_json(r):
    rows = [{'label': lab, 'value': float(v)} for lab, v in r.scalar_rows()]
    return {'names': list(r.names), 'coef': [float(x) for x in r.coef], 'se': [float(x) for x in r.se],
            'p': [float(x) for x in r.pvalue], 'scalars': rows, 'text': reg.format_block(r, decimals=6)}

def choose(res):
    """Simplest model unless a more complex one beats it at 5% (ties -> simpler)."""
    q = 0  # quadratic index
    best = q
    for j in (1, 2):
        if res.pmatrix[q, j] < 0.05 and res.metric[j] < res.metric[best]:
            best = j
    return best

# ---------------------------------------------------------------- step 2: model test
mt_pool = fit_pool[fit_pool.season.isin([2021, 2022])].reset_index(drop=True)
tr, te, fits, res = run_split(mt_pool, SEED)
single = {
    'seed': SEED, 'n_pool': len(mt_pool), 'n_train': len(tr), 'n_test': len(te),
    'names': res.names, 'rmse': [float(x) for x in res.metric],
    'pmatrix': [[None if np.isnan(v) else float(v) for v in row] for row in res.pmatrix],
    'matrix_text': mt.format_matrix(res, decimals=4), 'chosen': res.names[choose(res)],
    'lowest_rmse': res.names[res.best()],
    'train_blocks': {LABEL[m]: block_json(fits[m]) for m in MODELS},
    'mse_diff': {LABEL[m]: float(np.mean((fits[m].predict(design(te, m)) - te.ep_end) ** 2)) for m in MODELS},
}
print('single split', single['rmse'], single['chosen']); print(single['matrix_text'])

rep = []
for s in range(1, N_SPLITS + 1):
    _, _, _, r = run_split(mt_pool, s)
    rep.append({'seed': s, 'rmse': [float(x) for x in r.metric], 'low': int(r.best()), 'chosen': int(choose(r)),
                'p_cubic_beats_quad': float(r.pmatrix[0, 1]), 'p_dome_beats_quad': float(r.pmatrix[0, 2]),
                'p_quad_beats_cubic': float(r.pmatrix[1, 0]), 'p_quad_beats_dome': float(r.pmatrix[2, 0])})
R = pd.DataFrame(rep)
rm = np.array(R.rmse.tolist())
def qs(a):
    return {k: float(np.quantile(a, q)) for k, q in [('min', 0), ('p05', .05), ('p25', .25), ('median', .5), ('p75', .75), ('p95', .95), ('max', 1)]}
repeated = {
    'n_splits': N_SPLITS, 'seeds': '1..%d' % N_SPLITS,
    'rmse': {LABEL[m]: qs(rm[:, k]) for k, m in enumerate(MODELS)},
    'rmse_diff_vs_quad': {LABEL[m]: qs(rm[:, k] - rm[:, 0]) for k, m in enumerate(MODELS) if k > 0},
    'lowest_rmse_share': {LABEL[m]: float((R.low == k).mean()) for k, m in enumerate(MODELS)},
    'chosen_share': {LABEL[m]: float((R.chosen == k).mean()) for k, m in enumerate(MODELS)},
    'sig_share': {'Cubic beats Quadratic (p<5%)': float((R.p_cubic_beats_quad < .05).mean()),
                  'Quadratic + dome beats Quadratic (p<5%)': float((R.p_dome_beats_quad < .05).mean()),
                  'Quadratic beats Cubic (p<5%)': float((R.p_quad_beats_cubic < .05).mean()),
                  'Quadratic beats Quadratic + dome (p<5%)': float((R.p_quad_beats_dome < .05).mean())},
    'p_quantiles': {'Cubic beats Quadratic': qs(R.p_cubic_beats_quad), 'Quadratic + dome beats Quadratic': qs(R.p_dome_beats_quad)},
    'hist_p_cubic': np.histogram(R.p_cubic_beats_quad, bins=20, range=(0, 1))[0].tolist(),
    'hist_p_dome': np.histogram(R.p_dome_beats_quad, bins=20, range=(0, 1))[0].tolist(),
}
print(json.dumps(repeated, indent=1)[:2500])
CHOSEN = MODELS[choose(res)]

# ---------------------------------------------------------------- step 3: refit on 2021-2025
final = fit(fit_pool, CHOSEN)
all_full = {LABEL[m]: block_json(fit(fit_pool, m)) for m in MODELS}
print(reg.format_block(final, decimals=6))
coef = [float(x) for x in final.coef]

def b_of(df):
    return final.predict(design(df, CHOSEN))

# ---------------------------------------------------------------- step 4: calibration (in-sample)
pred_in = b_of(fit_pool)
calib = cal.binned_stats(pred_in, fit_pool.ep_end.to_numpy(float), bins=10, method='equal_count')
print(calib)
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
ax, _ = cal.calibration_plot(pred_in, fit_pool.ep_end.to_numpy(float), bins=10, method='equal_count', kind='margin',
                             label=f'{LABEL[CHOSEN]} b(yfog), 2021-25', xlabel='Mean predicted ep_end in bin',
                             ylabel='Mean actual ep_end in bin')
ax.set_xlim(-2.25, 0); ax.set_ylim(-2.25, 0); ax.set_xticks(np.arange(-2, 0.01, 0.5)); ax.set_yticks(np.arange(-2, 0.01, 0.5))
ax.legend(loc='upper left', fontsize=8)
cal.save(ax.figure, str(OUT / 'calibration_skill.png')); plt.close('all')

# b(yfog) curve + empirical means by yfog for the chart
curve = []
for y in range(int(fit_pool.yfog.min()), int(fit_pool.yfog.max()) + 1):
    row = {'yfog': y}
    d = pd.DataFrame({'yfog': [y], 'dome': [0]})
    row['b'] = float(final.predict(design(d, CHOSEN))[0])
    for m in MODELS:
        r_ = fit(fit_pool, m) if False else None
    sub = fit_pool[fit_pool.yfog == y]
    row['n'] = int(len(sub)); row['mean'] = float(sub.ep_end.mean()) if len(sub) else None
    curve.append(row)
full_fits = {m: fit(fit_pool, m) for m in MODELS}
for row in curve:
    for m in MODELS:
        d = pd.DataFrame({'yfog': [row['yfog']], 'dome': [0]})
        row[m] = float(full_fits[m].predict(design(d, m))[0])

# ---------------------------------------------------------------- step 5: punt EPA for every punt
p['b'] = b_of(p)
p['epa'] = np.where(p.in_metric, p.ep_end - p.b, np.nan)
p['epa_all'] = p.ep_end - p.b            # sensitivity: includes muffs recovered by kicking team
p['raw_epa'] = p.ep_end - p.ep           # standard play EPA, for the comparison only

# decomposition: leg (where the ball was fielded / landed) vs return vs game-state context
c = p[(p.end_flag == 'change_of_poss') & (p.np_posteam == p.defteam) & (p.np_down == 1) & (p.np_ydstogo == 10)
      & (p.half_seconds_remaining > 120) & (p.season <= 2025)]
V = reg.LinearRegTrain(c.ep_end.to_numpy(float), pd.DataFrame({'y': c.np_yardline_100, 'y2': c.np_yardline_100 ** 2, 'y3': c.np_yardline_100 ** 3}))
def Vf(y):
    y = np.clip(np.asarray(y, float), 1, 99)
    return V.predict(pd.DataFrame({'y': y, 'y2': y ** 2, 'y3': y ** 3}))
block_like = (p.blk == 1) | (p.end_flag == 'safety_against')
pre = np.where(p.touchback == 1, 80.0, 100.0 - (p.yardline_100 - p.kick_distance.fillna(0)))
post = np.where((p.np_posteam == p.defteam) & p.np_yardline_100.notna(), p.np_yardline_100, np.nan)
p['opp_start_pre'] = pre
p['leg'] = np.where(p.in_metric & ~block_like, Vf(pre) - p.b, 0.0)
ret_part = np.where(p.end_flag == 'ret_td', p.ep_end - Vf(pre), np.where(np.isnan(post), 0.0, Vf(np.nan_to_num(post, nan=50)) - Vf(pre)))
p['retc'] = np.where(p.in_metric & ~block_like, ret_part, 0.0)
p['blkc'] = np.where(p.in_metric & block_like, p.epa, 0.0)
p['ctx'] = np.where(p.in_metric, p.epa - p.leg - p.retc - p.blkc, 0.0)
p.loc[~p.in_metric, ['leg', 'retc', 'blkc', 'ctx']] = np.nan
# center each component on its own league expectation at the same field position (quadratic in yfog,
# 2021-25), so the four parts add up exactly to punt EPA and each reads "vs. an average punt from there"
_m = p.in_metric & (p.season <= 2025)
_Xc = lambda d: pd.DataFrame({'yfog': d.yfog.astype(float), 'yfog^2': d.yfog.astype(float) ** 2})
comp_fit = {}
for _c in ['leg', 'retc', 'blkc', 'ctx']:
    _r = reg.LinearRegTrain(p.loc[_m, _c].to_numpy(float), _Xc(p[_m]))
    comp_fit[_c] = [float(x) for x in _r.coef]
    p[_c + '_raw'] = p[_c]
    p[_c] = np.where(p.in_metric, p[_c] - _r.predict(_Xc(p)), np.nan)
    p[_c + '_c'] = p[_c]
assert np.nanmax(np.abs(p.epa - (p.leg + p.retc + p.blkc + p.ctx))) < 1e-9
print('decomp check', p[p.in_metric][['epa', 'leg', 'retc', 'blkc', 'ctx']].mean().round(4).to_dict())
opp_start = np.where((p.np_posteam == p.defteam) & (p.end_flag == 'change_of_poss'), 100 - p.np_yardline_100, np.nan)
p['opp_own'] = opp_start   # opponent's next snap: yards from its own goal line (e.g. 8 = own 8)

# ---------------------------------------------------------------- names (ESPN full names via id map)
TEAM = {'LAR': 'LA', 'WSH': 'WAS'}
e['team_pf'] = e.team.replace(TEAM)
ros = p[p.season_type == 'REG'].groupby(['season', 'punter_player_id', 'punter_player_name']).posteam.agg(lambda s: sorted(set(s))).reset_index()
ros['last'] = ros.punter_player_name.str.split('.').str[-1].str.lower(); ros['fi'] = ros.punter_player_name.str[0].str.lower()
def norm_last(name):
    toks = [t for t in name.split() if t.lower().rstrip('.') not in ('jr', 'sr', 'ii', 'iii', 'iv')]
    return toks[-1].lower()
e['last'] = e.name.apply(norm_last); e['fi'] = e.name.str[0].str.lower()
pid = []
for _, r in e.iterrows():
    cnd = ros[(ros.season == r.season) & (ros['last'] == r['last'])]
    if len(cnd) > 1: cnd = cnd[cnd.fi == r.fi]
    if len(cnd) > 1: cnd = cnd[cnd.posteam.apply(lambda t: r.team_pf in t)]
    assert len(cnd) == 1, (r.season, r['name'])
    pid.append(cnd.punter_player_id.iloc[0])
e['pid'] = pid
full_name = e.sort_values('season').groupby('pid').name.last().to_dict()
names = {}
for i, g in p.groupby('punter_player_id'):
    names[i] = full_name.get(i, g.punter_player_name.iloc[0])

# team order of appearance per punter-season
p = p.sort_values(['season', 'game_date', 'play_id']).reset_index(drop=True)

# ---------------------------------------------------------------- per-punt export (compact)
cols = ['season', 'st', 'week', 'gid', 'date', 'pid', 'team', 'opp', 'yfog', 'kd', 'blk', 'tb', 'in20', 'rety', 'fc',
        'flag', 'm', 'epa', 'leg', 'retc', 'blkc', 'ctx', 'ep_end', 'raw', 'opp_own', 'epa_all', 'fix', 'qtr', 'dome', 'retd']
def r3(x):
    return None if (x is None or (isinstance(x, float) and np.isnan(x))) else round(float(x), 4)
rows = []
for _, r in p.iterrows():
    rows.append([int(r.season), 'R' if r.season_type == 'REG' else 'P', int(r.week), r.game_id, r.game_date, r.punter_player_id,
                 r.posteam, r.defteam, int(r.yfog), (None if pd.isna(r.kick_distance) else int(r.kick_distance)), int(r.blk),
                 int(r.touchback), int(r.punt_inside_twenty or 0), (0 if pd.isna(r.return_yards) else int(r.return_yards)),
                 int(r.punt_fair_catch or 0), r.end_flag, int(bool(r.in_metric)), r3(r.epa), r3(r.leg), r3(r.retc), r3(r.blkc),
                 r3(r.ctx), r3(r.ep_end), r3(r.raw_epa), (None if pd.isna(r.opp_own) else int(r.opp_own)), r3(r.epa_all),
                 r.fix.strip(';'), int(r.qtr), int(r.dome), int((r.end_flag == 'ret_td'))])
json.dump({'cols': cols, 'rows': rows}, open(OUT / 'punts.json', 'w'), separators=(',', ':'))

# play text for every punt (loaded lazily by the site's punt finder)
json.dump({'desc': p.desc.tolist(), 'np': [None if pd.isna(x) else x for x in p.np_desc]}, open(OUT / 'desc.json', 'w'), separators=(',', ':'))

json.dump({'names': names, 'short': p.groupby('punter_player_id').punter_player_name.first().to_dict()}, open(OUT / 'players.json', 'w'))

espn_cols = ['season', 'name', 'team', 'espn_id', 'pid', 'gp', 'punts', 'yds', 'avg', 'net_avg', 'lng', 'in20', 'in10', 'tb', 'blk', 'ret', 'rety', 'fc']
json.dump({'cols': espn_cols, 'rows': e[espn_cols].values.tolist()}, open(OUT / 'espn.json', 'w'), default=lambda o: o.item() if hasattr(o, 'item') else str(o))

# ---------------------------------------------------------------- model export
calib_rows = [{'bin': r['Bin'], 'n': int(r['Count']), 'pred': float(r['Avg Predicted']), 'actual': float(r['Avg Actual']),
               'err2se': float(r['Stderr Actual'])} for _, r in calib.iterrows()]
metric_counts = p.groupby(['end_flag']).size().to_dict()
model_json = {
    'seed': SEED, 'single': single, 'repeated': repeated, 'chosen': LABEL[CHOSEN], 'chosen_key': CHOSEN,
    'final': block_json(final), 'final_all_models': all_full, 'final_n': len(fit_pool),
    'calibration': calib_rows, 'curve': curve, 'coef': coef,
    'exclusions': {k: int(v) for k, v in metric_counts.items()}, 'metric_flags': METRIC_FLAGS,
    'mean_epa_check': float(p.loc[p.in_metric & (p.season <= 2025), 'epa'].mean()),
    'V_coef': [float(x) for x in V.coef], 'comp_fit': comp_fit, 'fixes': fixes,
}
json.dump(model_json, open(OUT / 'model.json', 'w'), indent=1)
p.to_pickle(HERE / 'punts_clean.pkl')
e.to_pickle(HERE / 'espn_ids.pkl')
print('chosen', CHOSEN, 'coef', coef)
