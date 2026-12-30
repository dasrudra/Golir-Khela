/** Points, unlocked rivals and ranks. */
import { RANKS, rivalsFor } from './roster'
import { save, store } from './save'
import type { MatchResult, Rival, SportId } from './types'

/** Saves a finished match. Returns the points earned and the rival it unlocked, if any. */
export const recordResult = (sport: SportId, rivalNo: number, result: MatchResult) => {
  const rivals = rivalsFor(sport)
  let earned = result.bonus
  let unlocked: Rival | null = null
  save.stats[sport].played++
  if (result.win) {
    earned += 40 + rivalNo * 25
    save.stats[sport].won++
    save.beat[sport] = Math.max(save.beat[sport], rivalNo + 1)
    if (save.open[sport] === rivalNo + 1 && rivalNo < rivals.length - 1) {
      save.open[sport]++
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
