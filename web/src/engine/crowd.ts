/**
 * The people around the ground: watching, clapping, filming, drinking tea or walking past.
 * Every body part is one instanced mesh, so a hundred people cost about fifteen draw calls.
 */
import * as THREE from 'three'
import { clamp, ease, lerp, pick, rnd, TAU } from '../game/maths'
import { Batch, vec } from './batch'
import { stage } from './stage'
import { canvasTex } from './textures'

/** tea: has a cup. seller: pours tea. walk and ride: go up and down a path. */
type Job = 'watch' | 'tea' | 'seller' | 'walk' | 'ride'
export type Spectator = {
  x: number
  z: number
  /** Which way they look: 0 is towards +z. */
  facing: number
  /** Height of the ground they stand on, or of the seat they sit on. */
  height: number
  sit: boolean
  job?: Job
  /** Where a walker turns round. */
  to?: [x: number, z: number]
}

/** Angles of one person. s: shoulder, z: arm out to the side, e: elbow, t: thigh, k: knee; r and l are the sides. */
const REST = {
  hip: 0.9,
  lean: 0.05,
  twist: 0,
  sr: 0.05,
  zr: -0.12,
  er: -0.2,
  sl: 0.05,
  zl: 0.12,
  el: -0.2,
  tr: 0,
  kr: 0.05,
  tl: 0,
  kl: 0.05,
  look: 0,
  nod: 0,
}
type Pose = typeof REST
const JOINTS = Object.keys(REST) as (keyof Pose)[]

type Gesture = 'easy' | 'crossed' | 'pockets' | 'hips' | 'phone' | 'point' | 'clap' | 'chat' | 'knees' | 'chin'
const STANDING: Gesture[] = [
  'easy',
  'crossed',
  'crossed',
  'pockets',
  'pockets',
  'hips',
  'phone',
  'point',
  'clap',
  'chat',
]
const SITTING: Gesture[] = ['knees', 'knees', 'chin', 'crossed', 'phone', 'clap', 'point', 'chat']

type Someone = Spectator & {
  job: Job
  size: number
  phase: number
  /** How readily they cheer, and whether they jump or clap. */
  lively: number
  jumps: boolean
  gesture: Gesture
  until: number
  now: Pose
  speed: number
  /** Where a walker is on the path, from 0 to 1, and which way they are going. */
  along: number
  way: 1 | -1
}

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)
const local = new THREE.Matrix4()
const euler = new THREE.Euler()
const joint = (out: THREE.Matrix4, parent: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  local.makeRotationFromEuler(euler.set(rx, ry, rz, 'YXZ')).setPosition(x, y, z)
  return out.multiplyMatrices(parent, local)
}
const matrix = () => new THREE.Matrix4()
const M = { root: matrix(), hip: matrix(), torso: matrix(), head: matrix(), a: matrix(), b: matrix(), c: matrix() }

