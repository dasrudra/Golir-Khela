/**
 * Short pitch cricket on a round ground. The striker bats at +z and the ball comes from -z.
 * House rules: run your 1s, 2s and 3s, byes count, there is no LBW, and a six is out.
 */
import * as THREE from 'three'
import { hud } from '../game/hud'
import { input } from '../game/input'
import { clamp, ease, gauss, lerp, pick, rnd, TAU } from '../game/maths'
import type { Point, Vec3 } from '../game/maths'
import { currentHero, nameOf, squadName } from '../game/roster'
import { save } from '../game/save'
import { finishMatch } from '../game/result'
import { buzz, sound } from '../game/sound'
import { num, t } from '../game/text'
import type { Look, MatchConfig, Sport } from '../game/types'
import { Batch, paintLines } from '../engine/batch'
import { ring, trail } from '../engine/markers'
import { Person } from '../engine/person'
import { smooth } from '../engine/smooth'
import { cheer, look, raw, setZoom, shake, showStreet, stage, watch } from '../engine/stage'
import { buildStreet, teaPeople, walkers } from '../engine/street'
import type { StreetOptions } from '../engine/street'
import { soil } from '../engine/textures'

import type { Spectator } from '../engine/crowd'
const R = 27,
  END = 6.5,
  CR = 5.55,
  HITZ = 5.35,
  G = 9.81,
  RUN = 1.5
/** The bat is this far from the middle of the batter's body. */
const BAT = 0.58
type Shot = 'defend' | 'ground' | 'loft'
type Delivery = 'spin' | 'medium' | 'pace'

class Batter extends Person {
  /** Place in the batting order: 0 opens. */
  order: number
  constructor(look: Look, order: number, colour: number) {
    super(spot.street.scene, look)
    this.order = order
    this.hold('bat', colour)
  }
}
class Fielder extends Person {
  role: 'bowl' | 'keep' | 'field'
  /** Where they stand before each ball. */
  homeX: number
  homeZ: number
  job: 'chase' | 'back' | 'keepEnd' | 'bowlEnd' | null = null
  /** Where and when they can meet the ball, and their running speed. */
  toX = 0
  toZ = 0
  eta = 99
  speed = 0
  constructor(look: Look, role: Fielder['role'], x: number, z: number) {
    super(spot.street.scene, look)
    this.role = role
    this.x = this.homeX = x
    this.z = this.homeZ = z
  }
}
type Innings = { runs: number; wickets: number; balls: number; extras: number }

type State = {
  cfg: MatchConfig
  size: number
  maxBalls: number
  innings: [Innings, Innings]
  /** Batting side (0 is the human), next batter for each side, and innings number. */
  bat: 0 | 1
  order: [number, number]
  no: 1 | 2
  /** ready: before the run-up. flight: bowled. live: hit or past the bat. dead: scored. */
  phase: 'ready' | 'runup' | 'flight' | 'live' | 'dead' | 'over'
  t: number
  /** Seconds since release, and since the ball went live. */
  ft: number
  lt: number
  striker: Batter
  partner: Batter
  fielders: Fielder[]
  umpire: Person
  /** The ball. `inPlay` is false until it leaves the bowler's hand. */
  p: Vec3
  v: Vec3
  inPlay: boolean
  /** Bowling: aim, chosen ball, accuracy, sideways turn and timing meter. */
  aim: Point
  delivery: Delivery
  error: number
  turn: number
  meter: number
  pitch: Point
  bounced: boolean
  /** When and where the ball reaches the bat. */
  arrive: { t: number; x: number; y: number }
  /** What a bot batter has decided. */
  bot: { at: number; shot: Shot | 'none'; dir: number }
  swung: boolean
  /** The hit that happens when bat meets ball. */
  pending: (() => void) | null
  contact: number
  hit: boolean
  wide: boolean
  noBall: boolean
  bye: boolean
  /** Running: finished runs, progress of this one (0 to 1), direction, and whether to go again. */
  runs: number
  progress: number
  dir: number
  again: boolean
  /** Fielding. */
  landed: boolean
  fallAt: Point | null
  eta: number
  meet: Point
  holder: Fielder | null
  holdTime: number
  triedCatch: Fielder | null
  throwTo: number
  thrown: { end: number; left: number; total: number; from: Point } | null
  /** The end the ball has come back to, or 0. */
  back: number
  ended: boolean
  partnerOut: boolean
  newBatter: boolean
  /** This over, for the scoreboard. */
  over: (number | string)[]
  fours: number
  wicketsTaken: number
}
let g!: State
let running = false
let spot!: ReturnType<typeof build>
let built = false

const toRad = (o: number) => (o * Math.PI) / 180
/** A para field: mown stripes, worn patches and more dust near the pitch. */
const field = () => {
  const size = 1536
  const map = soil('#4f6a38', size, size, 0.75)
  const g = (map.image as HTMLCanvasElement).getContext('2d')
  if (!g) return map
  for (let i = 0; i < 14; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,200,.035)' : 'rgba(0,20,0,.07)'
    g.fillRect((i * size) / 14, 0, size / 14, size)
  }
  const dust = (x: number, y: number, r: number, strength: number) => {
    const soft = g.createRadialGradient(x, y, 0, x, y, r)
    soft.addColorStop(0, `rgba(158,128,88,${strength})`)
    soft.addColorStop(1, 'rgba(158,128,88,0)')
    g.fillStyle = soft
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const mid = size / 2
  for (const k of [-1, 0, 1]) dust(mid, mid + k * 170, 210, 0.5)
  for (let i = 0; i < 26; i++) dust(rnd(size), rnd(size), rnd(40, 130), rnd(0.1, 0.35))
  map.needsUpdate = true
  return map
}
/** Where the tea stalls stand around the ground. */
const TEA_ANGLES = [2.76, -2.02]

