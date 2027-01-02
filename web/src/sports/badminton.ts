/** Badminton: singles in the lane. +z is the human's side and the net stands at z = 0. */
import * as THREE from 'three'
import { hud } from '../game/hud'
import { input } from '../game/input'
import { clamp, dist2, ease, gauss, lerp, rnd } from '../game/maths'
import type { Point, Vec3 } from '../game/maths'
import { currentHero, nameOf, rivalLook } from '../game/roster'
import { finishMatch } from '../game/result'
import { buzz, sound } from '../game/sound'
import { num, t } from '../game/text'
import type { TextKey } from '../game/text'
import type { Look, MatchConfig, Sport, Stats } from '../game/types'
import { Batch, paintLines } from '../engine/batch'
import { ring, trail } from '../engine/markers'
import { Person } from '../engine/person'
import { smooth } from '../engine/smooth'
import { cheer, look, raw, setZoom, shake, showStreet, stage, watch } from '../engine/stage'
import { buildStreet, rowsOfPeople, teaPeople, walkers } from '../engine/street'
import { canvasTex, glow, soil } from '../engine/textures'

/** Half court width and length, net height, short service line, gravity and air drag of the shuttle. */
const HW = 2.59,
  HL = 6.7,
  NET = 1.55,
  SHORT = 1.98,
  G = 9.81,
  K = 0.212
type Shot = 'clear' | 'smash' | 'drop' | 'drive'
/** The height at which each shot is hit best. */
const BEST_HEIGHT: Record<Shot, number> = { smash: 2.45, clear: 2, drop: 1.9, drive: 1.5 }
/** How far a player can reach, standing and diving. */
const REACH = 1.25,
  DIVE_REACH = 2.05
type PathPoint = Vec3 & { t: number }
/** Where a player means to meet the shuttle. */
type Plan = Point & { t: number; react: number; leave?: boolean }

class Player extends Person {
  /** 1 is the human's side of the net, -1 the far side. */
  side: number
  stats: Stats
  /** Bot skill from 0 to 1, or null for the human. */
  skill: number | null
  speed: number
  /** Seconds until the next shot is allowed, left on the floor after a dive, and left in the air. */
  cool = 0
  down = 0
  jump = 0
  dive: Point = { x: 0, z: 0 }
  /** A shot that was asked for and waits for the shuttle. */
  swing: { shot: Shot; t: number } | null = null
  plan: Plan | null = null
  willMiss = false
  startX = 0
  startZ = 0

  constructor(side: number, look: Look, stats: Stats, skill: number | null) {
    super(spot.street.scene, look)
    this.side = side
    this.stats = stats
    this.skill = skill
    this.speed = skill === null ? 4.5 + stats.speed * 0.32 : 4.3 + skill * 1.9
    this.hold('racket', side > 0 ? 0xf7c948 : 0x58c8ff)
    this.stance = 'ready'
    this.yaw = this.want = side > 0 ? Math.PI : 0
  }
}

type State = {
  cfg: MatchConfig
  phase: 'serve' | 'rally' | 'point' | 'over'
  /** Seconds since the phase began, and since the last hit. */
  t: number
  flight: number
  /** Points for the human and the rival, points needed, and the highest score possible. */
  score: [number, number]
  to: number
  cap: number
  players: [Player, Player]
  server: number
  /** Who hit last, and who won the last point: 0 is the human. */
  last: number
  winner: number
  /** Shuttle position, speed, path and landing point. */
  p: Vec3
  v: Vec3
  path: PathPoint[]
  land: Point & { t: number }
  shot: Shot
  inNet: boolean
  hinted: boolean
  gameOver: boolean
  /** Shots in this rally, longest rally, and smashes by the human. */
  rally: number
  longest: number
  smashes: number
  /** Seconds left of the tiny pause that gives a great hit its weight. */
  freeze: number
  /** True when both players are bots, behind the menus. */
  auto: boolean
}
let g!: State
let running = false
let spot!: ReturnType<typeof build>
let built = false