const WHITE = 0xffffff
const shapes = () => {
  const limb = (top: number, bottom: number, length: number) =>
    new Batch().cyl(WHITE, top, bottom, length, 0, -length / 2, 0, 0, 0, 0, 6).ball(WHITE, top, 0, 0, 0, undefined, 6)
  const flat = vec(1, 1, 0.68)
  return {
    torso: new Batch()
      .add(new THREE.CylinderGeometry(0.225, 0.185, 0.58, 10), WHITE, 0, 0.24, 0, 0, 0, 0, flat)
      .ball(WHITE, 0.225, 0, 0.52, 0, vec(1, 0.36, 0.68)),
    upper: limb(0.066, 0.055, 0.28),
    lower: limb(0.052, 0.043, 0.24),
    hand: new Batch().ball(WHITE, 0.048, 0, -0.27, 0, undefined, 5),
    thigh: limb(0.092, 0.07, 0.4),
    shin: limb(0.066, 0.05, 0.4),
    shoe: new Batch().box(WHITE, 0.09, 0.07, 0.23, 0, -0.41, 0.05),
    // Black eyes stay black whatever the skin colour, because colours are multiplied.
    head: new Batch()
      .cyl(WHITE, 0.055, 0.06, 0.1, 0, 0.04, 0)
      .ball(WHITE, 0.125, 0, 0.16, 0, vec(0.92, 1.1, 1))
      .ball(WHITE, 0.02, 0, 0.15, 0.125, undefined, 4)
      .ball(0x0a0808, 0.016, 0.045, 0.185, 0.112, undefined, 4)
      .ball(0x0a0808, 0.016, -0.045, 0.185, 0.112, undefined, 4),
    hair: new Batch().add(new THREE.SphereGeometry(0.137, 10, 7, 0, TAU, 0, 1.7), WHITE, 0, 0.185, -0.014, 0, -0.42),
    cap: new Batch()
      .add(new THREE.SphereGeometry(0.146, 10, 6, 0, TAU, 0, 1.6), WHITE, 0, 0.19, -0.005, 0, -0.2)
      .add(new THREE.TorusGeometry(0.137, 0.02, 5, 14), WHITE, 0, 0.2, -0.005, 0, Math.PI / 2 - 0.2),
    muffler: new Batch()
      .add(new THREE.TorusGeometry(0.095, 0.048, 6, 12), WHITE, 0, 0.59, 0, 0, Math.PI / 2)
      .box(WHITE, 0.09, 0.3, 0.03, 0.06, 0.43, 0.15, 0, -0.12),
    lungi: new Batch().add(new THREE.CylinderGeometry(0.175, 0.24, 0.72, 12), WHITE, 0, -0.36, 0),
    cup: new Batch().cyl(0xf0b060, 0.034, 0.026, 0.085, 0, -0.3, 0.05),
    phone: new Batch()
      .box(0x101418, 0.075, 0.15, 0.012, 0, -0.33, 0.03)
      .box(0x9fd4ff, 0.066, 0.135, 0.004, 0, -0.33, 0.022),
  }
}
type Part = keyof ReturnType<typeof shapes>
/** Parts that come in pairs: the right one of person i is 2i, the left one 2i + 1. */
const PAIRS = new Set<Part>(['upper', 'lower', 'hand', 'thigh', 'shin', 'shoe'])

const COAT = [
  0x7a3040, 0x365c66, 0x94703a, 0x55633f, 0x5d4470, 0xb8a684, 0x2f3a46, 0xa34c2c, 0x2e7a58, 0xc07a28, 0x474b52,
  0x8d2f36,
]
const TROUSERS = [0x1d2530, 0x2c2420, 0x24303a, 0x383431, 0x3a3f4c]
const SKIN = [0x9a6240, 0x7f4d30, 0xb07a52, 0x8a5636]
const HATS = [0x1a1614, 0x8d2a36, 0x24303a, 0xcfc0a2, 0x1c6f66, 0x55595f]

export class Crowd {
  readonly people: Someone[]
  private parts = {} as Record<Part, THREE.InstancedMesh>
  /** Excitement from 0 to 1. It fades by itself. */
  private excitement = 0
  private skip = 0
  private target = { x: 0, z: 0 }

  constructor(scene: THREE.Scene, spots: Spectator[]) {
    this.people = spots.map((spot) => {
      const gestures = spot.sit ? SITTING : STANDING
      return {
        ...spot,
        job: spot.job ?? 'watch',
        size: rnd(0.9, 1.08),
        phase: rnd(TAU),
        lively: rnd(0.15, 1),
        jumps: Math.random() < 0.6,
        gesture: pick(gestures),
        until: rnd(1, 9),
        now: { ...REST },
        speed: spot.job === 'ride' ? 2.6 : rnd(0.9, 1.35),
        along: Math.random(),
        way: Math.random() < 0.5 ? 1 : -1,
      }
    })
    const n = this.people.length
    const cloth = new THREE.MeshLambertMaterial({ vertexColors: true })
    const checks = new THREE.MeshLambertMaterial({
      vertexColors: true,
      map: canvasTex(128, 128, (g, w) => {
        g.fillStyle = '#e8e4da'
        g.fillRect(0, 0, w, w)
        g.fillStyle = 'rgba(20,30,40,.5)'
        for (let i = 0; i < w; i += 16) {
          g.fillRect(i, 0, 6, w)
          g.fillRect(0, i, w, 6)
        }
      }),
    })
    for (const [part, batch] of Object.entries(shapes()) as [Part, Batch][]) {
      const count = PAIRS.has(part) ? n * 2 : n
      const mesh = new THREE.InstancedMesh(batch.mesh().geometry, part === 'lungi' ? checks : cloth, count)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.frustumCulled = false
      for (let i = 0; i < count; i++) mesh.setMatrixAt(i, HIDDEN)
      this.parts[part] = mesh
      scene.add(mesh)
    }
    this.people.forEach((p, i) => this.dress(p, i))
    this.update(0, 0, true)
  }

