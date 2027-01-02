/**
 * Short bar football: 5 or 6 a side, small goals, and a keeper who may not use hands.
 * Team 0 is the human's. It attacks towards -z in both halves.
 */
import * as THREE from 'three'
import { hud } from '../game/hud'
import { input } from '../game/input'
import { clamp, dist2, ease, gauss, lerp, pick, rnd, TAU } from '../game/maths'
import type { Vec3 } from '../game/maths'
import { currentHero, nameOf, squadName } from '../game/roster'
import { finishMatch } from '../game/result'
import { buzz, sound } from '../game/sound'
import { num, t } from '../game/text'
import type { Look, MatchConfig, Sport } from '../game/types'
import { Batch, paintLines } from '../engine/batch'
import { ring, trail } from '../engine/markers'
import { Person } from '../engine/person'
import { smooth } from '../engine/smooth'
import { cheer, look, raw, setZoom, shake, showStreet, stage, watch } from '../engine/stage'
import { buildStreet, rowsOfPeople, teaPeople, walkers } from '../engine/street'
import { canvasTex, soil } from '../engine/textures'

/** Half pitch width and length, half goal width, goal height and gravity. */
const HX = 11,
  HZ = 17.5,
  GW = 1.35,
  GH = 1.25,
  G = 9.81
type Team = 0 | 1

class Footballer extends Person {
  team: Team
  /** Shirt place: 0 is the keeper. */
  no: number
  isHero: boolean
  /** Place in the formation, or null for the keeper. */
  slot: number[] | null
  speed: number
  /** Seconds until the ball may be touched again, left on the ground, and until the next decision. */
  cool = 0
  down = 0
  think = rnd(0.4)
  drift = 0
  slideX = 0
  slideZ = 0
  slideHit = false
  constructor(look: Look, team: Team, no: number, isHero: boolean, slot: number[] | null, speed: number) {
    super(spot.street.scene, look)
    this.team = team
    this.no = no
    this.isHero = isHero
    this.slot = slot
    this.speed = speed
    if (!slot) this.stance = 'field'
  }
  get isKeeper() {
    return this.slot === null
  }
}

type Shootout = {
  scored: [number, number]
  taken: [number, number]
  turn: Team
  keeper: Footballer
  kicker: Footballer
  shot: boolean
  done: boolean
  /** Where the kick goes, and where the bot keeper guesses. */
  x: number
  guess: number
}

type State = {
  cfg: MatchConfig
  size: number
  skill: number
  score: [number, number]
  /** Match clock and full length in seconds. */
  time: number
  total: number
  period: number
  extra: boolean
  extraEnd: number
  phase: 'wait' | 'play' | 'goal' | 'pen' | 'over'
  t: number
  /** Restarts: who takes it and how long to wait. */
  wait: number
  taker: Footballer
  players: Footballer[]
  /** The player under control, the one on the ball, the last to touch it, and the target of a pass. */
  me: Footballer
  owner: Footballer | null
  last: Footballer | null
  lastTeam: Team
  receiver: Footballer | null
  kickoffBy: Team
  /** Ball position and speed. */
  b: Vec3
  v: Vec3
  holdTime: number
  /** Shot power being built up, and stamina, both from 0 to 1. */
  charge: number
  stamina: number
  shots: number
  tackles: number
  pens: Shootout | null
}
let g!: State
let running = false
let spot!: ReturnType<typeof build>
let built = false

/** Tea stalls: x, z and the way they face. */
const TEA_LEFT = [-14.4, 2, 1.57] as const,
  TEA_RIGHT = [14.4, -4.6, -1.57] as const

