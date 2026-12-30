/** Which keys and gamepad buttons do what, and how their names are written. */
import type { Button, Move } from './types'

/** Every move has two keys: a main one and a spare. An empty string means no key. */
export type Keys = Record<Move, [main: string, spare: string]>
export type Pad = Record<Button, number>

export const ACTION_BUTTONS: Button[] = ['a', 'b', 'c', 'd']
export const MOVES: Move[] = ['up', 'down', 'left', 'right', ...ACTION_BUTTONS]

export const DEFAULT_KEYS: Keys = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  a: ['KeyJ', 'Digit1'],
  b: ['KeyK', 'Digit2'],
  c: ['KeyL', 'Digit3'],
  d: ['Space', 'ShiftLeft'],
}
/** Button numbers of a standard gamepad. */
export const DEFAULT_PAD: Pad = { a: 0, b: 2, c: 3, d: 1 }

/** Keys that the game or the browser needs for something else. */
export const isFreeKey = (code: string) =>
  code !== '' &&
  !/^(Escape|KeyP|Tab|CapsLock|Backspace|ContextMenu|F\d+|Control.*|Alt.*|Meta.*|OS.*|Audio.*|Browser.*)$/.test(code)

/** Puts a key in one box. If another box already uses it, the two boxes swap. */
export const setKey = (keys: Keys, move: Move, slot: 0 | 1, code: string): Keys => {
  const next = structuredClone(keys)
  if (code)
    for (const other of MOVES)
      for (const i of [0, 1] as const) if (next[other][i] === code) next[other][i] = keys[move][slot]
  next[move][slot] = code
  return next
}
export const setPad = (pad: Pad, button: Button, index: number): Pad => {
  const next = { ...pad }
  for (const other of ACTION_BUTTONS) if (next[other] === index) next[other] = pad[button]
  next[button] = index
  return next
}

const KEY_NAMES: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ShiftLeft: 'L Shift',
  ShiftRight: 'R Shift',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
}
export const NO_KEY = '—'
export const keyName = (code: string) =>
  code ? (KEY_NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ')) : NO_KEY
/** The name to show on screen: the main key, or the spare one if the main box is empty. */
export const keyFor = (keys: Keys, move: Move) => keyName(keys[move][0] || keys[move][1])

/** The stick, the D-pad and Start keep their own jobs, so these are the buttons you can choose. */
const PAD_NAMES: Record<number, string> = {
  0: 'A',
  1: 'B',
  2: 'X',
  3: 'Y',
  4: 'LB',
  5: 'RB',
  6: 'LT',
  7: 'RT',
  10: 'L3',
  11: 'R3',
}
export const PAD_START = 9
export const isPadButton = (index: number) => index in PAD_NAMES
export const padName = (index: number) => PAD_NAMES[index] ?? NO_KEY