const build = () => {
  const n = stage.low ? 0.5 : 0.8,
    pl: [number, number][] = []
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU
    pl.push([Math.sin(a) * (R + 1.4), Math.cos(a) * (R + 1.4)])
  }
  const ppl: Spectator[] = []
  const count = Math.round(125 * n)
  /** Angles that the tea stalls and rickshaws need for themselves. */
  const taken = [...TEA_ANGLES, -2.36, 2.24]
  for (let i = 0; i < count; i++) {
    const a = ((i + rnd(0.8)) / count) * TAU,
      sit = i % 5 < 2,
      r = R + (sit ? 1.75 : rnd(2.5, 3.6))
    // Nobody stands right behind the camera or in front of a stall.
    const near = (b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
    if (near(0) < 0.16 || taken.some((b) => near(b) < 0.11)) continue
    ppl.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, facing: a + Math.PI, height: sit ? 0.42 : 0, sit })
  }
  /* brick walls to sit on, in short pieces that follow the circle */
  const walls: StreetOptions['props'] = []
  for (let i = 0; i < 40; i++) {
    const a = ((i + 0.1) / 40) * TAU,
      c = ((i + 0.9) / 40) * TAU,
      r = R + 1.85
    if ([a, c].some((u) => taken.some((b) => Math.abs(Math.atan2(Math.sin(u - b), Math.cos(u - b))) < 0.13))) continue
    walls.push(['wall', Math.sin(a) * r, Math.cos(a) * r, Math.sin(c) * r, Math.cos(c) * r])
  }
  const stalls = TEA_ANGLES.map((a) => [Math.sin(a) * (R + 3), Math.cos(a) * (R + 3), a + Math.PI] as const)
  const street = buildStreet({
    shape: { kind: 'round', radius: R },
    gap: 5,
    fog: 0.0085,
    poleH: 8,
    glow: 6.5,
    reach: 66,
    lamps: pl.map(([x, z]) => ({ x, z, tx: x * 0.12, tz: z * 0.12 })),
    lamp: 13,
    fill: 1.15,
    dirt: '#4a4436',
    poles: pl,
    people: [
      ...ppl,
      ...stalls.flatMap((stall) => teaPeople(...stall)),
      ...walkers([
        [-20, -24.5, 0, -31.6],
        [28, -15, 31, 6],
        [-31.5, 2, -27, 17],
      ]),
    ],
    traffic: [{ from: [-31.4, -4], to: [-25, -19.5] }],
    props: [
      ...stalls.map((stall): StreetOptions['props'][number] => ['tea', ...stall]),
      ...walls,
      ['pitha', -13, -27.6, 0.4],
      ['rickshaw', 23, -18.5, 2],
      ['tree', -31, -9],
      ['tree', 30.5, 6],
      ['tree', 7, -32],
      ['dog', 9, 24, 1],
    ],
    sign: { text: 'খেলে দেখো! শর্ট পিচ ক্রিকেট', back: '#0c4f4c', front: '#ffe9c0', width: 11, x: 0, y: 4.6, z: -30.6 },
  })
  const s = street.scene,
    b = new Batch()
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, END * 2 + 2.6),
    new THREE.MeshLambertMaterial({ map: soil('#b08f66', 256, 1536, 0.8) }),
  )
  strip.rotation.x = -Math.PI / 2
  strip.position.y = 0.01
  strip.receiveShadow = true
  s.add(strip)
  paintLines(
    b,
    [
      [-1.3, CR, 1.3, CR],
      [-1.3, -CR, 1.3, -CR],
      [-1.3, END, 1.3, END],
      [-1.3, -END, 1.3, -END],
    ],
    0.06,
  )
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU
    b.box(
      i % 2 ? 0xf3ead6 : 0xe8304f,
      0.13,
      0.13,
      (TAU * R) / 96,
      Math.sin(a) * R,
      0.07,
      Math.cos(a) * R,
      a + Math.PI / 2,
    )
  }
  const m = b.mesh()
  m.receiveShadow = true
  s.add(m)
  const grass = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshLambertMaterial({ map: field() }))
  grass.rotation.x = -Math.PI / 2
  grass.position.y = 0
  grass.receiveShadow = true
  s.add(grass)
  m.position.y = 0.012
  const stumps = [END, -END].map((z) => {
    const q = new THREE.Group()
    q.position.z = z
    ;[-0.12, 0, 0.12].forEach((x) => {
      const k = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.74, 7),
        new THREE.MeshLambertMaterial({ color: 0xf0d9a8 }),
      )
      k.position.set(x, 0.37, 0)
      k.castShadow = true
      q.add(k)
    })
    s.add(q)
    return q
  })
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 14, 10),
    new THREE.MeshLambertMaterial({ color: 0xf5f0dc, emissive: raw(0x77725c) }),
  )
  ball.castShadow = true
  s.add(smooth(ball))
  return {
    street,
    stumps,
    ball,
    timing: ring(s, 0xf7c948, 0.5, 0.05),
    core: ring(s, 0xffffff, 0.5, 0.05),
    /** Under the fielder you control. */
    runner: ring(s, 0xf7c948, 0.55, 0.1),
    mark: ring(s, 0xe8304f, 0.28, 0.1),
    fall: ring(s, 0x58c8ff, 0.6, 0.1),
    trail: trail(s, 0xfff2cf, 16),
  }
}
/** Fielding places as [angle, distance]; 0 degrees is straight down the ground. */
const FIELD = [
  [58, 15],
  [-56, 16],
  [24, 22],
  [-34, 21],
  [98, 19],
  [-96, 20],
  [146, 19],
  [-138, 19],
  [12, 22],
]
const kit = (c: number, i: number, cap: number): Look => ({
  shirt: c,
  pants: 0xe5dcc6,
  skin: [0x9a6240, 0x7f4d30, 0xb07a52, 0x8a5636][i % 4],
  hair: 1,
  cap: i % 3 === 0 ? cap : 0,
  stripe: 0x1d2a33,
  num: i + 2,
})
const freshBall = () => ({
  phase: 'ready' as const,
  t: 0,
  ft: 0,
  lt: 0,
  inPlay: false,
  hit: false,
  runs: 0,
  progress: 0,
  dir: 0,
  again: false,
  thrown: null,
  holder: null,
  holdTime: 0,
  noBall: false,
  wide: false,
  bye: false,
  swung: false,
  pending: null,
  ended: false,
  throwTo: 0,
  triedCatch: null,
  landed: false,
  bounced: false,
  meter: 0,
  back: 0,
  fallAt: null,
  partnerOut: false,
})
const start = (cfg: MatchConfig) => {
  if (!built) {
    spot = build()
    built = true
  }
  stop()
  showStreet(spot.street)
  const zero = () => ({ x: 0, y: 0, z: 0 }),
    innings = (): Innings => ({ runs: 0, wickets: 0, balls: 0, extras: 0 })
  // side() fills in the people straight away.
  g = {
    ...freshBall(),
    cfg,
    size: cfg.squad,
    maxBalls: cfg.overs * 6,
    innings: [innings(), innings()],
    bat: cfg.demo || cfg.batFirst ? 0 : 1,
    order: [0, 0],
    no: 1,
    fours: 0,
    wicketsTaken: 0,
    fielders: [],
    over: [],
    newBatter: false,
    p: zero(),
    v: zero(),
    aim: { x: 0, z: 2.6 },
    delivery: 'medium',
    error: 0,
    turn: 0,
    pitch: { x: 0, z: 0 },
    arrive: { t: 0, x: 0, y: 0 },
    bot: { at: 0, shot: 'none', dir: 0 },
    contact: 0,
    eta: 0,
    meet: { x: 0, z: 0 },
  } as unknown as State
  side()
  running = true
  next()
}
const everyone = () => [g.striker, g.partner, ...g.fielders, g.umpire]
const stop = () => {
  if (!running) return
  everyone().forEach((p) => p.remove())
  ;[spot.timing, spot.core, spot.mark, spot.fall, spot.runner].forEach((r) => {
    r.visible = false
  })
  running = false
}
const mine = () => g.bat === 0 && !g.cfg.demo,
  bowlMine = () => g.bat === 1 && !g.cfg.demo,
  now = () => g.innings[g.bat]