/** Moves the shuttle: gravity plus drag that grows with speed. */
const step = (p: Vec3, v: Vec3, dt: number) => {
  const s = Math.hypot(v.x, v.y, v.z) * K
  v.x -= v.x * s * dt
  v.y -= (G + v.y * s) * dt
  v.z -= v.z * s * dt
  p.x += v.x * dt
  p.y += v.y * dt
  p.z += v.z * dt
}
const path = (p0: Vec3, v0: Vec3) => {
  const p = { ...p0 },
    v = { ...v0 },
    out: PathPoint[] = []
  for (let t = 0; t < 5 && p.y > 0.03; t += 1 / 60) {
    out.push({ x: p.x, y: p.y, z: p.z, t })
    step(p, v, 1 / 120)
    step(p, v, 1 / 120)
  }
  out.push({ x: p.x, y: 0.03, z: p.z, t: out.length / 60 })
  return out
}
/* find the speed that lands on target for each launch angle; take the first that clears the net */
export const solve = (p: Vec3, tx: number, tz: number, angles: number[]): Vec3 => {
  const d = Math.hypot(tx - p.x, tz - p.z),
    ux = (tx - p.x) / d,
    uz = (tz - p.z) / d
  let best: Vec3 | null = null,
    bh = -9
  for (const deg of angles) {
    const c = Math.cos((deg * Math.PI) / 180),
      s = Math.sin((deg * Math.PI) / 180)
    let lo = 2,
      hi = 85,
      v = { x: 0, y: 0, z: 0 },
      h = -9
    for (let i = 0; i < 15; i++) {
      const m = (lo + hi) / 2,
        q = { ...p }
      v = { x: ux * c * m, y: s * m, z: uz * c * m }
      const w = { ...v }
      h = -9
      for (let t = 0; t < 4 && q.y > 0.03; t += 1 / 90) {
        const z0 = q.z
        step(q, w, 1 / 90)
        if (z0 * q.z <= 0 && z0 !== q.z) h = q.y
      }
      if (Math.hypot(q.x - p.x, q.z - p.z) < d) lo = m
      else hi = m
    }
    if (hi > 84) continue
    if (h > NET + 0.13) return v
    if (h > bh) {
      bh = h
      best = v
    }
  }
  return best ?? { x: ux * 8, y: 9, z: uz * 8 }
}

/** Tea stalls: x, z and the way they face. */
const TEA_LEFT = [-6.5, -4.6, 1.57] as const,
  TEA_RIGHT = [6.55, 1.3, -1.57] as const

