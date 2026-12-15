/** One-line definitions used as header tooltips and in the glossary. */
export const TERMS = {
  punts: "Punt attempts minus blocked punts (the NFL and ESPN convention).",
  gross: "Gross average: kick yards ÷ punts, blocked punts excluded. Measures the leg, not the result.",
  net: "Net average: (kick yards − return yards − 20 × touchbacks) ÷ all attempts, blocked punts included.",
  in20: "Punts that left the opponent inside its own 20-yard line (official count).",
  tb: "Touchbacks: the ball went into the end zone and the opponent starts at its own 20.",
  blk: "Blocked punts.",
  epa: "Punt EPA per punt: expected points the punt added compared with the average NFL punt from the same spot. Positive = better than average.",
  epaTot: "Season total of punt EPA: points this punter's punts gained (or cost) compared with an average punter kicking from the same spots.",
  leg: "Distance & placement: value of where the ball was fielded, landed or died, before any return. Measured against the average punt from the same spot.",
  ret: "Returns & coverage: points gained or lost after the catch (return yards, return touchdowns, penalties on the return), against the average from the same spot.",
  blkc: "Blocks & failed punts: points lost on blocked punts, against the average from the same spot.",
  ctx: "Other: clock and score adjustments inside the expected-points model that field position alone doesn't capture. Small for almost everyone.",
  kept: "Muffs recovered by the kicking team. These count in the traditional stats but not in punt EPA, because they are the returner's mistake.",
  retTD: "Punt return touchdowns allowed. Blocked punts returned for a score count with blocks, not here.",
  in10: "Punts after which the opponent's first snap was inside its own 10-yard line.",
  range:
    "The ± is a 95% range for luck alone: how far this punter's average could drift from his true level over this many punts, even if nothing about his punting changed. Two punters whose ranges overlap heavily are hard to tell apart.",
  skill:
    "Skill estimate: punt EPA per punt pulled toward the league average in proportion to how much of it is likely luck (the course's Bayes normal update). Small samples are pulled in hardest. This is the best guess of what he would do next.",
  dome:
    "Roof-adjusted punt EPA: punt EPA scored against a baseline that also knows whether the game was indoors. The expected-points model rates every indoor field position a little lower, which costs indoor punters about 0.05 points a punt through no fault of their own.",
  indoor: "Share of his punts kicked under a dome or closed roof.",
} as const;
