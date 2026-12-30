/** The game loop: runs the chosen sport 60 times a second and draws it once a frame. */
import { drawBetween, rememberPlaces } from '../engine/smooth'
import { cutCamera, drawFrame, initStage, look, lowerQuality, setZoom, stage } from '../engine/stage'
import { badminton } from '../sports/badminton'
import { cricket } from '../sports/cricket'
import { football } from '../sports/football'
import { hud } from './hud'
import { clearPresses, pollInput, resetInput } from './input'
import { live } from './live'
import { clamp } from './maths'
import { rivalsFor } from './roster'
import { save } from './save'
import { sound } from './sound'
import type { MatchConfig, Sport, SportId } from './types'

export const SPORTS: Record<SportId, Sport> = { badminton, cricket, football }

/** Every game step is exactly this long, so the physics is the same on fast and slow screens. */
const STEP = 1 / 60
/** Menu camera distance for each sport. */
const ORBIT: Record<SportId, number> = { badminton: 10.5, cricket: 21, football: 19 }

let current: SportId | null = null
let paused = false
let request = 0
let last = 0
let owed = 0
let slowFor = 0

const begin = (sport: SportId, config: MatchConfig) => {
  if (current) SPORTS[current].stop()
  current = sport
  cutCamera()
  SPORTS[sport].start(config)
}
/** Two bots play behind the menus. */
export const showDemo = (sport: SportId) => {
  live.playing = false
  paused = false
  begin(sport, { demo: true, rival: rivalsFor(sport)[2], points: 11, overs: 2, squad: 9, minutes: 5, side: 5 })
}
export const startMatch = (sport: SportId, config: MatchConfig) => {
  paused = false
  live.playing = true
  resetInput()
  hud.reset()
  begin(sport, config)
  hud.buttons(SPORTS[sport].buttons())
  if (sport === 'football') sound.whistle()
}
export const setPaused = (value: boolean) => {
  paused = value
  resetInput()
}

export const step = () => {
  if (!current) return
  rememberPlaces()
  pollInput()
  SPORTS[current].update(STEP)
  clearPresses()
}
/** `part` says how far the clock is between two steps, from 0 to 1. */
export const draw = (dt: number, part = 1) => {
  if (!current) return
  if (live.playing) SPORTS[current].camera(paused ? 0 : dt)
  else {
    const far = ORBIT[current]
    setZoom(46, 40)
    look(
      [Math.sin(stage.time * 0.05) * far * 0.22, far * 0.4, far * 1.02],
      [0, current === 'badminton' ? 1.9 : 2.5, -2],
      dt,
      3,
    )
  }
  drawBetween(part, () => drawFrame(paused ? 0 : dt))
}
/** On the Auto setting: below about 48 pictures a second for two seconds, go one quality level down. */
const watchSpeed = (dt: number) => {
  if (save.gfx !== 'auto' || !live.playing || paused || dt >= 0.1) return
  slowFor = clamp(slowFor + (dt > 1 / 48 ? dt : -dt), 0, 2)
  if (slowFor < 2) return
  slowFor = 0
  lowerQuality()
}
const frame = (now: number) => {
  request = requestAnimationFrame(frame)
  // The first picture can carry a time from before the loop began, so never let time run backwards.
  const dt = clamp((now - last) / 1000, 0, 0.1)
  last = now
  if (!paused) {
    owed += dt
    for (let i = 0; owed >= STEP && i < 6; i++) {
      owed -= STEP
      step()
    }
    // Too far behind to catch up: drop the lost time instead of freezing.
    if (owed >= STEP) owed = 0
  }
  draw(dt, owed / STEP)
  watchSpeed(dt)
}
export const startLoop = () => {
  cancelAnimationFrame(request)
  last = performance.now()
  request = requestAnimationFrame(frame)
}
export const stopLoop = () => cancelAnimationFrame(request)

let ready = false
/** Safe to call twice: React does that in development. Throws when the browser has no WebGL. */
export const boot = (canvas: HTMLCanvasElement) => {
  if (ready) return
  initStage(canvas)
  ready = true
  showDemo('badminton')
  startLoop()
}

// While developing, a change to any game file reloads the page, so two loops never run at once.
import.meta.hot?.accept(() => location.reload())