  private wears = { cap: [] as boolean[], muffler: [] as boolean[], lungi: [] as boolean[] }
  /** Chooses clothes. Sleeves often differ from the body, like a sleeveless winter jacket. */
  private dress(p: Someone, i: number) {
    const paint = (part: Part, colour: number) => {
      const c = new THREE.Color(colour)
      if (PAIRS.has(part)) {
        this.parts[part].setColorAt(i * 2, c)
        this.parts[part].setColorAt(i * 2 + 1, c)
      } else this.parts[part].setColorAt(i, c)
    }
    const coat = pick(COAT)
    const sleeve = Math.random() < 0.45 ? pick(COAT) : coat
    const skin = pick(SKIN)
    paint('torso', coat)
    paint('upper', sleeve)
    paint('lower', Math.random() < 0.8 ? sleeve : skin)
    paint('hand', skin)
    paint('head', skin)
    paint('hair', Math.random() < 0.12 ? 0x8d8a84 : 0x17110f)
    const trousers = pick(TROUSERS)
    paint('thigh', trousers)
    paint('shin', trousers)
    paint('shoe', pick([0x1a1614, 0xd9d2c2, 0x4a3426]))
    paint('cap', pick(HATS))
    paint('muffler', pick([0x9b2a36, 0xcfc0a2, 0xc98a1c, 0x1c6f66, 0x2c3542]))
    paint('lungi', pick([0x8fb0c8, 0xb88a8a, 0x8fb894, 0xd0c4a0]))
    paint('cup', WHITE)
    paint('phone', WHITE)
    this.wears.cap[i] = Math.random() < 0.38
    this.wears.muffler[i] = Math.random() < 0.42
    this.wears.lungi[i] = !p.sit && p.job !== 'ride' && Math.random() < 0.28
  }

  cheer(level: number) {
    this.excitement = Math.max(this.excitement, level)
  }
  /** Everyone turns their head towards this point: usually the ball. */
  watch(x: number, z: number) {
    this.target.x = x
    this.target.z = z
  }

  /** Works out where someone's joints should be going. */
  private aim(p: Someone, t: number): Pose {
    const g = { ...REST }
    const beat = Math.sin(t * 1.4 + p.phase)
    g.lean += beat * 0.018
    if (p.sit) {
      g.hip = 0.1
      g.tr = g.tl = -1.42
      g.kr = 1.35
      g.kl = 1.42 + beat * 0.06
      g.lean = 0.2 + beat * 0.02
    } else {
      // Weight moves slowly from one leg to the other.
      const rest = Math.sin(t * 0.35 + p.phase * 3)
      g.tr = rest > 0 ? -0.16 * rest : 0
      g.kr = rest > 0 ? 0.3 * rest : 0.05
      g.tl = rest < 0 ? 0.16 * rest : 0
      g.kl = rest < 0 ? -0.3 * rest : 0.05
      g.twist = rest * 0.09
    }
    const both = (s: number, z: number, e: number) => {
      g.sr = g.sl = s
      g.zr = -z
      g.zl = z
      g.er = g.el = e
    }
    switch (p.gesture) {
      case 'crossed':
        both(-0.62, -0.42, -1.75)
        break
      case 'pockets':
        both(0.22, 0.2, -0.75)
        break
      case 'hips':
        both(0.35, 0.62, -1.5)
        break
      case 'phone':
        g.sr = -1.15
        g.er = -0.95
        g.zr = 0.12
        g.sl = -0.75
        g.el = -1.45
        g.zl = -0.25
        break
      case 'point':
        g.sr = -1.45 + beat * 0.08
        g.er = -0.08
        break
      case 'clap':
        both(-0.85, 0.02 + Math.abs(Math.sin(t * 7 + p.phase)) * 0.3, -1.05)
        break
      case 'chat':
        g.sr = -0.6 + Math.sin(t * 3 + p.phase) * 0.35
        g.er = -1.1 + Math.sin(t * 4.1 + p.phase) * 0.3
        break
      case 'knees':
        both(-0.72, 0.05, -0.42)
        break
      case 'chin':
        g.sr = -0.9
        g.er = -2.05
        g.zr = 0.2
        g.sl = -0.55
        g.el = -0.9
        g.lean = 0.36
        break
      case 'easy':
        break
    }
    if (p.job === 'tea') {
      // A slow sip every few seconds.
      const sip = clamp(Math.sin(t * 0.8 + p.phase) * 3 - 1.6, 0, 1)
      g.sr = lerp(-0.6, -1.05, sip)
      g.er = lerp(-1.25, -2.05, sip)
      g.zr = 0.1 * sip
      g.nod = -0.18 * sip
    }
    if (p.job === 'seller') {
      // Pours from high up, then wipes the counter.
      const pour = clamp(Math.sin(t * 0.7 + p.phase) * 4 + 1, 0, 1)
      g.sr = lerp(-0.7 + Math.sin(t * 5) * 0.12, -2.15, pour)
      g.er = lerp(-0.7, -0.55, pour)
      g.zr = lerp(Math.sin(t * 5) * 0.3, 0, pour)
      g.sl = -0.6
      g.el = -0.95
      g.nod = 0.22
      g.lean = 0.14
    }
    if (p.job === 'walk') {
      const s = Math.sin(t * p.speed * 4.6 + p.phase),
        c = Math.cos(t * p.speed * 4.6 + p.phase)
      g.tr = -s * 0.5
      g.tl = s * 0.5
      g.kr = 0.1 + Math.max(0, c) * 0.75
      g.kl = 0.1 + Math.max(0, -c) * 0.75
      g.hip = 0.88 + Math.abs(c) * 0.025
      if (p.gesture !== 'pockets' && p.gesture !== 'phone') {
        g.sr = s * 0.45
        g.sl = -s * 0.45
        g.er = g.el = -0.3
        g.zr = -0.1
        g.zl = 0.1
      }
      g.twist = s * 0.07
      g.lean = 0.07
    }
    if (p.job === 'ride') {
      const a = t * 5 + p.phase
      g.hip = 0.1
      g.tr = -1.1 + Math.sin(a) * 0.35
      g.tl = -1.1 - Math.sin(a) * 0.35
      g.kr = 1.15 + Math.cos(a) * 0.4
      g.kl = 1.15 - Math.cos(a) * 0.4
      both(-1.15, 0.06, -0.25)
      g.lean = 0.42
    }
    return g
  }

