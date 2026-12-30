/** The picture, colour and short name of every shot and move. */
import { ACTION_BUTTONS, keyFor } from '../game/controls'
import { save } from '../game/save'
import type { TextKey } from '../game/text'
import type { SportId } from '../game/types'

/** The four main buttons of each sport, in button order. */
export const MAIN_ACTIONS: Record<SportId, TextKey[]> = {
  badminton: ['clear', 'smash', 'drop', 'dive'],
  cricket: ['defend', 'ground', 'loft', 'run'],
  football: ['pass', 'shoot', 'lob', 'sprint'],
}
/** The name of the key for the action button in this place. */
export const actionKey = (i: number) => keyFor(save.keys, ACTION_BUTTONS[i])

const GREEN = '#1f9d63'
const RED = '#e0392f'
const AMBER = '#d98a12'
const BLUE = '#2f6fe0'
const VIOLET = '#7a4be0'

/** Paths are drawn on a 32 by 32 grid. `dots` are filled circles: x, y, radius. */
type Art = { tone: string; path: string; dots?: [x: number, y: number, r: number][] }
const RUNNER = 'M17 11l-5 3-2 4M17 11l3 5 4 1M15.500 15.500l-2 5-5 3M14.500 19l4 3v5'
export const ART: Partial<Record<TextKey, Art>> = {
  clear: {
    tone: GREEN,
    path: 'M16 27V17M12 27h8M5 24C6 7 24 3 27 19M23.500 16.500l3.500 3 2.500-4',
    dots: [[5, 24, 2]],
  },
  smash: {
    tone: RED,
    path: 'M16 27V17M12 27h8M7 6l18 17M18.500 23.500H25.500V16.500M4 11l3 2.500M11 3.500l2 3.500',
    dots: [[7, 6, 2.6]],
  },
  drop: {
    tone: AMBER,
    path: 'M16 27V16M12 27h8M6 14C11 6 19 7 20.500 21M17 18.500l3.500 3 3-3.500',
    dots: [[6, 14, 2]],
  },
  dive: {
    tone: BLUE,
    path: 'M4 26h24M5 17l7 3 8-3M20 17l6-4M12 20l-4 4M9 18.500l-5 1',
    dots: [
      [22.5, 19.5, 2.3],
      [27.5, 11.5, 1.6],
    ],
  },
  defend: { tone: GREEN, path: 'M16 4v7M13 11h6v14h-6zM6 27h20', dots: [[24, 22, 2.2]] },
  ground: {
    tone: RED,
    path: 'M4 27h24M7 6l5 7M10 14.500l4.500-3 6 9-4.500 3zM21 23h7M25.500 20.500l3 2.500-3 2.500',
    dots: [[18, 25, 0.1]],
  },
  loft: { tone: AMBER, path: 'M4 27h24M6 24C8 10 17 5 26 9M22 5.500l4.500 3.500-3.500 4.500', dots: [[6, 23, 2.2]] },
  run: { tone: BLUE, path: RUNNER + 'M3 12h5M3 17h4', dots: [[19, 6.5, 2.6]] },
  turnBack: { tone: VIOLET, path: 'M26 24v-6a6 6 0 0 0-6-6H7M12 6l-6 6 6 6' },
  spin: { tone: VIOLET, path: 'M25 16a9 9 0 1 1-4-7.500M25 5v6h-6', dots: [[16, 16, 3]] },
  medium: { tone: AMBER, path: 'M5 16h13M14 11l5 5-5 5', dots: [[25, 16, 3]] },
  pace: { tone: RED, path: 'M4 11h9M3 16h11M4 21h9', dots: [[22, 16, 5]] },
  release: { tone: GREEN, path: 'M10 27V14l5-8M10 17l-4-3M15 6l3 2', dots: [[23, 7, 3]] },
  thrKeeper: { tone: GREEN, path: 'M20 27V10M24 27V10M28 27V10M19 9h10M4 20C7 12 11 11 15 14', dots: [[4, 21, 2.2]] },
  thrBowler: { tone: RED, path: 'M4 27V10M8 27V10M12 27V10M3 9h10M28 20C25 12 21 11 17 14', dots: [[28, 21, 2.2]] },
  pass: { tone: GREEN, path: 'M10 20h13M18.500 15l5 5-5 5M5 10h8', dots: [[6, 20, 3]] },
  shoot: { tone: RED, path: 'M17 25V8h11v17M17 13h11M22.500 8v17M10 19l5-3', dots: [[7, 21, 3]] },
  lob: { tone: AMBER, path: 'M5 20C8 5 23 5 26 18M22 15.500l4 3.500 3-4.500M4 27h24', dots: [[5, 21, 2.6]] },
  sprint: { tone: BLUE, path: RUNNER + 'M3 12h5M3 17h4', dots: [[19, 6.5, 2.6]] },
  swap: { tone: GREEN, path: 'M6 12h18M19 7l5 5-5 5M26 21H8M13 16l-5 5 5 5' },
  tackle: {
    tone: RED,
    path: 'M4 26h24M7 13l5 6 11 3M12 19l-7 3',
    dots: [
      [7, 8, 2.8],
      [27, 21, 2.6],
    ],
  },
  press: { tone: AMBER, path: 'M4 16h7M8 12l4 4-4 4M28 16h-7M24 12l-4 4 4 4', dots: [[16, 16, 2.6]] },
}

export const toneOf = (action: TextKey) => ART[action]?.tone ?? BLUE
