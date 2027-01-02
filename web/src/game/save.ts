/** Progress and settings, kept in this browser only. */
import { DEFAULT_KEYS, DEFAULT_PAD } from './controls'
import type { Lang, MatchOptions, SportId } from './types'

export type Graphics = 'auto' | 'fast' | 'pretty'
type PerSport<T> = Record<SportId, T>

const KEY = 'golirkhela.v1'

export const save = {
  lang: 'bn' as Lang,
  sound: true,
  gfx: 'auto' as Graphics,
  hero: 'shuvo',
  /** Your own keys and gamepad buttons. */
  keys: structuredClone(DEFAULT_KEYS),
  pad: { ...DEFAULT_PAD },
  /** Difficulty you set, by opponent number. */
  level: { badminton: {}, cricket: {}, football: {} } as PerSport<Record<number, number>>,
  /** Sports whose "how to play" box was already shown. */
  seen: {} as Partial<PerSport<boolean>>,
  /** How many rivals are unlocked, and how many are beaten. */
  open: { badminton: 1, cricket: 1, football: 1 } as PerSport<number>,
  beat: { badminton: 0, cricket: 0, football: 0 } as PerSport<number>,
  stats: {
    badminton: { played: 0, won: 0 },
    cricket: { played: 0, won: 0 },
    football: { played: 0, won: 0 },
  } as PerSport<{ played: number; won: number }>,
  points: 0,
  cfg: { points: 11, overs: 2, squad: 11, minutes: 5, side: 5 } as MatchOptions,
}

try {
  const old = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>
  const target = save as Record<string, unknown>
  for (const key of Object.keys(save)) {
    if (!(key in old)) continue
    const now = target[key]
    target[key] = now && typeof now === 'object' ? Object.assign(now, old[key]) : old[key]
  }
} catch {
  // Storage may be blocked or damaged: play on with the defaults.
}

// Matches to 7 points are gone, so move an old choice to 11.
if (save.cfg.points < 11) save.cfg.points = 11

export const store = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(save))
  } catch {
    // Storage may be blocked: the match still works.
  }
}