/** Runs needed to win, or 0 in the first innings. */
const target = () => (g.no === 2 ? g.innings[1 - g.bat].runs + 1 : 0)
const kitOf = (team: number) => (team === 0 ? currentHero('cricket').look.shirt : (g.cfg.rival.kit ?? 0x4d88c4))
/** Brings on the batting pair, the fielders and the umpire. */
const side = () => {
  if (running) everyone().forEach((p) => p.remove())
  const colour = kitOf(1 - g.bat),
    scene = spot.street.scene
  g.over = []
  g.striker = newBat()
  g.partner = newBat()
  g.fielders = []
  for (let i = 0; i < g.size; i++) {
    const look = i === 0 && g.bat === 1 ? currentHero('cricket').look : kit(colour, i, colour)
    if (i === 0) g.fielders.push(new Fielder(look, 'bowl', 0.5, -11.5))
    else if (i === 1) g.fielders.push(new Fielder(look, 'keep', 1.7, 9.5))
    else {
      const [angle, far] = FIELD[i - 2],
        x = Math.sin(toRad(angle)) * far,
        z = 5 - Math.cos(toRad(angle)) * far,
        k = Math.min(1, (R - 2) / Math.hypot(x, z))
      g.fielders.push(new Fielder(look, 'field', x * k, z * k))
    }
  }
  g.umpire = new Person(scene, { shirt: 0xf2ead6, pants: 0x1c1c22, skin: 0x8a5636, cap: 0xf2ead6, sleeve: 1 })
  g.umpire.x = -1.5
  g.umpire.z = -8.7
}
const newBat = () => {
  const colour = kitOf(g.bat),
    no = g.order[g.bat]++,
    hero = currentHero('cricket').look
  return new Batter({ ...(g.bat === 0 && no === 0 ? hero : kit(colour, no, 0)), cap: colour }, no, colour)
}
const batterName = (p: Batter) =>
  g.bat === 0
    ? p.order === 0
      ? nameOf(currentHero('cricket'))
      : squadName(0, p.order - 1)
    : squadName(1, p.order, g.cfg.rival.no)