const build = () => {
  const n = stage.low ? 0.6 : 1
  const street = buildStreet({
    shape: { kind: 'lane', halfX: 4.4, halfZ: 8.6 },
    gap: 3.4,
    fog: 0.021,
    poleH: 3.7,
    glow: 3,
    reach: 21,
    lamps: [
      { x: -3.75, z: -0.4, tx: 0.7, tz: 0 },
      { x: 3.75, z: -0.4, tx: -0.7, tz: 0 },
      // Light from the road, so the far end and the people there can be seen.
      { x: 0, z: -7.6, tx: 0, tz: -11.5 },
    ],
    lamp: 7,
    fill: 0.8,
    dirt: '#4a3d33',
    poles: [
      [-3.95, -0.4],
      [3.95, -0.4],
    ],
    road: -12.6,
    traffic: [
      { from: [-19, -12.9], to: [19, -12.9] },
      { from: [22, -11.7], to: [-22, -11.7] },
    ],
    props: [
      ['tea', ...TEA_LEFT],
      ['tea', ...TEA_RIGHT],
      ['pitha', 5.9, -3.6, -1.57],
      ['rickshaw', 6.3, 6.2, -0.35],
      ['tree', -8.2, -13.6],
      ['wall', -5.35, -1.1, -5.35, 7.6],
      ['wall', 5.35, -2.3, 5.35, -7.4],
      ['chair', -2.7, -9.3, 0.1],
      ['chair', -1.5, -9.4, -0.1],
      ['chair', 1.2, -9.3, 0.05],
      ['chair', 2.5, -9.4, -0.2],
      ['dog', -4.55, 5.4, 0.5],
    ],
    sign: {
      text: 'খেলে দেখো! গলির বিশ্বকাপ',
      back: '#8f1d32',
      front: '#ffe9c0',
      width: 6.6,
      x: 0,
      y: 3.5,
      z: -10.4,
    },
    art: [7.56, 2.2, 6.6, -1.57],
    people: [
      ...rowsOfPeople(
        [
          { from: [-5.3, -0.7], to: [-5.3, 7.2], facing: 1.57, sit: true, every: 1.05 },
          { from: [-6.2, 0.4], to: [-6.2, 6.6], facing: 1.57, every: 1.7 },
          { from: [5.3, -2.7], to: [5.3, -7], facing: -1.57, sit: true, every: 1 },
          { from: [6.1, -5], to: [6.1, -8.4], facing: -1.4, every: 1.2 },
          { from: [5.1, 4.9], to: [6.2, 5.1], facing: -1.9, every: 0.7 },
          { from: [-3.9, -9.9], to: [3.9, -9.9], facing: 0, every: 0.95 },
        ],
        n,
      ),
      ...[-2.7, -1.5, 1.2, 2.5].map((x) => ({ x, z: -9.3, facing: 0, height: 0.42, sit: true })),
      ...teaPeople(...TEA_LEFT),
      ...teaPeople(...TEA_RIGHT),
      ...walkers([
        [-7.1, -10.5, -6.9, 9],
        [7, -10.5, 7.1, -3],
        [-20, -13.8, 20, -13.8],
        [20, -14.4, -20, -14.4],
        [-20, -11.2, 20, -11.1],
      ]),
    ],
  })
  const s = street.scene,
    b = new Batch()
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(7.1, 14.8),
    new THREE.MeshLambertMaterial({ map: soil('#a98560', 768, 1536) }),
  )
  court.rotation.x = -Math.PI / 2
  court.position.y = 0.004
  court.receiveShadow = true
  s.add(court)
  paintLines(b, [
    [-3.05, -HL, 3.05, -HL],
    [-3.05, HL, 3.05, HL],
    [-3.05, -HL, -3.05, HL],
    [3.05, -HL, 3.05, HL],
    [-HW, -HL, -HW, HL],
    [HW, -HL, HW, HL],
    [-3.05, -SHORT, 3.05, -SHORT],
    [-3.05, SHORT, 3.05, SHORT],
    [0, -HL, 0, -SHORT],
    [0, SHORT, 0, HL],
    [-3.05, -5.94, 3.05, -5.94],
    [-3.05, 5.94, 3.05, 5.94],
  ])
  ;[-3.15, 3.15].forEach((x) => b.cyl(0xb8924e, 0.04, 0.05, 1.65, x, 0.82, 0))
  b.box(0xf7f1e2, 6.3, 0.07, 0.02, 0, NET - 0.02, 0)
  const m = b.mesh()
  m.receiveShadow = true
  s.add(m)
  const nt = canvasTex(512, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h)
    c.strokeStyle = 'rgba(235,225,200,.75)'
    c.lineWidth = 1
    for (let i = 0; i < w; i += 8) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i, h)
      c.stroke()
    }
    for (let i = 0; i < h; i += 8) {
      c.beginPath()
      c.moveTo(0, i)
      c.lineTo(w, i)
      c.stroke()
    }
  })
  const nm = new THREE.Mesh(
    new THREE.PlaneGeometry(6.3, 0.76),
    new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  )
  nm.position.y = NET - 0.4
  s.add(nm)
  const shuttle = new THREE.Group(),
    white = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: raw(0x666258), side: THREE.DoubleSide }),
    sk = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.024, 0.13, 12, 1, true), white),
    cork = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf2dfb8 }))
  sk.position.y = 0.07
  sk.castShadow = true
  shuttle.add(sk, cork)
  shuttle.scale.setScalar(1.45)
  s.add(smooth(shuttle))
  const flash = glow(0xfff0c0, 1, 0, -5, 0, 0)
  s.add(flash)
  return {
    street,
    shuttle,
    landing: ring(s, 0x22d9ff, 0.44, 0.13),
    /** Closes in on the landing ring as the shuttle comes down. */
    closing: ring(s, 0xffffff, 0.44, 0.03),
    flash,
    shadow: ring(s, 0x0c1112, 0.13, 0.13),
    trail: trail(s, 0xfff2cf, 18),
  }
}
const RING_WAIT = new THREE.Color(0x22d9ff).multiplyScalar(1.7),
  RING_NOW = new THREE.Color(0x4cff7a).multiplyScalar(1.7)