const build = () => {
  const n = stage.low ? 0.55 : 0.9
  const street = buildStreet({
    shape: { kind: 'lane', halfX: HX + 1, halfZ: HZ + 1.5 },
    gap: 5.2,
    fog: 0.0125,
    poleH: 6,
    glow: 5,
    reach: 40,
    lamps: [
      { x: -HX - 1, z: -9, tx: 1, tz: -9 },
      { x: HX + 1, z: 9, tx: -2, tz: 4 },
      { x: HX + 1, z: -9, tx: -1, tz: -9 },
      { x: -HX - 1, z: 9, tx: 2, tz: 4 },
    ],
    lamp: 12,
    fill: 0.95,
    dirt: '#4a3d31',
    poles: [
      [-HX - 1.2, -9],
      [HX + 1.2, -9],
      [-HX - 1.2, 9],
      [HX + 1.2, 9],
    ],
    road: -23,
    traffic: [
      { from: [-30, -24.4], to: [30, -24.4] },
      { from: [30, -23], to: [-30, -23] },
    ],
    props: [
      ['tea', ...TEA_LEFT],
      ['tea', ...TEA_RIGHT],
      ['pitha', 13.6, 9.5, -1.57],
      ['rickshaw', 14.2, 13.5, -0.4],
      ['tree', -15.6, -22],
      ['tree', 15.4, -22.4],
      ['wall', -12.6, -15.4, -12.6, -1.6],
      ['wall', -12.6, 6, -12.6, 16],
      ['wall', 12.6, -15.4, 12.6, -8.2],
      ['wall', 12.6, -1, 12.6, 8],
      ['wall', -9, -20.3, -2.6, -20.3],
      ['wall', 2.6, -20.3, 9, -20.3],
      ['dog', -12, 4.4, 1],
    ],
    sign: { text: 'খেলে দেখো! শর্ট বার ফুটবল', back: '#8f1d32', front: '#ffe9c0', width: 10, x: 0, y: 4.2, z: -21.6 },
    art: [16.15, 2.3, 6.5, -1.57],
    people: [
      ...rowsOfPeople(
        [
          { from: [-12.55, -15], to: [-12.55, -2], facing: 1.57, sit: true, every: 1 },
          { from: [-13.6, -14], to: [-13.6, -4], facing: 1.57, every: 1.3 },
          { from: [-12.55, 6.4], to: [-12.55, 15.6], facing: 1.57, sit: true, every: 1.1 },
          { from: [12.55, -15], to: [12.55, -8.6], facing: -1.57, sit: true, every: 1 },
          { from: [13.6, -15], to: [13.6, -8.6], facing: -1.57, every: 1.4 },
          { from: [12.55, -0.6], to: [12.55, 7.6], facing: -1.57, sit: true, every: 1.1 },
          { from: [-8.6, -20.25], to: [-3, -20.25], facing: 0, sit: true, every: 0.9 },
          { from: [3, -20.25], to: [8.6, -20.25], facing: 0, sit: true, every: 0.9 },
          { from: [-9, -21.2], to: [9, -21.2], facing: 0, every: 1.1 },
        ],
        n,
      ),
      ...teaPeople(...TEA_LEFT),
      ...teaPeople(...TEA_RIGHT),
      ...walkers([
        [-14.9, -17, -14.9, 15],
        [15, -17, 15, 12],
        [-28, -25.6, 28, -25.6],
        [28, -22.3, -28, -22.3],
      ]),
    ],
  })
  const s = street.scene,
    b = new Batch()
  const dirt = soil('#8f7a5a', 1024, 1536, 0.7)
  dirt.wrapS = dirt.wrapT = THREE.RepeatWrapping
  dirt.repeat.set(2, 2)
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(HX * 2 + 1, HZ * 2 + 1),
    new THREE.MeshLambertMaterial({ map: dirt }),
  )
  pitch.rotation.x = -Math.PI / 2
  pitch.position.y = 0.004
  pitch.receiveShadow = true
  s.add(pitch)
  const ln = [
    [-HX, -HZ, HX, -HZ],
    [-HX, HZ, HX, HZ],
    [-HX, -HZ, -HX, HZ],
    [HX, -HZ, HX, HZ],
    [-HX, 0, HX, 0],
  ]
  ;[-1, 1].forEach((q) =>
    ln.push(
      [-3.4, q * HZ, -3.4, q * (HZ - 3.2)],
      [3.4, q * HZ, 3.4, q * (HZ - 3.2)],
      [-3.4, q * (HZ - 3.2), 3.4, q * (HZ - 3.2)],
    ),
  )
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU,
      c = ((i + 1) / 28) * TAU
    ln.push([Math.cos(a) * 2.4, Math.sin(a) * 2.4, Math.cos(c) * 2.4, Math.sin(c) * 2.4])
  }
  paintLines(b, ln, 0.07)
  ;[-1, 1].forEach((q) => {
    ;[-GW, GW].forEach((x) => b.cyl(0xf3ead6, 0.055, 0.055, GH, x, GH / 2, q * HZ))
    b.cyl(0xf3ead6, 0.055, 0.055, GW * 2 + 0.11, 0, GH, q * HZ, 0, 0, Math.PI / 2)
    ;[-GW, GW].forEach((x) => b.cyl(0xb9b19d, 0.025, 0.025, 1.5, x, GH / 2, q * (HZ + 0.42), 0, q * -0.62))
  })
  const m = b.mesh()
  m.castShadow = m.receiveShadow = true
  s.add(m)
  const nt = canvasTex(256, 128, (c, w, h) => {
    c.strokeStyle = 'rgba(240,232,210,.7)'
    for (let i = 0; i <= w; i += 11) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i, h)
      c.stroke()
      c.beginPath()
      c.moveTo(0, i)
      c.lineTo(w, i)
      c.stroke()
    }
  })
  ;[-1, 1].forEach((q) => {
    const o = new THREE.Mesh(
      new THREE.PlaneGeometry(GW * 2, 1.5),
      new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    )
    o.position.set(0, GH / 2, q * (HZ + 0.42))
    o.rotation.x = q * -0.62
    s.add(o)
  })
  const bt = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#fbf7ea'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#c8203f'
    for (let i = 0; i < 12; i++) {
      c.beginPath()
      c.arc((i % 4) * 64 + (((i / 4) | 0) % 2) * 32 + 16, ((i / 4) | 0) * 42 + 21, 11, 0, TAU)
      c.fill()
    }
  })
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 18, 14),
    new THREE.MeshLambertMaterial({ map: bt, emissive: raw(0x3a3630) }),
  )
  ball.castShadow = true
  s.add(smooth(ball))
  const aim = ring(s, 0x4cf08a, 0.22, 0.08)
  aim.rotation.x = 0
  return {
    street,
    ball,
    aim,
    me: ring(s, 0xf7c948, 0.48, 0.09),
    rival: ring(s, 0xe8304f, 0.4, 0.05),
    shadow: ring(s, 0x58c8ff, 0.4, 0.06),
    trail: trail(s, 0xfff2cf),
  }
}
/** Formations: [side to side, own goal (0) to far goal (1)]. */
const SLOT: Record<number, number[][]> = {
  5: [
    [-0.52, 0.27],
    [0.52, 0.27],
    [-0.3, 0.56],
    [0.34, 0.66],
  ],
  6: [
    [-0.55, 0.25],
    [0.55, 0.25],
    [0, 0.42],
    [-0.45, 0.62],
    [0.45, 0.66],
  ],
}
/** Which way a team attacks along z. */
const dir = (team: Team) => (team ? 1 : -1)
const start = (cfg: MatchConfig) => {
  if (!built) {
    spot = build()
    built = true
  }
  stop()
  showStreet(spot.street)
  const hero = currentHero('football'),
    skill = cfg.rival.lvl,
    players: Footballer[] = []
  for (const side of [0, 1] as const)
    for (let i = 0; i < cfg.side; i++) {
      const colour = side ? (cfg.rival.kit ?? 0x4d88c4) : hero.look.shirt,
        keeper = i === 0,
        isHero = !side && i === cfg.side - 1
      const look: Look = isHero
        ? hero.look
        : {
            shirt: keeper ? (side ? 0x3f4a52 : 0x4cb8a0) : colour,
            pants: side ? 0x24303a : 0xf4e3c0,
            skin: [0x9a6240, 0x7f4d30, 0xb07a52, 0x8a5636][(i + side) % 4],
            hair: 1,
            stripe: keeper ? 0 : side ? 0x24303a : 0xf7c948,
            shoe: 0x1c1c22,
            num: i + 1,
          }
      players.push(
        new Footballer(
          look,
          side,
          i,
          isHero,
          keeper ? null : SLOT[cfg.side][i - 1],
          4.7 + (side ? skill * 0.9 : isHero ? hero.speed * 0.2 : 0.35),
        ),
      )
    }
  const me = players[cfg.side - 1]
  g = {
    cfg,
    size: cfg.side,
    skill,
    score: [0, 0],
    time: 0,
    total: cfg.minutes * 60,
    period: 1,
    extra: false,
    extraEnd: 0,
    phase: 'wait',
    t: 0,
    wait: 1,
    taker: me,
    players,
    me,
    owner: null,
    last: null,
    lastTeam: 0,
    receiver: null,
    kickoffBy: 0,
    b: { x: 0, y: 0.15, z: 0 },
    v: { x: 0, y: 0, z: 0 },
    holdTime: 0,
    charge: 0,
    stamina: 1,
    shots: 0,
    tackles: 0,
    pens: null,
  }
  running = true
  scoreKey = ''
  kick(Math.random() < 0.5 ? 0 : 1)
}
const stop = () => {
  if (!running) return
  g.players.forEach((p) => p.remove())
  ;[spot.me, spot.rival, spot.shadow, spot.aim].forEach((r) => {
    r.visible = false
  })
  running = false
}
const hum = () => !g.cfg.demo,
  team = (side: Team) => g.players.filter((p) => p.team === side),
  other = (side: Team): Team => (side ? 0 : 1),
  stopB = () => {
    g.v = { x: 0, y: 0, z: 0 }
  }