const showScore = () => {
  if (g.cfg.demo) return
  const i = now(),
    o = (n: number) => `${num(Math.floor(n / 6))}.${num(n % 6)}`,
    T = target()
  hud.score({
    kind: 'cricket',
    runs: `${num(i.runs)}/${num(i.wickets)}`,
    overs: `${o(i.balls)} / ${num(g.cfg.overs)} ${t('overL')}`,
    batter: batterName(g.striker),
    middle: T
      ? save.lang === 'bn'
        ? `${num(Math.max(0, T - i.runs))} রান দরকার, ${num(g.maxBalls - i.balls)} বলে`
        : `Need ${Math.max(0, T - i.runs)} from ${g.maxBalls - i.balls}`
      : `${save.lang === 'bn' ? 'বনাম' : 'vs'} ${nameOf(g.cfg.rival)}`,
    balls: [...g.over],
  })
}
/** Resets everything for the next ball. */
const next = () => {
  Object.assign(g, freshBall())
  if (g.newBatter) {
    g.striker.remove()
    g.striker = newBat()
    g.newBatter = false
  }
  const p = g.striker,
    q = g.partner
  Object.assign(p, {
    x: -0.55,
    z: CR + 0.12,
    vx: 0,
    vz: 0,
    stance: 'bat',
    act: null,
    want: Math.PI / 2,
    yaw: Math.PI / 2,
  })
  Object.assign(q, { x: 1.35, z: -CR - 0.1, vx: 0, vz: 0, stance: 'idle', act: null, want: 0 })
  g.fielders.forEach((f) => {
    f.job = null
    f.act = null
    f.stance = f.role === 'keep' ? 'crouch' : f.role === 'field' ? 'field' : 'idle'
  })
  spot.stumps.forEach((s) =>
    s.children.forEach((c, i) => {
      c.rotation.set(0, 0, 0)
      c.position.set((i - 1) * 0.12, 0.37, 0)
    }),
  )
  spot.mark.visible = bowlMine()
  spot.fall.visible = false
  showScore()
  if (!g.cfg.demo) {
    hud.buttons(cricket.buttons())
    if (bowlMine()) hud.tip(t('chooseBall'))
  }
}
/** Speed of each ball, and how much it can turn when it bounces. */
const TYPES = { spin: { v: 9.2, turn: 1 }, medium: { v: 12, turn: 0.35 }, pace: { v: 14.6, turn: 0 } }
/** The ball leaves the hand, aimed at bx, bz with some error. */
const release = (type: Delivery, bx: number, bz: number, acc: number) => {
  const T = TYPES[type],
    lv = level()
  g.delivery = type
  bx += gauss() * acc * 0.85
  bz = clamp(bz + gauss() * acc * 2.2, -1.5, 4.7)
  const p = { x: 0.3, y: 2.05, z: -5.9 },
    v = { x: 0, y: 0, z: T.v }
  const t1 = (bz - p.z) / T.v
  v.x = (bx - p.x) / t1
  v.y = (0.06 - p.y + (G / 2) * t1 * t1) / t1
  g.p = p
  g.v = v
  g.inPlay = true
  g.turn = T.turn * rnd(-1.5, 1.5)
  g.phase = 'flight'
  g.ft = 0
  g.pitch = { x: bx, z: bz }
  /* look ahead: when and where does it reach the bat? */
  const a = { ...p },
    w = { ...v }
  let t = 0,
    b = false
  while (a.z < HITZ && t < 4) {
    if (fly(a, w, 1 / 240) && !b) {
      b = true
      w.x += g.turn
      w.z *= 0.88
      w.y *= 0.74
    }
    t += 1 / 240
  }
  g.arrive = { t, x: a.x, y: a.y }
  g.wide = Math.abs(a.x) > 1.02
  g.bounced = false
  if (!mine()) {
    const sk = g.cfg.demo ? 0.6 : lv,
      i = now(),
      rr = target() ? (target() - i.runs) / Math.max(1, g.maxBalls - i.balls) : 1.1,
      u = Math.random()
    g.bot = {
      at:
        g.arrive.t -
        0.1 +
        gauss() *
          lerp(0.42, 0.24, sk) *
          (1 + (type === 'pace' ? 0.15 : 0) + (type === 'spin' ? Math.abs(g.turn) * 0.12 : 0)),
      shot: g.wide
        ? 'none'
        : u < 0.16 - rr * 0.05
          ? 'defend'
          : u > 0.9 - clamp(rr - 1, 0, 1.5) * 0.16
            ? 'loft'
            : 'ground',
      dir: pick([-75, -42, -10, 12, 46, 80, 120, -115]) + rnd(-12, 12),
    }
  }
  sound.bowl()
}
/** One step in the air. Returns true when the ball bounces. */
const fly = (p: Vec3, v: Vec3, dt: number) => {
  v.y -= G * dt
  p.x += v.x * dt
  p.y += v.y * dt
  p.z += v.z * dt
  if (p.y < 0.055) {
    p.y = 0.055
    if (v.y < 0) {
      const s = Math.abs(v.y)
      v.y = s > 0.7 ? s * 0.6 : 0
      return s > 0.7
    }
  }
  return false
}
/** How good the other team is, from 0.1 to 1. The first teams are gentle, because cricket has the most to learn. */
const level = () => (g.cfg.demo ? 0.6 : clamp(g.cfg.rival.lvl * 1.15 - 0.2, 0.1, 1))
/** Like fly, but grass slows the ball down. */
const roll = (p: Vec3, v: Vec3, dt: number) => {
  const b = fly(p, v, dt)
  if (b) {
    v.x *= 0.82
    v.z *= 0.82
    v.y *= 0.85
  }
  if (p.y < 0.06 && v.y === 0) {
    const s = Math.hypot(v.x, v.z),
      k = Math.max(0, s - 3.4 * dt) / (s || 1)
    v.x *= k
    v.z *= k
  }
  return b
}
/* bat meets ball */
const strike = (k: Shot, err: number, dirDeg: number | null, pow: number) => {
  const c = mine() ? currentHero('cricket').control : 3,
    wdw = 1 + (c - 3) * 0.09,
    // How far the ball is from the middle of the bat. Bots always get in line.
    wideOf = mine() ? Math.abs(g.arrive.x - (g.striker.x + BAT)) : 0,
    e = Math.abs(err) / wdw + Math.max(0, wideOf - 0.22) * 0.22
  g.swung = true
  g.striker.do(k === 'defend' ? 'block' : 'swing', 0.5)
  g.striker.vx = 0
  if ((g.wide && Math.abs(g.arrive.x) > 1.35) || e > 0.2 || wideOf > 0.85) {
    if (mine()) hud.tip(t(wideOf > 0.6 ? 'moveOver' : err < 0 ? 'tooEarly' : 'tooLate'), 900)
    return
  }
  const q = e < 0.06 ? 2 : e < 0.14 ? 1 : 0
  const th = (dirDeg === null ? g.arrive.x * 22 : dirDeg) + err * 190
  if (q === 0 && k !== 'defend') {
    g.pending = () => {
      if (!g.cfg.demo) hud.tip(t('edge'), 900)
      if (Math.random() < 0.5) {
        go(rnd(150, 178) * (Math.random() < 0.8 ? 1 : -1), rnd(9, 12), rnd(-9, 6))
      } else go(th + rnd(-50, 50), rnd(5, 9), Math.random() < 0.35 ? rnd(25, 50) : -2)
    }
  } else if (k === 'defend') g.pending = () => go(th * 0.6 + rnd(-20, 20), rnd(2.5, 5), 1)
  else if (k === 'ground') {
    const sp = 14.4 + pow * 0.9 + q * 2 + rnd(-1, 1)
    g.pending = () => go(th + rnd(-5, 5), sp, rnd(-4, 0))
  } else {
    const el = q === 2 ? rnd(34, 40) : rnd(44, 54)
    const L = q === 2 ? rnd(19.5, 22.5) + pow * 0.25 : err < 0 ? rnd(23, 33) + pow * 0.7 : rnd(13, 20)
    const sp = Math.sqrt((L * G) / Math.sin(2 * toRad(el)))
    g.pending = () => go(th + rnd(-6, 6), sp, el)
  }
  g.contact = Math.max(g.ft, g.arrive.t)
  if (q === 2 && mine()) hud.tip(t('perfect'), 800)
}
/** Sends the ball away: direction in degrees, speed, and angle upwards. */
const go = (deg: number, sp: number, el: number) => {
  const a = toRad(deg),
    e = toRad(el)
  g.v = { x: Math.sin(a) * Math.cos(e) * sp, y: Math.sin(e) * sp, z: -Math.cos(a) * Math.cos(e) * sp }
  g.p.y = Math.max(0.3, g.p.y)
  g.phase = 'live'
  g.hit = true
  g.t = 0
  g.landed = false
  g.fallAt = null
  sound.bat(clamp(sp / 20, 0.1, 1))
  if (mine()) buzz(15)
  if (sp > 14) cheer(0.35)
  if (sp > 17 && !g.cfg.demo) shake(0.05)
  chase()
}
/* send the best-placed fielder */
const chase = () => {
  const p = { ...g.p },
    v = { ...g.v }
  let b = g.landed
  const tr: (Vec3 & { t: number })[] = []
  for (let t = 0; t < 9; t += 1 / 60) {
    if (roll(p, v, 1 / 60)) {
      if (!b) g.fallAt = { x: p.x, z: p.z }
      b = true
    }
    tr.push({ x: p.x, y: p.y, z: p.z, t })
    if (Math.hypot(p.x, p.z) > R) break
  }
  const sp = 3.8 + (g.bat === 0 ? level() * 1.1 : 0.55)
  g.fielders.forEach((f) => {
    f.job = null
    f.eta = 99
    for (const q of tr)
      if (q.y < 2.2 && Math.hypot(q.x - f.x, q.z - f.z) - 0.7 < sp * (q.t - 0.32)) {
        f.eta = q.t
        f.toX = q.x
        f.toZ = q.z
        break
      }
    if (f.eta === 99) {
      const q = tr[tr.length - 1]
      f.toX = q.x
      f.toZ = q.z
      f.eta = 50 + Math.hypot(q.x - f.x, q.z - f.z) / sp
    }
  })
  const o = [...g.fielders].sort((a, b) => a.eta - b.eta)
  o[0].job = 'chase'
  if (o[1]) o[1].job = o[1].role === 'field' ? 'back' : null
  g.fielders.forEach((f) => {
    f.speed = sp
    if (!f.job && f.role === 'keep') f.job = 'keepEnd'
    if (!f.job && f.role === 'bowl') f.job = 'bowlEnd'
  })
  if (!g.fielders.some((f) => f.job === 'keepEnd')) near(END).job = 'keepEnd'
  if (!g.fielders.some((f) => f.job === 'bowlEnd')) near(-END).job = 'bowlEnd'
  g.eta = o[0].eta
  g.meet = { x: o[0].toX, z: o[0].toZ }
  spot.fall.visible = !g.landed && g.v.y > 4 && g.fallAt !== null
  if (g.fallAt) spot.fall.position.set(g.fallAt.x, 0.03, g.fallAt.z)
}
const near = (z: number) =>
  g.fielders.filter((f) => !f.job).sort((a, b) => Math.hypot(a.x, a.z - z) - Math.hypot(b.x, b.z - z))[0] ||
  g.fielders[0]
