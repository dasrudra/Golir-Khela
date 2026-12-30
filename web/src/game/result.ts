/** Lets a sport report the end of a match without knowing about menus. */
import type { MatchResult } from './types'

let listener: (result: MatchResult) => void = () => {}
export const onMatchEnd = (fn: (result: MatchResult) => void) => {
  listener = fn
}
export const finishMatch = (result: MatchResult) => listener(result)
