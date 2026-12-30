/** Points, unlocked rivals and ranks. */
import { openCount, RANKS, rivalsFor } from './roster'
import { save, store } from './save'
import type { MatchResult, Rival, SportId } from './types'

/** Saves a finished match. `level` is the difficulty played, from 0 to 1. Returns the points earned and the rival it unlocked, if any. */
export const recordResult = (sport: SportId, rivalNo: number, level: number, result: MatchResult) => {
  const rivals = rivalsFor(sport)
  let earned = result.bonus
  let unlocked: Rival | null = null
  const open = openCount(sport)
  save.stats[sport].played++
  if (result.win) {
    // A harder match is worth more.
    earned += 20 + Math.round(level * 22) * 10
    save.stats[sport].won++
    save.beat[sport] = Math.max(save.beat[sport], rivalNo + 1)
    if (open === rivalNo + 1 && rivalNo < rivals.length - 1) {
      save.open[sport] = open + 1
      unlocked = rivals[rivalNo + 1]
    }
  } else if (result.draw) earned += 15
  save.points += earned
  store()
  return { earned, unlocked }
}

/** Current rank, the next one, and how far along the way (0 to 100). */
export const rankProgress = () => {
  const place = RANKS.findLastIndex((rank) => save.points >= rank.from)
  const rank = RANKS[place]
  const next = RANKS.at(place + 1)
  const percent = next ? ((save.points - rank.from) / (next.from - rank.from)) * 100 : 100
  return { rank, next, percent }
}
export const totals = () => {
  const all = Object.values(save.stats)
  return { played: all.reduce((sum, s) => sum + s.played, 0), won: all.reduce((sum, s) => sum + s.won, 0) }
}