  /** Runs once per picture, or every second one on slow devices. */
  update(frame: number, t: number, force = false) {
    this.excitement = Math.max(0, this.excitement - frame * 0.42)
    this.skip = (this.skip + 1) % 2
    if (!force && stage.low && this.skip) return
    const dt = stage.low ? frame * 2 : frame
    const { parts, wears } = this
    this.people.forEach((p, i) => {
      if (t > p.until) {
        p.gesture = pick(p.sit ? SITTING : STANDING)
        // Pointing, clapping and talking are short; the rest can last a while.
        p.until = t + (['point', 'clap', 'chat'].includes(p.gesture) ? rnd(1.5, 3.5) : rnd(5, 14))
      }
      if (p.to && p.speed) this.walk(p, i, dt)
      const goal = this.aim(p, t)
      let jump = 0
      const busy = p.job === 'seller' || p.job === 'ride'
      const joy = busy ? 0 : clamp((this.excitement - (1 - p.lively) * 0.5) * 2.4, 0, 1)
      if (joy > 0) {
        const wave = Math.sin(t * 9 + p.phase)
        if (p.jumps && p.job !== 'tea') {
          goal.sr = lerp(goal.sr, -2.75 + wave * 0.2, joy)
          goal.sl = lerp(goal.sl, -2.75 - wave * 0.2, joy)
          goal.zr = lerp(goal.zr, -0.3, joy)
          goal.zl = lerp(goal.zl, 0.3, joy)
          goal.er = lerp(goal.er, -0.3, joy)
          goal.el = lerp(goal.el, -0.3, joy)
          if (!p.sit) jump = Math.abs(Math.sin(t * 6.5 + p.phase)) * 0.2 * joy
        } else if (p.job !== 'tea') {
          const gap = Math.abs(Math.sin(t * 11 + p.phase)) * 0.34
          goal.sr = goal.sl = lerp(goal.sr, -1.15, joy)
          goal.er = goal.el = lerp(goal.er, -1.05, joy)
          goal.zr = -gap
          goal.zl = gap
        }
        goal.lean = lerp(goal.lean, -0.02, joy)
      }
      /* the head follows the ball, except while talking to the next person */
      let turn = Math.atan2(this.target.x - p.x, this.target.z - p.z) - p.facing
      turn -= Math.round(turn / TAU) * TAU
      if (p.gesture === 'chat' && !joy) turn = p.phase > Math.PI ? 1 : -1
      if (p.job === 'seller') turn = Math.sin(t * 0.7 + p.phase) > 0 ? 0 : turn
      // Nobody can look straight behind them.
      goal.look = Math.abs(turn) > 2.2 ? 0 : clamp(turn, -1.15, 1.15)
      goal.twist += goal.look * 0.18
      const k = force ? 1 : ease(dt, 7),
        eyes = force ? 1 : ease(dt, 3 + p.lively * 4),
        j = p.now
      for (const name of JOINTS) j[name] = lerp(j[name], goal[name], name === 'look' ? eyes : k)

      const s = p.size
      M.root
        .makeRotationY(p.facing)
        .scale(vec(s, s, s))
        .setPosition(p.x, p.height + jump, p.z)
      joint(M.hip, M.root, 0, j.hip, 0)
      joint(M.torso, M.hip, 0, 0, 0, j.lean, j.twist)
      parts.torso.setMatrixAt(i, M.torso)
      parts.muffler.setMatrixAt(i, wears.muffler[i] ? M.torso : HIDDEN)
      joint(M.head, M.torso, 0, 0.6, 0, j.nod - j.lean * 0.6, j.look - j.twist)
      parts.head.setMatrixAt(i, M.head)
      parts.hair.setMatrixAt(i, wears.cap[i] ? HIDDEN : M.head)
      parts.cap.setMatrixAt(i, wears.cap[i] ? M.head : HIDDEN)
      const arm = (at: number, side: number, shoulder: number, out: number, elbow: number) => {
        joint(M.a, M.torso, side * 0.25, 0.5, 0, shoulder, 0, out)
        parts.upper.setMatrixAt(at, M.a)
        joint(M.b, M.a, 0, -0.28, 0, elbow)
        parts.lower.setMatrixAt(at, M.b)
        parts.hand.setMatrixAt(at, M.b)
      }
      arm(i * 2 + 1, 1, j.sl, j.zl, j.el)
      arm(i * 2, -1, j.sr, j.zr, j.er)
      // M.b is now the right forearm: hang the cup or the phone on it.
      parts.cup.setMatrixAt(i, p.job === 'tea' ? M.b : HIDDEN)
      parts.phone.setMatrixAt(i, p.gesture === 'phone' && p.job !== 'tea' && !busy && !joy ? M.b : HIDDEN)
      const leg = (at: number, side: number, thigh: number, knee: number) => {
        joint(M.a, M.hip, side * 0.1, -0.05, 0, thigh)
        parts.thigh.setMatrixAt(at, M.a)
        joint(M.c, M.a, 0, -0.4, 0, knee)
        parts.shin.setMatrixAt(at, M.c)
        parts.shoe.setMatrixAt(at, M.c)
      }
      leg(i * 2, -1, j.tr, j.kr)
      leg(i * 2 + 1, 1, j.tl, j.kl)
      parts.lungi.setMatrixAt(i, wears.lungi[i] ? M.hip : HIDDEN)
    })
    for (const mesh of Object.values(parts)) mesh.instanceMatrix.needsUpdate = true
  }

  private paths = new Map<number, [ax: number, az: number, bx: number, bz: number, length: number]>()
  /** Moves someone along their path and turns them round at the end. */
  private walk(p: Someone, i: number, dt: number) {
    let path = this.paths.get(i)
    if (!path) {
      const [bx, bz] = p.to ?? [p.x, p.z]
      path = [p.x, p.z, bx, bz, Math.max(0.1, Math.hypot(bx - p.x, bz - p.z))]
      this.paths.set(i, path)
      p.facing = Math.atan2(bx - p.x, bz - p.z) + (p.way < 0 ? Math.PI : 0)
    }
    const [ax, az, bx, bz, length] = path
    p.along += (p.way * p.speed * dt) / length
    if (p.along > 1 || p.along < 0) {
      p.along = clamp(p.along, 0, 1)
      p.way = p.way > 0 ? -1 : 1
    }
    p.x = lerp(ax, bx, p.along)
    p.z = lerp(az, bz, p.along)
    let turn = Math.atan2(bx - ax, bz - az) + (p.way < 0 ? Math.PI : 0) - p.facing
    turn -= Math.round(turn / TAU) * TAU
    p.facing += turn * ease(dt, 5)
  }
}