const indexOf = (p: Player) => (p === g.players[0] ? 0 : 1)
const rivalOf = (p: Player) => g.players[1 - indexOf(p)]
const start = (cfg: MatchConfig) => {
  if (!built) {
    spot = build()
    built = true
  }
  stop()
  const hero = currentHero('badminton'),
    r = cfg.rival
  showStreet(spot.street)
  const L = r.lvl,
    demo = !!cfg.demo
  // Difficulty sets the overall strength; the player's own skills give it a style.
  const own = (skill = 3) => (skill - 3) * 0.3
  const rivalStats = {
    power: 2 + L * 3 + own(r.power),
    speed: 2 + L * 2.6 + own(r.speed),
    control: 2 + L * 3 + own(r.control),
  }
  running = true
  g = {
    cfg,
    score: [0, 0],
    to: cfg.points,
    // Two clear points are needed to win, up to this score.
    cap: cfg.points === 21 ? 30 : cfg.points === 15 ? 21 : 15,
    server: 0,
    phase: 'serve',
    t: 0,
    flight: 0,
    path: [],
    land: { x: 0, z: 0, t: 0 },
    shot: 'clear',
    inNet: false,
    hinted: false,
    gameOver: false,
    winner: 0,
    p: { x: 0, y: 1, z: 0 },
    v: { x: 0, y: 0, z: 0 },
    last: 0,
    rally: 0,
    longest: 0,
    smashes: 0,
    freeze: 0,
    auto: demo,
    players: [
      new Player(1, hero.look, hero, demo ? 0.7 : null),
      new Player(-1, rivalLook(r) ?? hero.look, rivalStats, demo ? 0.7 : L),
    ],
  }
  toServe(Math.random() < 0.5 ? 0 : 1)
}
const stop = () => {
  if (running) g.players.forEach((p) => p.remove())
  running = false
}

