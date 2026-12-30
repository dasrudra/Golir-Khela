/**
 * The bridge between the game loop and React. The sports call these functions,
 * and the React components read the values with useHud().
 */
import { useSyncExternalStore } from 'react'
import type { TextKey } from './text'

type SideScore = { name: string; score: number; serving?: boolean }
export type Score =
  | { kind: 'versus'; left: SideScore; right: SideScore; middle: string }
  | { kind: 'cricket'; batter: string; runs: string; overs: string; middle: string; balls: (number | string)[] }

export type HudState = {
  score: Score | null
  message: { title: string; note: string; good: boolean } | null
  tip: string
  /** Power or timing bar from 0 to 1, or null when hidden. */
  meter: { value: number; fill: boolean } | null
  /** Football stamina from 0 to 1. */
  stamina: number
  buttons: (TextKey | '')[]
}

const empty: HudState = { score: null, message: null, tip: '', meter: null, stamina: 1, buttons: [] }
let state = empty
const listeners = new Set<() => void>()
const set = (change: Partial<HudState>) => {
  state = { ...state, ...change }
  listeners.forEach((tell) => tell())
}
let messageTimer = 0
let tipTimer = 0

export const hud = {
  score: (score: Score) => set({ score }),
  message(title: string, note = '', good = false) {
    clearTimeout(messageTimer)
    set({ message: { title, note, good } })
    messageTimer = setTimeout(() => set({ message: null }), 1500)
  },
  tip(tip: string, ms = 2600) {
    clearTimeout(tipTimer)
    set({ tip })
    if (tip) tipTimer = setTimeout(() => set({ tip: '' }), ms)
  },
  meter: (value: number, fill = false) => set({ meter: { value, fill } }),
  hideMeter: () => state.meter && set({ meter: null }),
  stamina(value: number) {
    const rounded = Math.round(value * 50) / 50
    if (rounded !== state.stamina) set({ stamina: rounded })
  },
  buttons(list: string[]) {
    if (list.join() !== state.buttons.join()) set({ buttons: list as (TextKey | '')[] })
  },
  reset() {
    clearTimeout(messageTimer)
    clearTimeout(tipTimer)
    set(empty)
  },
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useHud = <K extends keyof HudState>(key: K): HudState[K] =>
  useSyncExternalStore(subscribe, () => state[key])