const callRun = () => {
  if (g.phase !== 'live' || g.ended) return
  if (g.dir === 0 && g.runs < 3) {
    g.dir = 1
    g.progress = 0
  } else if (g.dir > 0) g.again = true
}
const aiRun = () => {
  if (g.ended || g.dir || g.runs >= 3) return
  const sk = level()
  /** Seconds before the ball can be back at the stumps. */
  let T: number
  if (g.holder || g.thrown) {
    T = g.thrown ? g.thrown.left : 0.55 + Math.min(Math.hypot(g.p.x, g.p.z - END), Math.hypot(g.p.x, g.p.z + END)) / 18
    if (g.back) T += 0.5
  } else {
    // Wait and see whether the ball is caught.
    if (!g.landed && g.fallAt) return
    T =
      Math.max(0, g.eta - g.lt) +
      0.55 +
      Math.min(Math.hypot(g.meet.x, g.meet.z - END), Math.hypot(g.meet.x, g.meet.z + END)) / 18
  }
  if (T > RUN + lerp(0.22, 0.04, sk)) {
    g.dir = 1
    g.progress = 0
  }
}
const out = (why: 'bowled' | 'caught' | 'runout' | 'sixOut') => {
  if (g.ended) return
  if (g.noBall && why !== 'runout') return
  g.ended = true
  now().wickets++
  g.over.push('W')
  g.newBatter = true
  if (g.bat === 1) g.wicketsTaken++
  if (why === 'runout' && g.partnerOut) swapEnds()
  legal()
  const good = g.bat === 1
  sound.cheer(good ? 1 : 0.5)
  sound.ooh()
  cheer(1)
  if (!g.cfg.demo) hud.message(t(why), batterName(g.striker), good)
  g.striker.do('sad', 1.8)
  g.fielders.forEach((f) => Math.random() < 0.7 && f.do('cheer', 1.6))
  finish(why === 'runout' ? g.runs : 0, true)
}
const swapEnds = () => {
  ;[g.striker, g.partner] = [g.partner, g.striker]
}
/** Wides and no-balls do not count as one of the six balls. */
const legal = () => {
  if (!g.wide && !g.noBall) now().balls++
}
const finish = (runs: number, wk = false) => {
  g.ended = true
  const i = now()
  if (!wk) {
    legal()
    g.over.push(g.wide ? 'wd' : g.noBall ? 'nb' : runs)
  }
  i.runs += runs + (g.wide || g.noBall ? 1 : 0)
  if (g.bye || g.wide || g.noBall) i.extras += (g.bye ? runs : 0) + (g.wide || g.noBall ? 1 : 0)
  g.phase = 'dead'
  g.t = 0
  g.dir = 0
  // An odd number of runs leaves the batters at opposite ends. After a wicket the new batter always takes strike.
  if (runs % 2 && !wk) swapEnds()
  if (!wk && !g.cfg.demo) {
    if (g.wide || g.noBall) hud.message(t(g.wide ? 'wide' : 'noball'), `+${num(runs + 1)}`, g.bat === 0)
    else if (runs === 4) hud.message(t('four'), g.bye ? t('byes') : '', g.bat === 0)
    else if (runs) hud.message(`${num(runs)} ${t(runs > 1 ? 'runs' : 'runW')}`, g.bye ? t('byes') : '', g.bat === 0)
    else hud.tip(t('dot'), 800)
  }
  showScore()
}
const after = () => {
  const i = now(),
    done = i.wickets >= g.size - 1 || i.balls >= g.maxBalls || (g.no === 2 && i.runs >= target())
  if (done) {
    if (g.cfg.demo) {
      start(g.cfg)
      return
    }
    if (g.no === 1) {
      g.no = 2
      g.bat = g.bat ? 0 : 1
      g.newBatter = false
      side()
      next()
      g.t = -1.6
      hud.message(t('innings2'), `${t('target')} ${num(target())}`, true)
      return
    }
    const [a, b] = g.innings
    g.phase = 'over'
    finishMatch({
      win: a.runs > b.runs,
      draw: a.runs === b.runs,
      line: `${num(a.runs)}/${num(a.wickets)} – ${num(b.runs)}/${num(b.wickets)}`,
      facts: [
        { label: t('four'), value: g.fours },
        { label: t('wickets'), value: g.wicketsTaken },
      ],
      bonus: Math.min(40, a.runs),
    })
    return
  }
  if (i.balls % 6 === 0 && !g.wide && !g.noBall && g.over.length) {
    g.over = []
    if (!g.newBatter) swapEnds()
    if (!g.cfg.demo) hud.message(`${t('overL')} ${num(i.balls / 6)}`, `${num(i.runs)}/${num(i.wickets)}`, true)
  }
  next()
}
/** The throw reaches the stumps. */
const arrive = (E: number) => {
  g.thrown = null
  g.p = { x: 0.15, y: 0.5, z: E }
  g.v = { x: 0, y: 0, z: 0 }
  g.back = E
  if (g.dir) {
    const toS = g.dir > 0 ? 1 - g.progress : g.progress
    /* one runner nears each end */ const gap = toS * CR * 2
    if (gap > 0.55 && Math.random() < 0.88) {
      breakSt(E)
      g.partnerOut = E > 0 === (g.runs % 2 === 0) ? g.dir > 0 : g.dir < 0
      out('runout')
      return
    }
    g.thrown = { end: -E, left: 1.15, from: { x: 0.15, z: E }, total: 1.15 }
    return
  }
  finish(g.runs)
}
const breakSt = (E: number) => {
  sound.stumps()
  const s = spot.stumps[E > 0 ? 0 : 1]
  s.children.forEach((c, i) => {
    c.rotation.set(rnd(0.5, 1.1), 0, (i - 1) * 0.5 + rnd(-0.2, 0.2))
    c.position.z = 0.15
    c.position.y = 0.28
  })
}
const goTo = (p: Person, x: number, z: number, sp: number, dt: number) => {
  const dx = x - p.x,
    dz = z - p.z,
    d = Math.hypot(dx, dz),
    v = Math.min(sp, d * 8)
  p.vx = d > 0.05 ? (dx / d) * v : 0
  p.vz = d > 0.05 ? (dz / d) * v : 0
  p.x += p.vx * dt
  p.z += p.vz * dt
  if (v > 0.5) p.want = Math.atan2(dx, dz)
  return d
}
/** Moves both batters along the pitch. */
const sideRun = (dt: number) => {
  const f = g.runs % 2,
    u = g.dir ? g.progress : 0,
    sPos = lerp(CR, -CR, f ? 1 - u : u),
    v = (g.dir * CR * 2) / RUN
  ;(
    [
      [g.striker, sPos, f ? 1 : -1, -1.15],
      [g.partner, -sPos, f ? -1 : 1, 1.35],
    ] as const
  ).forEach(([p, z, d, x]) => {
    p.z = z
    p.x = lerp(p.x, x, ease(dt, 4))
    p.vz = g.dir ? v * d : 0
    p.vx = 0
    if (g.dir) {
      p.want = p.vz > 0 ? 0 : Math.PI
      p.stance = 'idle'
    }
  })
}
/** You move your batter along the crease yourself. */
const shuffle = (dt: number) => {
  const p = g.striker,
    speed = 2 + currentHero('cricket').speed * 0.18
  p.vx = lerp(p.vx, input.x * speed, ease(dt, 13))
  p.x = clamp(p.x + p.vx * dt, -1.35, 0.6)
}
const update = (dt: number) => {
  if (!running) return
  g.t += dt
  const I = input,
    B = g.fielders[0],
    me = mine(),
    bm = bowlMine()
  if (me && (g.phase === 'ready' || g.phase === 'runup' || (g.phase === 'flight' && !g.swung))) shuffle(dt)
  if (g.phase === 'ready') {
    g.fielders.forEach((f) => {
      const d = goTo(f, f.homeX, f.homeZ, 6.5, dt)
      if (d < 0.2) f.face(0, f.role === 'keep' ? -5 : 5)
    })
    if (bm) {
      g.aim.x = clamp(g.aim.x + I.x * dt * -1.5, -1, 1)
      g.aim.z = clamp(g.aim.z + I.y * dt * 3.4, -0.6, 4.6)
      for (const [b, k] of [
        ['a', 'spin'],
        ['b', 'medium'],
        ['c', 'pace'],
      ] as const)
        if (I.pressed[b] && g.t > 0.5) {
          g.delivery = k
          g.phase = 'runup'
          g.t = 0
          hud.tip('')
          hud.buttons(cricket.buttons())
          return
        }
    } else if (g.t > 1.5) {
      const L = level()
      g.phase = 'runup'
      g.t = 0
      g.delivery = pick(['spin', 'medium', 'pace', 'medium'] as const)
      g.aim = { x: rnd(-0.24, 0.26), z: rnd(0.4, 4) }
      g.error = lerp(0.62, 0.22, L)
    }
  } else if (g.phase === 'runup') {
    const D = 1.15,
      u = g.t / D
    B.z = lerp(B.homeZ, -6.6, clamp(u, 0, 1))
    B.vz = 4.3
    B.vx = 0
    B.x = lerp(B.homeX, 0.55, clamp(u, 0, 1))
    B.want = 0
    if (u > 0.72 && !B.act) B.do('bowl', 0.5)
    g.meter = clamp(u / 1.12, 0, 1)
    if (bm) {
      hud.meter(g.meter)
      const pr = g.t > 0.15 && (I.pressed.a || I.pressed.b || I.pressed.c || I.pressed.d)
      if (pr || u >= 1.12) {
        const m = g.meter
        hud.hideMeter()
        if (m > 0.955 && pr) g.noBall = true
        B.vz = 0
        if (!B.act) B.do('bowl', 0.35)
        release(
          g.delivery,
          g.aim.x,
          g.aim.z,
          !pr ? 0.75 : clamp(Math.abs(m - 0.85) * 2.6, 0.04, 0.9) * (1.25 - currentHero('cricket').control * 0.09),
        )
        hud.buttons(cricket.buttons())
        if (g.noBall) hud.tip(t('noball'), 900)
      }
    } else if (u >= 1) {
      B.vz = 0
      if (Math.random() < 0.025) g.noBall = true
      release(g.delivery, g.aim.x, g.aim.z, g.error)
    }
  } else if (g.phase === 'flight') {
    g.ft += dt
    B.z = Math.min(B.z + dt * 1.6, -5.6)
    B.vz = 1.2
    if (g.ft > 0.5) B.vz = 0
    const b4 = g.p.z
    for (let i = 0; i < 4; i++)
      if (fly(g.p, g.v, dt / 4) && !g.bounced) {
        g.bounced = true
        g.v.x += g.turn
        g.v.z *= 0.88
        g.v.y *= 0.74
        sound.bounce(5)
      }
    const L = g.arrive.t - g.ft
    if (!me) g.striker.x = lerp(g.striker.x, clamp(g.arrive.x - BAT, -1.2, 0.35), ease(dt, 7))
    if (!g.swung) {
      if (me) {
        for (const [b, k] of [
          ['a', 'defend'],
          ['b', 'ground'],
          ['c', 'loft'],
        ] as const)
          if (I.pressed[b]) {
            strike(
              k,
              g.ft - (g.arrive.t - 0.1),
              Math.hypot(I.x, I.y) > 0.3 ? clamp((Math.atan2(I.x, I.y) * 180) / Math.PI, -150, 150) : null,
              currentHero('cricket').power,
            )
            break
          }
      } else if (g.bot.shot !== 'none' && g.ft >= g.bot.at)
        strike(g.bot.shot, g.bot.at - (g.arrive.t - 0.1), g.bot.dir, 2 + level() * 3)
    }
    if (g.pending && g.ft >= g.contact - 0.001) {
      const f = g.pending
      g.pending = null
      g.lt = 0
      g.wide = false
      f()
      if (!g.cfg.demo) hud.buttons(buttons())
    } else if (g.p.z >= END && b4 < END && Math.abs(g.p.x) < 0.2 && g.p.y < 0.78 && !g.noBall) {
      breakSt(END)
      g.phase = 'live'
      out('bowled')
    } else if (g.p.z > 9.1) {
      const K0 = g.fielders[1]
      if (Math.random() < (g.wide ? 0.8 : 0.82)) {
        g.v = { x: 0, y: 0, z: 0 }
        g.p = { x: K0.x, y: 0.8, z: K0.z - 0.2 }
        K0.do('catch', 0.3)
        g.phase = 'live'
        finish(0)
      } else {
        g.bye = true
        g.phase = 'live'
        g.t = 0
        g.lt = 0
        g.v.x *= 0.6
        g.v.z *= rnd(0.5, 0.85)
        g.v.y = 1
        g.landed = true
        K0.eta = 9
        chase()
        if (me) hud.tip(t('bye'), 1500)
        if (!g.cfg.demo) hud.buttons(buttons())
      }
    } else if (g.fielders[1] && g.p.z > 1)
      g.fielders[1].x = lerp(g.fielders[1].x, clamp(g.arrive.x, -1.4, 1.4), ease(dt, 9))
    spot.timing.visible = spot.core.visible = me && g.phase === 'flight' && !g.swung && L > 0.02
    if (spot.timing.visible) {
      const k = 1 + clamp(L - 0.1, 0, 1.4) * 3.2
      spot.timing.position.set(g.arrive.x, 0.03, HITZ)
      spot.timing.scale.set(k, k, 1)
      spot.core.position.copy(spot.timing.position)
      spot.timing.material.color.set(L < 0.2 ? 0x4cf08a : 0xf7c948).multiplyScalar(1.7)
    }
    spot.mark.visible = me || bm
    if (me) {
      spot.mark.position.set(g.pitch.x, 0.03, g.pitch.z)
    }
  } else if (g.phase === 'live') {
    g.lt += dt
    spot.mark.visible = false
    if (!g.ended) {
      if (me) {
        if (I.pressed.d) callRun()
        if (I.pressed.a && g.dir) {
          g.dir = -g.dir
          g.again = false
        }
      } else aiRun()
      if (bm) {
        if (I.pressed.a) g.throwTo = 1
        if (I.pressed.b) g.throwTo = -1
      }
    }
    if (g.dir) {
      g.progress += (g.dir * dt) / RUN
      if (g.progress >= 1) {
        g.runs++
        g.progress = 0
        g.dir = 0
        if (g.again && g.runs < 3) {
          g.dir = 1
        }
        g.again = false
        if (g.thrown === null && g.holder === null && g.back) finish(g.runs)
      } else if (g.progress <= 0) {
        g.progress = 0
        g.dir = 0
      }
    }
    sideRun(dt)
    if (!g.holder && !g.thrown && !g.back) {
      for (let i = 0; i < 3; i++) {
        if (roll(g.p, g.v, dt / 3)) {
          if (!g.landed) spot.fall.visible = false
          g.landed = true
          sound.bounce(4)
        }
      }
      const rr = Math.hypot(g.p.x, g.p.z)
      if (rr > R && !g.ended) {
        if (!g.landed) out('sixOut')
        else {
          if (g.bat === 0) g.fours++
          cheer(1)
          sound.cheer(1)
          g.runs = 0
          finish(4)
        }
      } else
        g.fielders.forEach((f) => {
          if (g.holder || g.ended) return
          const d = Math.hypot(g.p.x - f.x, g.p.z - f.z)
          if (d < 1.05 && g.p.y < 2.35 && g.lt > 0.22) {
            if (!g.landed) {
              if (g.triedCatch === f) return
              g.triedCatch = f
              f.do('catch', 0.6)
              if (Math.random() < (Math.hypot(f.vx, f.vz) > 3.5 ? 0.6 : 0.88) && !g.noBall) {
                g.holder = f
                g.v = { x: 0, y: 0, z: 0 }
                out('caught')
                return
              }
              g.v.x *= 0.25
              g.v.z *= 0.25
              g.v.y = -1
              g.landed = true
              if (!g.cfg.demo) hud.tip(t('dropped'), 1100)
              sound.ooh()
              chase()
            } else if ((g.p.y < 1.5 && f !== g.triedCatch) || g.lt > 1) {
              g.holder = f
              g.holdTime = 0.55
              f.do('pick', 0.5)
            }
          }
        })
    } else if (g.holder && !g.ended) {
      const f = g.holder
      f.vx = f.vz = 0
      g.p = { x: f.x, y: 0.9, z: f.z }
      g.holdTime -= dt
      if (g.holdTime <= 0) {
        const dS = Math.hypot(f.x, f.z - END),
          dN = Math.hypot(f.x, f.z + END)
        let E = g.throwTo ? g.throwTo * END : dS < dN ? END : -END
        const T = Math.max(0.2, Math.hypot(f.x, f.z - E) / 18)
        g.thrown = { end: E, left: T, total: T, from: { x: f.x, z: f.z } }
        f.face(0, E)
        f.do('throw', 0.4)
        g.holder = null
        g.triedCatch = null
      }
    } else if (g.thrown && !g.ended) {
      const h = g.thrown
      h.left -= dt
      const u = clamp(1 - h.left / h.total, 0, 1)
      g.p = {
        x: lerp(h.from.x, 0.1, u),
        y: 1.2 + Math.sin(u * Math.PI) * h.total * 1.7 - u * 0.6,
        z: lerp(h.from.z, h.end, u),
      }
      if (h.left <= 0) arrive(h.end)
    }
    g.fielders.forEach((f) => {
      if (f === g.holder) return
      if (f.job === 'chase') {
        const near2 = Math.hypot(g.p.x - f.x, g.p.z - f.z) < 3 && g.p.y < 2.4 && !g.thrown && !g.back
        // When you are fielding, the stick runs the nearest fielder. The camera looks the other way, so x is mirrored.
        if (bm && !g.thrown && !g.back && Math.hypot(I.x, I.y) > 0.2) {
          const v = f.speed * 1.12
          goTo(f, f.x - I.x * 2, f.z + I.y * 2, v, dt)
        } else
          goTo(f, near2 ? g.p.x : f.toX, near2 ? g.p.z : f.toZ, g.thrown || g.back ? 0 : f.speed * (bm ? 0.9 : 1), dt)
      } else if (f.job === 'back') goTo(f, lerp(f.homeX, g.p.x, 0.5), lerp(f.homeZ, g.p.z, 0.5), f.speed * 0.7, dt)
      else if (f.job === 'keepEnd') {
        if (goTo(f, 0.5, END + 0.5, f.speed, dt) < 0.3) f.face(g.p.x, g.p.z)
        f.stance = 'idle'
      } else if (f.job === 'bowlEnd') {
        if (goTo(f, 0.5, -END - 0.5, f.speed, dt) < 0.3) f.face(g.p.x, g.p.z)
      } else {
        f.vx = f.vz = 0
        f.face(g.p.x, g.p.z)
      }
    })
    if (g.lt > 16 && !g.ended) finish(g.runs)
  } else if (g.phase === 'dead') {
    g.fielders.forEach((f) => {
      f.vx = f.vz = 0
    })
    g.striker.vz = g.partner.vz = 0
    if (g.inPlay && !g.holder && Math.hypot(g.p.x, g.p.z) < R + 3) roll(g.p, g.v, dt)
    if (g.t > (g.newBatter ? 2.2 : 1.25)) {
      after()
      if (!running) return
    }
  }
  if (bm && (g.phase === 'ready' || g.phase === 'runup')) {
    spot.mark.visible = true
    spot.mark.position.set(g.aim.x, 0.03, g.aim.z)
  }
  if (g.phase !== 'flight') spot.timing.visible = spot.core.visible = false
  if (g.phase === 'dead') spot.fall.visible = false
  const runner = bm && g.phase === 'live' && !g.ended ? g.fielders.find((f) => f.job === 'chase') : undefined
  spot.runner.visible = !!runner
  if (runner) spot.runner.position.set(runner.x, 0.03, runner.z)
  everyone().forEach((p) => p.update(dt))
  const b = g.inPlay ? g.p : { x: B.x - 0.25, y: 1, z: B.z }
  spot.ball.position.set(b.x, b.y, b.z)
  watch(b.x, b.z)
  spot.trail.push(b, g.inPlay && Math.hypot(g.v.x, g.v.y, g.v.z) > 5 && !g.holder)
}
const camera = (dt: number) => {
  const tall = stage.camera.aspect < 0.8,
    live = g.phase === 'live' || (g.phase === 'dead' && g.t < 1.1 && g.hit)
  setZoom(live ? 50 : 42, live ? 46 : 26)
  const fr = g.bat === 1 && !g.cfg.demo ? -1 : 1,
    b = g.inPlay ? g.p : { x: 0, y: 1, z: 0 }
  if (live) look([b.x * 0.3, 11 + (tall ? 3 : 0), b.z * 0.35 + fr * 17], [b.x * 0.82, b.y * 0.4, b.z * 0.82], dt, 3.2)
  else if (fr > 0) look([-0.5, tall ? 3.9 : 3.1, 13.4], [0.05, tall ? -0.7 : 1, -3], dt, 6)
  else look([-0.9, tall ? 4.6 : 3.7, -15.6], [0, 0.7, 4.5], dt, 6)
}
const buttons = () =>
  !running || g.cfg.demo
    ? []
    : mine()
      ? g.phase === 'live'
        ? ['turnBack', '', '', 'run']
        : ['defend', 'ground', 'loft', 'run']
      : g.phase === 'runup'
        ? ['release', 'release', 'release', '']
        : g.phase === 'ready'
          ? ['spin', 'medium', 'pace', '']
          : ['thrKeeper', 'thrBowler', '', '']

export const cricket = { start, stop, update, camera, buttons, state: () => (running ? g : null) } satisfies Sport