const toServe = (i: number) => {
  g.server = i
  g.phase = 'serve'
  g.t = 0
  g.rally = 0
  g.hinted = false
  const s = g.players[i],
    r = g.players[1 - i],
    par = g.score[i] % 2 ? -1 : 1
  s.startX = s.side * par * 0.9
  s.startZ = s.side * 2.7
  r.startX = r.side * par * 0.95
  r.startZ = r.side * 4.1
  g.players.forEach((p) => {
    p.swing = p.plan = null
    p.down = 0
  })
  showScore()
}
const showScore = () => {
  if (!g.cfg.demo)
    hud.score({
      kind: 'versus',
      left: { name: nameOf(currentHero('badminton')), score: g.score[0], serving: g.server === 0 },
      right: { name: nameOf(g.cfg.rival), score: g.score[1], serving: g.server === 1 },
      middle: num(g.to),
    })
}
/** How well this shot will be hit, from 0 to 1: close to the body, at the right height, and balanced. */
const quality = (p: Player, kind: Shot) => {
  const far = clamp((dist2(g.p, p) - 0.55) / (REACH - 0.55), 0, 1.4),
    height = Math.abs(g.p.y - BEST_HEIGHT[kind]),
    rushing = Math.hypot(p.vx, p.vz) / p.speed
  return clamp(1.12 - far * 0.42 - height * 0.36 - rushing * 0.12 - (p.down > 0 ? 0.45 : 0), 0.05, 1)
}
/** Where a bot aims: away from the opponent, more often the better it is. */
const pickTarget = (p: Player, kind: Shot) => {
  const o = rivalOf(p),
    L = p.skill ?? 1,
    clever = Math.random() < 0.25 + L * 0.65,
    // Think about where the opponent is heading, not only where they are.
    ox = o.x + o.vx * 0.35
  const x = clever ? -Math.sign(ox || rnd(-1, 1)) * rnd(1.3, 2.25) : rnd(-1.7, 1.7),
    depth = clever ? (Math.abs(o.z) < 3.4 ? 1 : -1) : rnd(-1, 1)
  return { x, depth: kind === 'clear' ? Math.max(depth, rnd(-0.2, 1)) : depth }
}
/** Works out a shot: where to aim, how far off it goes, and the speed that gets it there. */
const launch = (p: Player, wanted: Shot) => {
  const human = p.skill === null,
    L = p.skill ?? 1,
    y = g.p.y,
    kind = wanted === 'smash' && y < 1.7 ? 'drive' : wanted,
    good = quality(p, kind)
  const target = human
    ? { x: Math.abs(input.x) > 0.25 ? input.x * rnd(1.9, 2.25) : rnd(-0.5, 0.5), depth: input.y }
    : pickTarget(p, kind)
  let tz: number, ang: number[]
  if (kind === 'smash') {
    tz = target.depth < -0.3 ? rnd(3, 3.8) : rnd(4.3, 5.7)
    ang = [-22, -18, -14, -10, -7, -4, -1, 3, 8, 14]
  } else if (kind === 'drop') {
    tz = rnd(1.1, 1.9)
    ang = y > 1.7 ? [-8, 0, 8, 16, 26, 38] : [28, 40, 52, 62, 70]
  } else if (kind === 'drive') {
    tz = rnd(4.6, 5.9)
    ang = [4, 9, 15, 22, 30, 40]
  } else {
    tz = target.depth < -0.3 ? rnd(3.4, 4.2) : rnd(5.5, 6.3)
    ang = y > 1.6 ? [36, 44, 52] : [50, 58, 65]
  }
  const err = 0.06 + (1 - good) * (0.62 - p.stats.control * 0.06) + (1 - L) * 0.16
  const v = solve(g.p, clamp(target.x + gauss() * err * 1.4, -3.4, 3.4), -p.side * (tz + gauss() * err * 1.2), ang)
  if (kind === 'smash') {
    const f = 0.8 + p.stats.power * 0.028 + good * 0.1
    if (f < 1) {
      v.x *= f
      v.z *= f
      v.y = v.y * f + 0.25
    }
  }
  fire(p, v, kind)
  rivalOf(p).hop()
  impact(p, kind, good)
}
/** Everything you see and feel when a shot is struck. */
const impact = (p: Player, kind: Shot, good: number) => {
  const mine = p.skill === null,
    sweet = good > 0.8
  spot.flash.position.set(g.p.x, g.p.y, g.p.z)
  spot.flash.material.opacity = sweet ? 1 : 0.55
  spot.flash.scale.setScalar(kind === 'smash' ? 1.7 : sweet ? 1.2 : 0.7)
  if (kind === 'smash') {
    shake(sweet ? 0.075 : 0.04)
    if (sweet && !g.auto) g.freeze = 0.05
  }
  if (!mine) return
  if (kind === 'smash') g.smashes++
  if (sweet) hud.tip(t('sweet'), 650)
}
const fire = (p: Player, v: Vec3, kind: Shot) => {
  g.v = v
  g.last = indexOf(p)
  g.phase = 'rally'
  g.rally++
  g.shot = kind
  g.inNet = false
  g.path = path(g.p, v)
  g.flight = 0
  const e = g.path[g.path.length - 1]
  g.land = e
  p.swing = null
  p.cool = 0.32
  p.plan = null
  plan(rivalOf(p))
  const pw = kind === 'smash' ? 1 : kind === 'clear' ? 0.5 : 0.15
  sound.racket(pw)
  if (kind === 'smash') {
    cheer(0.3)
    if (p.side > 0 && !g.auto) buzz(20)
  }
}
/** Picks the best point on the shuttle's path that this player can get to in time. */
const plan = (p: Player) => {
  p.plan = null
  if (p.skill === null) return
  const L = p.skill,
    react = lerp(0.3, 0.1, L),
    e = g.land,
    outBy = Math.max(Math.abs(e.x) - HW, Math.abs(e.z) - HL)
  if (e.z * p.side < 0) return
  if (outBy > 0.12 && Math.random() < 0.3 + L * 0.65) {
    p.plan = { leave: true, x: p.x, z: p.z, t: 9, react: 0 }
    return
  }
  let best: PathPoint | null = null,
    bs = -9
  for (const q of g.path) {
    if (q.z * p.side < 0.35 || q.y > 2.6 || q.y < 0.3) continue
    // 0.12 s is lost getting up to speed.
    const d = Math.max(0, dist2(q, p) - 0.7),
      slack = q.t - react - 0.12 - d / p.speed
    if (slack < 0) continue
    const s = (q.y > 1.95 ? 1.5 : q.y > 1.1 ? 1 : 0.5) + Math.min(slack, 0.3)
    if (s > bs) {
      bs = s
      best = q
    }
  }
  if (best) p.plan = { x: clamp(best.x, -3.3, 3.3), z: best.z + p.side * 0.3, t: best.t, react }
  else p.plan = { x: e.x, z: e.z, t: e.t - 0.12, react }
  const hard = g.shot === 'smash' ? lerp(0.26, 0.04, L) : lerp(0.09, 0.004, L),
    rushed = best && bs < 0.75 ? 1.8 : 1,
    // Long rallies tire everyone a little.
    tired = 1 + Math.min(g.rally, 30) * 0.012
  p.willMiss = Math.random() < hard * rushed * tired
}
/** Can this player touch the shuttle right now? */
const canReach = (p: Player) =>
  dist2(g.p, p) < (p.down > 0 ? DIVE_REACH : REACH) &&
  g.p.y > 0.1 &&
  g.p.y < 2.72 &&
  g.p.z * p.side > 0.05 &&
  g.last !== indexOf(p)
