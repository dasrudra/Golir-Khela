/** Keyboard, touch and gamepad all end up in this one object. */
import { live } from './live'
import type { Button } from './types'

type Flags = Partial<Record<Button, boolean>>

export const input = {
  /** Direction from -1 to 1. Up is positive y. */
  x: 0,
  y: 0,
  held: {} as Flags,
  /** True for one game step only. */
  pressed: {} as Flags,
  released: {} as Flags,
  /** The on-screen stick. */
  stick: { x: 0, y: 0 },
}
const keys: Record<string, boolean> = {}
const pad: Flags = {}

const KEYS: Record<string, Button> = {
  KeyJ: 'a',
  KeyK: 'b',
  KeyL: 'c',
  Space: 'd',
  ShiftLeft: 'd',
  KeyH: 'a',
  Digit1: 'a',
  Digit2: 'b',
  Digit3: 'c',
}
const PAD: [index: number, button: Button][] = [
  [0, 'a'],
  [2, 'b'],
  [3, 'c'],
  [1, 'd'],
]

export const press = (b: Button) => {
  if (input.held[b]) return
  input.held[b] = true
  input.pressed[b] = true
}
export const release = (b: Button) => {
  if (!input.held[b]) return
  input.held[b] = false
  input.released[b] = true
}
/** Called after every game step. */
export const clearPresses = () => {
  input.pressed = {}
  input.released = {}
}
export const resetInput = () => {
  clearPresses()
  input.held = {}
  for (const key of Object.keys(keys)) delete keys[key]
  input.stick.x = input.stick.y = 0
}

/** Reads the direction from every device. Called before every game step. */
export const pollInput = () => {
  const on = (...codes: string[]) => (codes.some((code) => keys[code]) ? 1 : 0)
  let x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + input.stick.x
  let y = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') + input.stick.y
  try {
    const gamepad = navigator.getGamepads?.().find((p) => p?.connected)
    if (gamepad) {
      const [gx, gy] = gamepad.axes
      if (Math.hypot(gx, gy) > 0.25) {
        x += gx
        y -= gy
      }
      for (const [index, button] of PAD) {
        const down = gamepad.buttons[index]?.pressed ?? false
        if (down && !pad[button]) press(button)
        if (!down && pad[button]) release(button)
        pad[button] = down
      }
    }
  } catch {
    // Gamepads can be blocked by the browser.
  }
  const length = Math.max(1, Math.hypot(x, y))
  input.x = x / length
  input.y = y / length
}

/** Starts listening. Returns a function that stops again. */
export const listenToKeys = () => {
  const down = (e: KeyboardEvent) => {
    if (!live.playing || e.ctrlKey || e.metaKey) return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      live.pause()
      return
    }
    // A focused button (in the pause box, say) must still work with Space.
    const onButton = e.target instanceof HTMLButtonElement
    if (/^Arrow|Space/.test(e.code) && !onButton) e.preventDefault()
    if (e.repeat) return
    keys[e.code] = true
    if (KEYS[e.code]) press(KEYS[e.code])
  }
  const up = (e: KeyboardEvent) => {
    keys[e.code] = false
    if (KEYS[e.code]) release(KEYS[e.code])
  }
  const leave = () => {
    resetInput()
    live.pause()
  }
  const hidden = () => document.hidden && live.pause()
  addEventListener('keydown', down)
  addEventListener('keyup', up)
  addEventListener('blur', leave)
  document.addEventListener('visibilitychange', hidden)
  return () => {
    removeEventListener('keydown', down)
    removeEventListener('keyup', up)
    removeEventListener('blur', leave)
    document.removeEventListener('visibilitychange', hidden)
  }
}
