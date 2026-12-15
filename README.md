# Punt Value: NFL punters measured in points

B8131 Sports Analytics final. A Vite + React + TypeScript + Tailwind site (the same stack Lovable generates), built to be dropped into a Lovable project and published at `punt-nfl-sa-2026-xxxxx.lovable.app`.

## Getting it into Lovable

Lovable can't import a repo directly, so use one of these:

**A. GitHub sync (works on every account)**
1. In Lovable, create a new blank project (any one-line prompt).
2. Project settings → Git → connect GitHub. Lovable creates a new repo.
3. Clone that repo, delete everything in it except `.git`, copy this folder's contents in (no `node_modules`, no `dist`), commit and push to `main`.
4. Lovable pulls the commit in automatically. Open the preview and click through.

**B. ZIP import (if your dashboard's + menu shows "Import project to Lovable")**
Upload the ZIP of this folder and tell Lovable not to change the code.

Then **Publish**, set the subdomain to your personal code from the course portal (`punt-nfl-sa-2026-xxxxx`), and make it public.

## Using Lovable credits well

All numbers are already computed. Lovable only needs to host the site. If you ask Lovable for changes, keep them to layout and wording and say: *"Do not change src/lib/aggregate.ts, src/lib/course-skills/, or anything in public/data/."*

## Structure

```
public/data/          finished numbers (built by analysis/, never edited by hand)
  punts.json          every punt, cleaned, with punt EPA and its four parts
  espn.json           ESPN reference file, loaded as constants
  model.json          model test, 1,000 repeated splits, final fit, calibration, fixes
  skill.json          variance components, shrunk ratings, 2026 test, value
  great.json  pinning.json  kickers.json  demo.json  players.json  desc.json
  calibration_skill.png   the calibration skill's own plot
src/lib/aggregate.ts  THE punter-season function: leaderboard, profiles and ESPN check all use it
src/lib/course-skills/ the course bayes and regression (t-distribution) TypeScript ports, unchanged
src/pages/            Home, Leaderboard, Punters, Stories, Skill, Value, Metric, Validation, About
analysis/             Python that produced public/data, using the four course skills
```

## Rebuilding the numbers

`analysis/run_all.sh` reruns everything (about 30 seconds). The scripts expect the two course data files next to them and the course skills in `../src/<skill>/<skill>/`; adjust the paths at the top of each script. `kickers.py` also needs the nflverse play-by-play parquet files for 2021–25 and `games.csv` from nflverse/nfldata.

## Key choices (defended on the site's About and Validation pages)

- Baseline: quadratic in yfog, chosen by the out-of-sample model test (seed 8131) and confirmed over 1,000 splits; refit on 10,852 punts from 2021–25.
- Punt EPA leaves out muffs recovered by the kicking team and punts that ended a half; it keeps blocks and return touchdowns.
- 10 rows of the punt file corrected (3 overturned touchbacks, 1 sign-flipped ep_end, 5 mislabeled "retained" punts, 1 return-yard error).
- ESPN's 2026 return yards stop at week 10; 27 net-average differences in 2026 come from that and are left alone.
- Ranking minimum: 30 punts in full seasons, 20 in partial 2026.