/** Speeds up and slows down like a real body, instead of starting and stopping at once. */
const run = (p: Player, vx: number, vz: number, dt: number) => {
  const faster = Math.hypot(vx, vz) > Math.hypot(p.vx, p.vz),
    k = ease(dt, faster ? 11 : 14)
  p.vx = lerp(p.vx, vx, k)
  p.vz = lerp(p.vz, vz, k)
  p.x += p.vx * dt
  p.z += p.vz * dt
}
const moveTo = (p: Player, x: number, z: number, sp: number, dt: number) => {
  const dx = x - p.x,
    dz = z - p.z,
    d = Math.hypot(dx, dz) || 1,
    v = Math.min(sp, d * 7)
  run(p, (dx / d) * v, (dz / d) * v, dt)
}
const ai = (p: Player, dt: number) => {
  if (p.down > 0) return
  const q = p.plan
  if (g.phase === 'rally' && g.last !== g.players.indexOf(p) && q) {
    if (q.leave) {
      moveTo(p, p.x, p.z, 1, dt)
      return
    }
    if (g.flight > q.react) moveTo(p, q.x, q.z, p.speed, dt)
    else run(p, 0, 0, dt)
    const near = canReach(p)
    if (near && !p.willMiss && g.flight >= q.t - 0.05 && p.cool <= 0) {
      const y = g.p.y,
        L = p.skill ?? 1,
        u = Math.random(),
        o = rivalOf(p),
        deep = Math.abs(o.z) > 4.4
      let k: Shot
      if (y > 1.95 && Math.abs(g.p.z) < 5.9)
        k = u < 0.3 + L * 0.35 ? 'smash' : u < (deep ? 0.9 : 0.72) ? 'drop' : 'clear'
      else if (y > 1.3) k = u < 0.3 ? 'drive' : u < (deep ? 0.75 : 0.5) ? 'drop' : 'clear'
      else k = Math.abs(g.p.z) < 3 && u < (deep ? 0.6 : 0.3) ? 'drop' : 'clear'
      if (k === 'smash') p.jump = 0.34
      swingAnim(p, k)
      launch(p, k)
    } else if (p.willMiss && near && !p.act && g.flight > q.t) swingAnim(p, 'clear')
  } else moveTo(p, g.land.x * 0.12, p.side * 3.8, p.speed * 0.8, dt)
}
const armFor = (k: Shot) => (k === 'smash' || g.p.y > 1.55 ? 'over' : 'under')
const swingAnim = (p: Player, k: Shot) => p.hitNow(armFor(k), 0.42)
const human = (p: Player, dt: number) => {
  const I = input,
    serveMe = g.phase === 'serve' && g.server === 0
  if (p.down > 0) return
  if (serveMe) {
    if (!g.hinted && g.t > 0.7) {
      g.hinted = true
      hud.tip(t('serveNow'))
    }
    if (g.t > 0.6 && (I.pressed.a || I.pressed.b || I.pressed.c)) {
      hud.tip('')
      serve(p, I.pressed.c ? 'short' : 'long')
    }
    return
  }
  if (g.phase !== 'rally') {
    run(p, 0, 0, dt)
    return
  }
  // The player moves only when you say so.
  run(p, I.x * p.speed, -I.y * p.speed, dt)
  p.x = clamp(p.x, -3.6, 3.6)
  p.z = clamp(p.z, 0.5, 7.6)
  for (const [b, k] of [
    ['a', 'clear'],
    ['b', 'smash'],
    ['c', 'drop'],
  ] as const)
    if (I.pressed[b] && p.cool <= 0) {
      p.swing = { shot: k, t: 0.28 }
      if (g.last === 1) p.windUp(k === 'smash' || g.p.y > 1.2 ? 'over' : 'under', 0.42)
    }
  if (I.pressed.d && g.last === 1 && p.cool <= 0) {
    const dx = g.land.x - p.x,
      dz = g.land.z - p.z,
      d = Math.hypot(dx, dz) || 1,
      j = Math.min(1.5, d)
    p.dive = { x: (dx / d) * j, z: (dz / d) * j }
    p.down = 0.85
    p.want = Math.atan2(dx, dz)
    p.do('dive', 0.85)
    p.swing = { shot: 'clear', t: 0.5 }
  }
}
const serve = (p: Player, kind: 'short' | 'long') => {
  const o = -p.side,
    tx = -Math.sign(p.x || 1) * rnd(0.5, 1.7),
    short = kind === 'short'
  g.p = { x: p.x + p.side * 0.1, y: 1.05, z: p.z - p.side * 0.42 }
  p.do('serve', 0.4)
  fire(
    p,
    solve(g.p, tx, o * (short ? rnd(2.25, 2.7) : rnd(5.3, 6.1)), short ? [18, 24, 31, 38, 46] : [54, 60, 66]),
    short ? 'drop' : 'clear',
  )
}
const point = (w: 0 | 1, why: TextKey) => {
  g.phase = 'point'
  g.t = 0
  g.score[w]++
  g.winner = w
  const me = w === 0,
    a = g.score[w],
    b = g.score[1 - w]
  g.gameOver = (a >= g.to && a - b >= 2) || a >= g.cap
  g.longest = Math.max(g.longest, g.rally)
  g.players[w].do('cheer', 1.3)
  g.players[1 - w].do('sad', 1.2)
  cheer(me ? 0.9 : 0.5)
  sound.cheer(clamp(g.rally / 14, 0.35, 1))
  if (!g.cfg.demo) {
    showScore()
    const long = g.rally >= 10
    hud.message(t(why), long ? `${num(g.rally)} ${t('rally')}` : t(me ? 'yourPt' : 'theirPt'), me)
  }
}
const update = (dt: number) => {
  if (!running) return
  if (g.freeze > 0) {
    g.freeze -= dt
    return
  }
  g.t += dt
  g.players.forEach((p) => {
    p.cool = Math.max(0, p.cool - dt)
    if (p.down > 0) {
      const f = Math.max(0, p.down - 0.55)
      p.x += p.dive.x * dt * (f > 0 ? 3.3 : 0)
      p.z += p.dive.z * dt * (f > 0 ? 3.3 : 0)
      p.down -= dt
      p.vx = p.vz = 0
    }
    if (g.phase === 'serve') {
      moveTo(p, p.startX, p.startZ, 3.4, dt)
    }
    if (p.skill === null) human(p, dt)
    else if (g.phase !== 'serve') ai(p, dt)
    if (p.down <= 0) p.want = p.side > 0 ? Math.PI - p.vx * 0.05 : p.vx * 0.05
    p.jump = Math.max(0, p.jump - dt)
    p.y = p.jump > 0 ? Math.sin((p.jump / 0.34) * Math.PI) * 0.42 : 0
    if (p.swing) {
      p.swing.t -= dt
      const hi = p.swing.shot === 'smash' && g.p.y > 2.4 && g.v.y < 0 && p.swing.t > 0.02
      if (g.phase === 'rally' && canReach(p) && !hi) {
        const k = p.swing.shot
        if (k === 'smash' && g.p.y > 1.85) p.jump = 0.3
        if (p.down <= 0) swingAnim(p, k)
        launch(p, k)
      } else if (p.swing.t <= 0) {
        p.swing = null
        if (p.down <= 0) {
          p.hitNow('over', 0.4)
          p.cool = 0.22
          if (g.phase === 'rally' && g.last === 1) hud.tip(t('early'), 700)
        }
      }
    }
    p.update(dt)
  })
  if (g.phase === 'serve') {
    const s = g.players[g.server]
    g.p = { x: s.x + s.side * 0.1, y: 1.05, z: s.z - s.side * 0.42 }
    if ((g.server === 1 || g.auto) && g.t > 1.25) serve(s, Math.random() < 0.4 ? 'short' : 'long')
  } else if (g.phase === 'rally') {
    g.flight += dt
    const z0 = g.p.z
    for (let i = 0; i < 4; i++) step(g.p, g.v, dt / 4)
    if (z0 * g.p.z <= 0 && z0 !== g.p.z && g.p.y < NET && Math.abs(g.p.x) < 3.1 && !g.inNet) {
      g.inNet = true
      g.p.z = Math.sign(z0) * 0.04
      g.v = { x: g.v.x * 0.1, y: -0.3, z: Math.sign(z0) * 0.35 }
      g.land = { x: g.p.x, z: g.p.z, t: 1 }
      g.players.forEach((p) => (p.plan = null))
    }
    if (g.p.y <= 0.03) {
      g.p.y = 0.03
      const inn = Math.abs(g.p.x) <= HW + 0.04 && Math.abs(g.p.z) <= HL + 0.04,
        side = g.p.z > 0 ? 0 : 1,
        h = g.last === 0 ? 0 : 1,
        other = h ? 0 : 1
      if (g.inNet || side === h) point(other, 'net')
      else point(inn ? h : other, inn ? 'inn' : 'out')
    }
  } else if (g.phase === 'point' && g.t > 1.9) {
    if (g.gameOver) {
      g.phase = 'over'
      if (g.cfg.demo) {
        g.score = [0, 0]
        g.gameOver = false
        toServe(0)
      } else
        finishMatch({
          win: g.winner === 0,
          line: `${num(g.score[0])} – ${num(g.score[1])}`,
          facts: [
            { label: t('smash'), value: g.smashes },
            { label: t('rally'), value: g.longest },
          ],
          bonus: g.score[0],
        })
    } else toServe(g.winner)
  }
  /* draw */
  const s = spot.shuttle,
    sp = Math.hypot(g.v.x, g.v.y, g.v.z)
  s.position.set(g.p.x, g.p.y, g.p.z)
  watch(g.p.x, g.p.z)
  if (g.phase === 'rally' && sp > 0.3)
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(g.v.x / sp, g.v.y / sp, g.v.z / sp))
  else s.rotation.set(0, 0, g.phase === 'serve' ? 0 : 1.4)
  const flying = g.phase === 'rally'
  spot.trail.push(g.p, flying && sp > 6)
  spot.landing.visible = flying && g.last === 1 && !g.inNet && !g.cfg.demo
  spot.closing.visible = spot.landing.visible
  if (spot.landing.visible) {
    const u = 1 + clamp(g.land.t - g.flight - 0.25, 0, 1.6) * 1.1
    spot.landing.position.set(g.land.x, 0.03, g.land.z)
    spot.closing.position.set(g.land.x, 0.03, g.land.z)
    spot.closing.scale.set(u, u, 1)
    // Green means: hit it now.
    spot.landing.material.color.copy(canReach(g.players[0]) ? RING_NOW : RING_WAIT)
  }
  spot.flash.material.opacity *= 1 - ease(dt, 13)
  if (spot.flash.material.opacity < 0.01) spot.flash.position.y = -5
  spot.shadow.visible = flying
  spot.shadow.position.set(g.p.x, 0.022, g.p.z)
}
/** Follows from behind your player, and rises with a high shuttle so you never lose it. */
const camera = (dt: number) => {
  const p = g.players[0],
    tall = stage.camera.aspect < 0.8,
    high = clamp(g.p.y - 2.8, 0, 5)
  setZoom(48, 40)
  look(
    [p.x * 0.5, (tall ? 5.4 : 4.5) + high * 0.26, (tall ? 9.4 : 7.6) + p.z * 0.74 + high * 0.32],
    [p.x * 0.38 + g.p.x * 0.1, (tall ? 0.2 : 0.5) + high * 0.2, p.z * 0.5 - 2.9],
    dt,
    4,
  )
}

export const badminton = {
  start,
  stop,
  update,
  camera,
  buttons: () => ['clear', 'smash', 'drop', 'dive'],
  state: () => (running ? g : null),
} satisfies Sport