/** What the scoreboard shows now, so it is redrawn only when that changes. */
let scoreKey = ''
const showScore = () => {
  if (!hum()) return
  const minute = Math.min(40, Math.floor((g.time / g.total) * 40)),
    left = g.extra ? Math.max(0, Math.ceil(g.extraEnd - g.time)) : 0
  const middle = g.pens
      ? `${num(g.pens.scored[0])}-${num(g.pens.scored[1])}`
      : g.extra
        ? `+${num(left)}s`
        : `${num(minute)}'`,
    key = `${middle}|${g.score}`
  if (key === scoreKey) return
  scoreKey = key
  hud.score({
    kind: 'versus',
    left: { name: nameOf(currentHero('football')), score: g.score[0] },
    right: { name: nameOf(g.cfg.rival), score: g.score[1] },
    middle,
  })
}
/** Where a player should stand when not busy. */
const home = (p: Footballer) => {
  if (!p.slot) return { x: clamp(g.b.x * 0.16, -1, 1), z: -dir(p.team) * (HZ - 0.55) }
  const s = dir(p.team),
    att = g.owner && g.owner.team === p.team ? 1 : 0,
    bz = (g.b.z * s) / HZ
  const d = clamp(p.slot[1] * 2 - 1 + bz * 0.52 + (att ? 0.16 : -0.12), -0.86, 0.84)
  return { x: clamp(p.slot[0] * HX * (att ? 1.25 : 0.85) + g.b.x * 0.28, -HX + 0.8, HX - 0.8), z: s * d * HZ }
}
const kick = (side: Team) => {
  g.owner = null
  g.b = { x: 0, y: 0.15, z: 0 }
  stopB()
  g.players.forEach((p) => {
    const s = dir(p.team)
    p.act = null
    p.down = 0
    if (!p.slot) {
      p.x = 0
      p.z = -s * (HZ - 0.5)
    } else {
      p.x = p.slot[0] * HX * 0.8
      p.z = -s * Math.max(3, (1 - p.slot[1]) * HZ * 0.75)
    }
    p.want = p.yaw = s > 0 ? 0 : Math.PI
  })
  const a = team(side)[g.size - 1]
  a.x = 0
  a.z = -dir(side) * 0.5
  g.phase = 'wait'
  g.t = 0
  g.taker = a
  g.wait = 1
  if (side === 0) g.me = a
  showScore()
}
const restart = (side: Team, x: number, z: number, why: 'goalkick' | 'corner' | 'kickin' | 'foul') => {
  if (hum()) hud.tip(t(why), 1100)
  sound.whistle(1)
  g.owner = null
  stopB()
  g.b = { x, y: 0.15, z }
  const c = team(side)
    .filter((p) => (why === 'goalkick' ? p.isKeeper : !p.isKeeper))
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]
  g.taker = c
  g.phase = 'wait'
  g.t = 0
  g.wait = 0.9
  g.lastTeam = side
}
const take = (p: Footballer) => {
  if (g.owner === p) return
  g.owner = p
  g.last = p
  g.lastTeam = p.team
  g.holdTime = 0
  p.think = p.team ? rnd(0.12, 0.4) : rnd(0.2, 0.4)
  if (p.team === 0) {
    g.me = p
  }
  if (hum()) hud.buttons(football.buttons())
}
const free = (p: Footballer, vx: number, vy: number, vz: number, pw: number) => {
  g.owner = null
  g.v = { x: vx, y: vy, z: vz }
  g.b.y = Math.max(0.16, g.b.y)
  p.cool = 0.38
  g.last = p
  g.lastTeam = p.team
  p.do('kick', 0.42)
  sound.kick(pw)
  if (hum()) hud.buttons(football.buttons())
}
/** Distance to the nearest opponent. */
const press = (p: Footballer) => {
  let m = 9
  g.players.forEach((o) => {
    if (o.team !== p.team) m = Math.min(m, dist2(o, p))
  })
  return m
}
/** Passes to the best placed team-mate, or to the one in direction dx, dz. */
const pass = (p: Footballer, lob: boolean, dx?: number, dz = 0) => {
  let best: Footballer | null = null,
    bs = -1e9
  const s = dir(p.team)
  for (const o of team(p.team)) {
    if (o === p || (o.isKeeper && !lob && dx === undefined)) continue
    const d = dist2(o, p)
    if (d < 1.5) continue
    const ux = (o.x - p.x) / d,
      uz = (o.z - p.z) / d
    let sc = dx !== undefined ? (ux * dx + uz * dz) * 9 - d * 0.16 : uz * s * 4.5 - Math.abs(d - 7) * 0.3
    g.players.forEach((e) => {
      if (e.team === p.team) return
      const u = clamp((e.x - p.x) * ux + (e.z - p.z) * uz, 0, d),
        off = Math.hypot(p.x + ux * u - e.x, p.z + uz * u - e.z)
      if (off < 1.3 && !lob) sc -= (1.3 - off) * 3.4
      if (dist2(e, o) < 1.6) sc -= 1.6
    })
    if (o.isKeeper) sc -= 5
    if (sc > bs) {
      bs = sc
      best = o
    }
  }
  if (!best) return false
  const d0 = dist2(best, p),
    T = lob ? 0.55 + d0 * 0.045 : d0 / 12,
    tx = best.x + best.vx * T * 0.75,
    tz = best.z + best.vz * T * 0.75,
    d = Math.hypot(tx - p.x, tz - p.z) || 1,
    ctl = p.isHero ? currentHero('football').control : 3,
    er = gauss() * (0.09 - ctl * 0.012) * (p.team && hum() ? 1.5 - g.skill * 0.8 : 1),
    c = Math.cos(er),
    n = Math.sin(er),
    ux = (tx - p.x) / d,
    uz = (tz - p.z) / d,
    sp = lob ? d / T : 6.4 + d * 0.62
  p.want = Math.atan2(ux, uz)
  free(p, (ux * c - uz * n) * sp, lob ? ((G * T) / 2) * 0.92 : 0.3, (uz * c + ux * n) * sp, 0.35)
  g.receiver = best
  if (p.team === 0) g.me = best
  return true
}
/** pw is power from 0 to 1; ax picks a side of the goal. */
const shoot = (p: Footballer, pw: number, ax?: number) => {
  const s = dir(p.team),
    gz = s * HZ,
    d = Math.hypot(p.x, gz - p.z),
    w = p.isHero ? currentHero('football').power : 3,
    sp = 11 + pw * 8.5 + w * 0.55,
    near = press(p),
    ctl = p.isHero ? currentHero('football').control : p.team ? 1.5 + g.skill * 3 : 3
  const er = (0.09 + d * 0.035 + (near < 1.2 ? 0.22 : 0)) * (1.3 - ctl * 0.14) * (0.75 + pw * 0.5),
    tx = (ax === undefined ? pick([-0.85, 0.85]) : ax * 0.98) + gauss() * er * 2.2,
    T = d / sp,
    ty = clamp(0.3 + pw * 0.55 + gauss() * er * 0.8, 0.16, 2.4)
  const ux = tx - p.x,
    uz = gz - p.z,
    l = Math.hypot(ux, uz)
  p.want = Math.atan2(ux, uz)
  free(p, (ux / l) * sp, (ty - 0.16 + (G * T * T) / 2) / T, (uz / l) * sp, 0.5 + pw / 2)
  g.receiver = null
  if (p.team === 0) g.shots++
  if (hum() && pw > 0.7) shake(0.05)
  cheer(0.35)
}
const goTo = (p: Footballer, x: number, z: number, sp: number, dt: number, noTurn = false) => {
  const dx = x - p.x,
    dz = z - p.z,
    d = Math.hypot(dx, dz),
    v = d < 0.06 ? 0 : Math.min(sp, d * 6),
    a = ease(dt, 9)
  p.vx = lerp(p.vx, d ? (dx / d) * v : 0, a)
  p.vz = lerp(p.vz, d ? (dz / d) * v : 0, a)
  p.x += p.vx * dt
  p.z += p.vz * dt
  if (v > 0.6 && !noTurn) p.want = Math.atan2(dx, dz)
  return d
}
const slide = (p: Footballer) => {
  p.do('slide', 0.8)
  p.down = 0.8
  const a = p.want === undefined ? p.yaw : p.want
  p.slideX = Math.sin(a) * 7.2
  p.slideZ = Math.cos(a) * 7.2
  p.slideHit = false
}
const steal = (p: Footballer, o: Footballer) => {
  g.owner = null
  take(p)
  o.cool = 0.7
  if (p.team === 0) g.tackles++
  sound.kick(0.3)
}
/** A bot with the ball: dribble, pass or shoot. */
const ownerAI = (p: Footballer, dt: number) => {
  const s = dir(p.team),
    gz = s * HZ,
    d = Math.hypot(p.x, gz - p.z),
    n = press(p),
    L = p.team && hum() ? g.skill : 0.6
  p.think -= dt
  g.holdTime += dt
  if (p.isKeeper) {
    if (g.holdTime > 0.7) {
      g.b.y = 0.2
      if (!pass(p, Math.random() < 0.5)) shoot(p, 0.6)
    }
    p.vx = p.vz = 0
    return
  }
  if (p.think <= 0) {
    p.think = rnd(0.18, 0.42) + (1 - L) * 0.3
    const rng = 5.5 + L * 4.5
    if (d < rng && Math.random() < 0.3 + L * 0.45) {
      shoot(p, clamp(d / 11, 0.25, 0.9))
      return
    }
    if ((n < 1.7 && Math.random() < 0.35 + L * 0.45) || (g.holdTime > 2.6 && Math.random() < 0.5)) {
      if (pass(p, Math.random() < 0.14)) return
    }
    p.drift = gauss() * 4
  }
  let tx = p.x * (d < 9 ? 0.4 : 0.9) + p.drift,
    tz = p.z + s * 5
  let e: Footballer | null = null,
    m = 2.6
  for (const o of g.players) {
    if (o.team !== p.team && (o.z - p.z) * s > -0.4) {
      const q = dist2(o, p)
      if (q < m) {
        m = q
        e = o
      }
    }
  }
  if (e) tx += Math.sign(p.x - e.x || 1) * 4
  if (d < 3) tz = gz - s * 1
  goTo(p, clamp(tx, -HX + 0.7, HX - 0.7), clamp(tz, -HZ + 0.8, HZ - 0.8), p.speed * (0.78 + L * 0.1), dt)
}
/** A bot without the ball: chase, mark, or guard the goal. */
const offAI = (p: Footballer, dt: number) => {
  const b = g.b,
    h = home(p),
    L = p.team && hum() ? g.skill : 0.6,
    o = g.owner
  if (p.isKeeper) {
    const s = -dir(p.team),
      out = !o && Math.hypot(b.x, b.z - s * HZ) < 3.4 && Math.hypot(g.v.x, g.v.z) < 5
    if (out) goTo(p, b.x, b.z, 4.8, dt)
    else {
      let tx = clamp(b.x * 0.3, -GW * 0.8, GW * 0.8)
      if (!o && g.v.z * s > 4) {
        const T = (s * (HZ - 0.5) - b.z) / g.v.z
        if (T > 0 && T < 1.4) tx = clamp(b.x + g.v.x * T, -GW, GW)
      }
      goTo(
        p,
        tx,
        s * (HZ - 0.5 - clamp((6 - Math.hypot(b.x, b.z - s * HZ)) * 0.12, 0, 0.5)),
        2.5 + (p.team && hum() ? L * 1.7 : 1.1),
        dt,
        true,
      )
      p.want = Math.atan2(b.x - p.x, b.z - p.z)
    }
    return
  }
  const mates = team(p.team)
      .filter((q) => !q.isKeeper && q.down <= 0 && !(hum() && q === g.me && p !== q))
      .sort((a, c) => dist2(a, b) - dist2(c, b)),
    chaser = mates[0] === p
  if (o && o.team !== p.team && chaser) {
    const s = -dir(p.team)
    goTo(p, b.x + o.vx * 0.15, b.z + s * 0.25, p.speed * (0.84 + L * 0.14), dt)
    if (dist2(p, o) < 1.05 && p.cool <= 0) {
      p.cool = rnd(0.3, 0.6)
      if (Math.random() < (p.team ? 0.16 + L * 0.3 : 0.2)) steal(p, o)
    }
  } else if (!o && (chaser || g.receiver === p)) {
    const T = clamp(dist2(p, b) / 8, 0, 0.8)
    goTo(p, b.x + g.v.x * T, b.z + g.v.z * T, p.speed, dt)
  } else goTo(p, h.x, h.z, p.speed * 0.82, dt)
}
const human = (p: Footballer, dt: number) => {
  const I = input,
    m = Math.hypot(I.x, I.y),
    has = g.owner === p,
    sp = I.held.d && g.stamina > 0.04 && m > 0.2
  g.stamina = clamp(g.stamina + dt * (sp ? -0.24 : 0.15), 0, 1)
  const v = p.speed * (has ? 0.9 : 1) * (sp ? 1.32 : 1),
    // Sharp without the ball, a wider turn with it or at full sprint.
    a = ease(dt, has ? (sp ? 5.5 : 7.5) : sp ? 7 : 10)
  p.vx = lerp(p.vx, I.x * v, a)
  p.vz = lerp(p.vz, -I.y * v, a)
  p.x += p.vx * dt
  p.z += p.vz * dt
  if (m > 0.2) p.want = Math.atan2(I.x, -I.y)
  if (has) {
    const dx = m > 0.3 ? I.x / m : undefined,
      dz = m > 0.3 ? -I.y / m : undefined
    g.holdTime += dt
    if (I.pressed.a) {
      pass(p, false, dx, dz)
      return
    }
    if (I.pressed.c) {
      pass(p, true, dx, dz)
      return
    }
    if (I.held.b) {
      g.charge = Math.min(1, g.charge + dt / 0.6)
      hud.meter(g.charge, true)
    }
    if (I.released.b && g.charge > 0) {
      const c = g.charge
      g.charge = 0
      hud.hideMeter()
      shoot(p, c, Math.abs(I.x) > 0.25 ? Math.sign(I.x) * 0.85 : undefined)
    }
  } else {
    if (g.charge) {
      g.charge = 0
      hud.hideMeter()
    }
    if (I.pressed.a) {
      const l = team(0)
        .filter((q) => q !== p && !q.isKeeper)
        .sort((a, b) => dist2(a, g.b) - dist2(b, g.b))
      g.me = l[0]
    }
    if (I.pressed.b && p.cool <= 0) slide(p)
    const o = g.owner
    if (o && o.team === 1 && dist2(p, o) < (I.held.c ? 1.15 : 0.85) && p.cool <= 0) {
      p.cool = 0.4
      if (Math.random() < (I.held.c ? 0.5 : 0.24)) steal(p, o)
    }
    if (I.held.c && (!o || o.team === 1)) {
      goTo(p, g.b.x, g.b.z, p.speed * 1.05, dt)
    }
    if (!o && m < 0.2 && g.receiver === p) goTo(p, g.b.x + g.v.x * 0.2, g.b.z + g.v.z * 0.2, p.speed, dt)
  }
}
const goal = (side: Team) => {
  g.score[side]++
  g.phase = 'goal'
  g.t = 0
  g.kickoffBy = other(side)
  g.owner = null
  sound.cheer(1)
  sound.whistle(2)
  cheer(1)
  team(side).forEach((p) => p.do('cheer', 2))
  team(other(side)).forEach((p) => p.do('sad', 1.8))
  g.charge = 0
  if (hum()) {
    hud.hideMeter()
    const w = g.last && g.last.team === side ? g.last : null,
      who = w
        ? (w.isHero ? nameOf(currentHero('football')) : squadName(side, w.no, side ? g.cfg.rival.no : 0)) + ' · '
        : ''
    hud.message(t('goal'), `${who}${num(g.score[0])} – ${num(g.score[1])}`, side === 0)
    buzz(80)
  }
  showScore()
}
const end = () => {
  const w = g.pens ? g.pens.scored : g.score
  g.phase = 'over'
  finishMatch({
    win: w[0] > w[1],
    draw: false,
    line: `${num(g.score[0])} – ${num(g.score[1])}${g.pens ? ` (${num(g.pens.scored[0])} – ${num(g.pens.scored[1])})` : ''}`,
    facts: [
      { label: t('shoot'), value: g.shots },
      { label: t('tackle'), value: g.tackles },
    ],
    bonus: Math.min(40, g.score[0] * 10),
  })
}
const periodEnd = () => {
  sound.whistle(3)
  if (g.cfg.demo) {
    g.time = 0
    g.score = [0, 0]
    g.period = 1
    kick(0)
    return
  }
  if (g.period === 1) {
    g.period = 2
    hud.message(t('half'), `${num(g.score[0])} – ${num(g.score[1])}`, true)
    kick(1)
    g.wait = 2.2
    return
  }
  if (g.score[0] !== g.score[1]) {
    end()
    return
  }
  if (!g.extra) {
    g.extra = true
    g.period = 3
    g.extraEnd = g.time + (g.cfg.minutes === 5 ? 60 : 120)
    hud.message(t('extra'), '', true)
    kick(0)
    g.wait = 2.2
    return
  }
  {
    const p = g.players[0]
    g.pens = { scored: [0, 0], taken: [0, 0], turn: 0, keeper: p, kicker: p, shot: false, done: false, x: 0, guess: 0 }
  }
  hud.message(t('pens'), '', true)
  penNext(true)
}
/* tie-breaker: three each, then sudden death; all kicks at the far bar */
const penNext = (first = false) => {
  const q = g.pens
  if (!q) return
  const [a, b] = q.scored,
    [n, m] = q.taken,
    r = 3
  if (!first) {
    q.turn = other(q.turn)
    if (
      n <= r && m <= r
        ? a > b + Math.max(0, r - m) || b > a + Math.max(0, r - n) || (n === r && m === r && a !== b)
        : n === m && a !== b
    ) {
      end()
      return
    }
  }
  g.phase = 'pen'
  g.t = 0
  q.shot = false
  q.x = 0
  q.done = false
  g.owner = null
  stopB()
  g.b = { x: 0, y: 0.15, z: -HZ + 7 }
  g.players.forEach((p, i) => {
    p.vx = p.vz = 0
    p.act = null
    p.x = -7 + i * 1.35
    p.z = 1.5
    p.want = Math.PI
    p.down = 0
  })
  q.keeper = team(other(q.turn))[0]
  q.kicker = team(q.turn)[g.size - 1 - (q.taken[q.turn] % (g.size - 1))]
  q.keeper.x = 0
  q.keeper.z = -HZ + 0.3
  q.keeper.want = 0
  q.kicker.x = 0.15
  q.kicker.z = -HZ + 8.3
  showScore()
  hud.buttons(football.buttons())
  hud.tip(t(q.turn ? 'penSave' : 'penAim'), 2600)
}
const penStep = (dt: number) => {
  const q = g.pens
  if (!q) return
  const I = input,
    k = q.keeper
  if (q.turn === 1) {
    k.vx = I.x * 3.4
    k.x = clamp(k.x + k.vx * dt, -GW - 0.2, GW + 0.2)
  }
  if (!q.shot) {
    q.x = Math.sin(g.t * 2.7) * 1.75
    const go = q.turn === 0 ? g.t > 0.5 && (I.pressed.b || I.pressed.a || I.pressed.c || I.pressed.d) : g.t > 1.9
    if (go) {
      if (q.turn === 1) q.x = rnd(-1.15, 1.15) + gauss() * (1 - g.skill) * 0.7
      q.shot = true
      g.t = 0
      q.kicker.do('kick', 0.42)
      q.kicker.z -= 0.8
      q.guess = Math.random() < 0.3 + g.skill * 0.3 ? q.x : rnd(-1, 1)
      sound.kick(0.8)
    }
    return
  }
  if (!q.done) {
    const u = Math.min(1, g.t / 0.5)
    g.b = { x: q.x * u, y: 0.15 + 0.35 * u, z: lerp(-HZ + 7, -HZ, u) }
    if (q.turn === 0) {
      const d = clamp(q.guess - k.x, -1, 1) * 3.2
      k.vx = d
      k.x += d * dt
    }
    if (u >= 1) {
      q.done = true
      g.t = 0
      const inn = Math.abs(q.x) < GW - 0.06,
        sv = inn && Math.abs(k.x - q.x) < 0.5
      q.taken[q.turn]++
      const ok = inn && !sv
      if (ok) {
        q.scored[q.turn]++
        g.v = { x: 0, y: 0, z: -2 }
      } else g.v = sv ? { x: rnd(-2, 2), y: 2, z: 5 } : { x: q.x, y: 1, z: -8 }
      hud.message(t(ok ? 'goal' : sv ? 'saved' : 'missed'), '', ok === (q.turn === 0))
      if (ok) sound.cheer(0.9)
      else sound.ooh()
      cheer(0.9)
      showScore()
    }
    return
  }
  k.vx = 0
  ball(dt, true)
  if (g.t > 1.7) penNext()
}
/** Moves the loose ball: gravity, bounce, rolling and the goal frame. */
const ball = (dt: number, dead = false) => {
  const b = g.b,
    v = g.v
  v.y -= G * dt
  b.x += v.x * dt
  b.y += v.y * dt
  b.z += v.z * dt
  if (b.y < 0.15) {
    b.y = 0.15
    if (v.y < -1) {
      sound.bounce(-v.y)
      v.y *= -0.55
    } else v.y = 0
    const s = Math.hypot(v.x, v.z),
      k = Math.max(0, s - 3.3 * dt) / (s || 1)
    v.x *= k
    v.z *= k
  }
  if (dead) return
  if (Math.abs(b.z) > HZ && Math.abs(b.z - v.z * dt) <= HZ) {
    const near = (Math.abs(Math.abs(b.x) - GW) < 0.13 && b.y < GH) || (Math.abs(b.x) < GW && Math.abs(b.y - GH) < 0.12)
    if (near) {
      b.z = Math.sign(b.z) * (HZ - 0.05)
      v.z *= -0.6
      v.x += gauss() * 2
      sound.bar()
      cheer(0.6)
      if (hum()) hud.tip(t('post'), 900)
    }
  }
}
const update = (dt: number) => {
  if (!running) return
  g.t += dt
  g.players.forEach((p) => {
    p.cool = Math.max(0, p.cool - dt)
  })
  if (g.phase === 'pen') penStep(dt)
  else if (g.phase === 'wait') {
    const c = g.taker,
      b = g.b,
      s = dir(c.team)
    g.players.forEach((p) => {
      if (p === c) {
        goTo(p, b.x - Math.sign(b.x) * (Math.abs(b.x) > HX - 0.5 ? -0.2 : 0), b.z - s * 0.35, 7.5, dt)
        return
      }
      const h = home(p)
      goTo(p, h.x, h.z, 5, dt)
      if (p.team !== c.team && dist2(p, b) < 2.6) {
        const d = dist2(p, b) || 1
        p.x += ((p.x - b.x) / d) * dt * 6
        p.z += ((p.z - b.z) / d) * dt * 6
      }
    })
    if ((g.t > g.wait && dist2(c, b) < 1) || g.t > g.wait + 2.5) {
      c.x = clamp(c.x, -HX, HX)
      g.phase = 'play'
      g.owner = null
      take(c)
      g.b.x = clamp(b.x, -HX + 0.2, HX - 0.2)
    }
  } else if (g.phase === 'goal') {
    ball(dt, true)
    if (Math.abs(g.b.z) > HZ + 0.5) {
      g.b.z = Math.sign(g.b.z) * (HZ + 0.5)
      g.v.z = g.v.x = 0
    }
    g.players.forEach((p) => {
      p.vx = p.vz = 0
    })
    if (g.t > 2.4) {
      if (g.extra && hum() && g.time > g.extraEnd) periodEnd()
      else kick(g.kickoffBy)
    }
  } else if (g.phase === 'play') {
    g.time += dt
    g.players.forEach((p) => {
      if (p.down > 0) {
        p.down -= dt
        const f = p.down > 0.35 ? 1 : 0
        p.vx = p.slideX * f
        p.vz = p.slideZ * f
        p.x += p.vx * dt
        p.z += p.vz * dt
        const o = g.owner
        if (f && !p.slideHit && o && o.team !== p.team) {
          if (Math.hypot(g.b.x - p.x, g.b.z - p.z) < 0.95) {
            p.slideHit = true
            g.owner = null
            g.last = p
            g.lastTeam = p.team
            g.v = { x: p.vx * 0.7 + rnd(-1, 1), y: 1, z: p.vz * 0.7 }
            o.cool = 0.6
            if (p.team === 0) g.tackles++
            sound.kick(0.5)
            if (hum()) hud.buttons(football.buttons())
          } else if (dist2(p, o) < 0.55) {
            p.slideHit = true
            restart(o.team, o.x, o.z, 'foul')
          }
        }
        return
      }
      if (g.phase !== 'play') return
      if (hum() && p === g.me) human(p, dt)
      else if (g.owner === p) ownerAI(p, dt)
      else offAI(p, dt)
      p.x = clamp(p.x, -HX - 0.6, HX + 0.6)
      p.z = clamp(p.z, -HZ - 0.3, HZ + 0.3)
    })
    for (let i = 0; i < g.players.length; i++)
      for (let j = i + 1; j < g.players.length; j++) {
        const a = g.players[i],
          c = g.players[j],
          d = dist2(a, c)
        if (d < 0.55 && d > 0) {
          const q = (0.55 - d) / 2 / d
          a.x += (a.x - c.x) * q
          a.z += (a.z - c.z) * q
          c.x -= (a.x - c.x) * q
          c.z -= (a.z - c.z) * q
        }
      }
    const o = g.owner
    if (o && g.phase === 'play') {
      const a = o.want === undefined ? o.yaw : o.want,
        k = ease(dt, 16)
      g.b.x = lerp(g.b.x, o.x + Math.sin(a) * 0.5, k)
      g.b.z = lerp(g.b.z, o.z + Math.cos(a) * 0.5, k)
      g.b.y = 0.15
      g.v = { x: o.vx, y: 0, z: o.vz }
    } else if (g.phase === 'play') {
      ball(dt)
      const s = Math.hypot(g.v.x, g.v.z)
      for (const p of g.players) {
        if (p.cool > 0 || p.down > 0) continue
        const d = Math.hypot(g.b.x - p.x, g.b.z - p.z)
        if (p.isKeeper ? d < 0.62 && g.b.y < 1.5 : d < 0.58 && g.b.y < 1.1) {
          const foe = g.last && g.last.team !== p.team
          if (p.isKeeper && s > 7.5 && foe) {
            p.cool = 0.35
            const hold = Math.random() < 0.35
            if (hum()) hud.tip(t('saved'), 900)
            cheer(0.6)
            if (hold) {
              take(p)
              break
            }
            g.v.z *= -0.4
            g.v.x = g.v.x * 0.5 + rnd(-4, 4)
            g.v.y = rnd(1, 3)
            g.last = p
            g.lastTeam = p.team
            sound.kick(0.5)
            break
          }
          if (!p.isKeeper && s > 13 && foe) {
            p.cool = 0.3
            g.v.x = g.v.x * 0.3 + rnd(-3, 3)
            g.v.z *= -0.25
            g.v.y = 2
            g.last = p
            g.lastTeam = p.team
            break
          }
          take(p)
          break
        }
      }
    }
    if (g.phase === 'play') {
      const b = g.b
      if (Math.abs(b.z) > HZ + 0.05) {
        const e = Math.sign(b.z),
          def: Team = e > 0 ? 0 : 1
        if (Math.abs(b.x) < GW && b.y < GH) goal(other(def))
        else if (g.lastTeam === def) restart(other(def), Math.sign(b.x || 1) * (HX - 0.2), e * (HZ - 0.2), 'corner')
        else restart(def, clamp(b.x, -2, 2), e * (HZ - 1.4), 'goalkick')
      } else if (Math.abs(b.x) > HX + 0.1)
        restart(other(g.lastTeam), Math.sign(b.x) * (HX - 0.05), clamp(b.z, -HZ + 0.5, HZ - 0.5), 'kickin')
    }
    if (g.phase === 'play') {
      const lim = g.extra ? g.extraEnd : g.period === 1 ? g.total / 2 : g.total
      if (g.time >= lim) periodEnd()
    }
    showScore()
    if (hum()) hud.stamina(g.stamina)
  }
  if (!running) return
  const penHide = g.phase === 'pen'
  g.players.forEach((p) => p.update(dt))
  const b = g.b,
    m = spot.ball
  m.position.set(b.x, b.y, b.z)
  watch(b.x, b.z)
  m.rotation.x += g.v.z * dt * 5
  m.rotation.z -= g.v.x * dt * 5
  spot.trail.push(b, !g.owner && Math.hypot(g.v.x, g.v.z) > 11)
  spot.me.visible = hum() && !penHide
  if (spot.me.visible) spot.me.position.set(g.me.x, 0.03, g.me.z)
  spot.rival.visible = hum() && g.owner?.team === 1 && !penHide
  if (g.owner) spot.rival.position.set(g.owner.x, 0.03, g.owner.z)
  spot.shadow.visible = hum() && !g.owner && b.y > 0.7 && !penHide
  spot.shadow.position.set(b.x, 0.03, b.z)
  spot.aim.visible = !!g.pens && penHide && g.pens.turn === 0 && !g.pens.shot
  if (g.pens) spot.aim.position.set(g.pens.x, 0.55, -HZ + 0.05)
}
const camera = (dt: number) => {
  const tall = stage.camera.aspect < 0.8,
    b = g.b
  if (g.phase === 'pen') {
    setZoom(40, 28)
    look([1.9, 3.5, -HZ + 13], [0, 0.5, -HZ], dt, 5)
    return
  }
  setZoom(44, 40)
  look(
    [b.x * 0.6, tall ? 12 : 7.6, clamp(b.z, -13, 13) + (tall ? 10.8 : 10.6)],
    [b.x * 0.75, 0.3, clamp(b.z, -14, 13) - (tall ? 0.6 : 2.4)],
    dt,
    3.6,
  )
}
const buttons = () =>
  !running || g.cfg.demo
    ? []
    : g.phase === 'pen'
      ? g.pens?.turn === 0
        ? ['', 'shoot', '', '']
        : []
      : g.owner && g.owner.team === 0
        ? ['pass', 'shoot', 'lob', 'sprint']
        : ['swap', 'tackle', 'press', 'sprint']

export const football = { start, stop, update, camera, buttons, state: () => (running ? g : null) } satisfies Sport
