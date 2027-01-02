/** A player: a jointed figure whose movements are calculated, not recorded. */
import * as THREE from 'three'
import { clamp, ease, lerp, rnd, TAU } from '../game/maths'
import type { Look } from '../game/types'
import { smooth, stopSmoothing } from './smooth'
import { canvasTex } from './textures'

/* Shapes and materials are made once and shared by every player. */
const GEO = new Map<string, THREE.BufferGeometry>(),
  MAT = new Map<number | string, THREE.MeshLambertMaterial>()
const cached = <K, T>(map: Map<K, T>, key: K, make: () => T): T => {
  const old = map.get(key)
  if (old) return old
  const made = make()
  map.set(key, made)
  return made
}
const geo = (k: string, f: () => THREE.BufferGeometry) => cached(GEO, k, f)
export const mat = (c: number) => cached(MAT, c, () => new THREE.MeshLambertMaterial({ color: new THREE.Color(c) }))
const numMat = (n: number) =>
  cached(
    MAT,
    'number ' + n,
    () =>
      new THREE.MeshLambertMaterial({
        transparent: true,
        depthWrite: false,
        map: canvasTex(128, 128, (g) => {
          g.font = '700 104px "Noto Sans Bengali", sans-serif'
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.lineWidth = 12
          g.strokeStyle = '#14181a'
          g.fillStyle = '#fff'
          g.strokeText(String(n), 64, 70)
          g.fillText(String(n), 64, 70)
        }),
      }),
  )
type Action =
  | 'over'
  | 'under'
  | 'serve'
  | 'dive'
  | 'swing'
  | 'block'
  | 'bowl'
  | 'throw'
  | 'pick'
  | 'catch'
  | 'kick'
  | 'slide'
  | 'cheer'
  | 'sad'
type Stance = 'idle' | 'ready' | 'bat' | 'crouch' | 'field'
/** One joint chain: shoulder, elbow and hand. */
type Arm = [THREE.Group, THREE.Group, THREE.Group]

/** Every angle that makes up a pose. rs is right shoulder, le is left elbow, rk is right knee, and so on. */
const REST = {
  lean: 0.04,
  roll: 0,
  tw: 0,
  /** Hips turned towards the run, while the chest keeps facing the game. */
  hw: 0,
  hy: 0,
  hz: 0,
  rs: 0.1,
  rsz: -0.14,
  re: -0.25,
  ls: 0.1,
  lsz: 0.14,
  le: -0.25,
  rl: 0,
  rk: 0.06,
  ll: 0,
  lk: 0.06,
  hd: 0,
  it: 0,
}
/** The part of a swing spent taking the arm back. */
const BACKSWING = 0.3
const JOINTS = Object.keys(REST) as (keyof typeof REST)[]

/** Length of the little hop, in seconds. */
const HOP = 0.24

/** One material for every joined shape: the colours are stored in the shape itself. */
const JOINED = new THREE.MeshLambertMaterial({ vertexColors: true })
/**
 * Joins the plain shapes of each joint into one. A player drops from about 35 meshes to 12,
 * which matters when 22 of them cast shadows.
 */
const joinParts = (root: THREE.Object3D) => {
  const joints: THREE.Object3D[] = []
  root.traverse((o) => {
    if (o instanceof THREE.Group) joints.push(o)
  })
  for (const at of joints) {
    const parts = at.children.filter(
      (o): o is THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> =>
        o instanceof THREE.Mesh &&
        o.material instanceof THREE.MeshLambertMaterial &&
        !o.material.transparent &&
        o.material.side === THREE.FrontSide,
    )
    if (parts.length < 2) continue
    const position: number[] = [],
      normal: number[] = [],
      color: number[] = []
    for (const part of parts) {
      part.updateMatrix()
      const g = part.geometry.toNonIndexed().applyMatrix4(part.matrix)
      const { r, g: green, b } = part.material.color
      position.push(...g.attributes.position.array)
      normal.push(...g.attributes.normal.array)
      for (let i = 0; i < g.attributes.position.count; i++) color.push(r, green, b)
      at.remove(part)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
    const joined = new THREE.Mesh(g, JOINED)
    joined.castShadow = true
    at.add(joined)
  }
}

export class Person {
  group = new THREE.Group()
  x = 0
  y = 0
  z = 0
  vx = 0
  vz = 0
  /** Where the body points now, and where it is turning to. */
  yaw = 0
  want: number | undefined
  phase = rnd(TAU)
  stance: Stance = 'idle'
  /** `wait` holds the movement at the end of the backswing until hitNow(). */
  act: { n: Action; t: number; dur: number; wait?: boolean } | null = null
  /** 1 when running forwards, -1 when backing away. */
  private gait = 1
  /** Smoothed push: how hard the player is speeding up or braking, forwards and sideways. */
  private push = { forward: 0, side: 0 }
  private lastX = 0
  private lastZ = 0
  private clock = rnd(TAU)
  private hopLeft = 0
  private angles: typeof REST | null = null
  private hip
  private tor
  private head
  private item: THREE.Group | null = null
  private rs
  private re
  private rh
  private ls
  private le
  private rl
  private rk
  private ll
  private lk

  constructor(scene: THREE.Scene, look: Look) {
    scene.add(this.group)
    const m = (g: THREE.BufferGeometry, c: number, par: THREE.Object3D, x = 0, y = 0, z = 0) => {
        const o = new THREE.Mesh(g, mat(c))
        o.position.set(x, y, z)
        o.castShadow = true
        par.add(o)
        return o
      },
      G = (par: THREE.Object3D, x: number, y: number, z = 0) => {
        const o = new THREE.Group()
        o.position.set(x, y, z)
        par.add(o)
        return o
      }
    const limb = (r1: number, r2: number, l: number) =>
        geo(`limb ${r1} ${r2} ${l}`, () => {
          const c = new THREE.CylinderGeometry(r1, r2, l, 8)
          c.translate(0, -l / 2, 0)
          return c
        }),
      sp = (r: number) => geo('s' + r, () => new THREE.SphereGeometry(r, 12, 9)),
      L = look
    const tall = L.h ?? 1,
      wide = tall * (L.wide ?? 1),
      hairColour = L.grey ? 0xb9b4aa : 0x17110f
    this.group.scale.set(wide, tall, wide)
    const hip = (this.hip = G(this.group, 0, 0.9)),
      tor = (this.tor = G(hip, 0, 0))
    const t = m(
      geo('torso', () => new THREE.CylinderGeometry(0.215, 0.165, 0.54, 12)),
      L.shirt,
      tor,
      0,
      0.28,
    )
    t.scale.z = 0.64
    m(
      geo('sh', () => new THREE.SphereGeometry(0.215, 12, 6, 0, TAU, 0, 1.57)),
      L.shirt,
      tor,
      0,
      0.54,
    ).scale.set(1, 0.32, 0.64)
    m(
      geo('pel', () => new THREE.CylinderGeometry(0.168, 0.17, 0.16, 12)),
      L.pants ?? L.lungi ?? L.skin,
      hip,
      0,
      -0.03,
    ).scale.z = 0.7
    if (L.stripe) {
      const q = m(
        geo('str', () => new THREE.CylinderGeometry(0.207, 0.197, 0.1, 12)),
        L.stripe,
        tor,
        0,
        0.36,
      )
      q.scale.z = 0.66
    }
    const hd = (this.head = G(tor, 0, 0.6))
    m(limb(0.055, 0.06, 0.1), L.skin, hd, 0, 0.06)
    m(sp(0.125), L.skin, hd, 0, 0.16).scale.set(0.92, 1.1, 1)
    ;[-1, 1].forEach((q) => {
      m(sp(0.017), 0x14100e, hd, q * 0.045, 0.18, 0.115)
    })
    m(
      geo('nose', () => new THREE.SphereGeometry(0.018, 6, 5)),
      L.skin,
      hd,
      0,
      0.15,
      0.128,
    )
    ;[-1, 1].forEach((q) => {
      m(sp(0.024), L.skin, hd, q * 0.115, 0.155, 0)
      m(
        geo('brow', () => new THREE.BoxGeometry(0.04, 0.009, 0.012)),
        0x17110f,
        hd,
        q * 0.046,
        0.21,
        0.114,
      )
    })
    m(
      geo('mouth', () => new THREE.TorusGeometry(0.03, 0.005, 5, 12, 2.2)),
      0x4a1f1a,
      hd,
      0,
      0.122,
      0.116,
    ).rotation.z = Math.PI + 0.47
    m(
      geo('col', () => new THREE.TorusGeometry(0.075, 0.02, 6, 14)),
      L.collar || 0xf4e3c0,
      tor,
      0,
      0.565,
    ).rotation.x = 1.57
    if (L.num) {
      const o = new THREE.Mesh(
        geo('num', () => new THREE.PlaneGeometry(0.2, 0.2)),
        numMat(L.num),
      )
      o.position.set(0, 0.3, -0.143)
      o.rotation.y = Math.PI
      tor.add(o)
    }
    if (L.hair) {
      const hair = m(
        geo('hair', () => new THREE.SphereGeometry(0.136, 12, 8, 0, TAU, 0, 1.7)),
        hairColour,
        hd,
        0,
        0.185,
        -0.014,
      )
      hair.rotation.x = -0.42
      // Flat enough to stay under a cap.
      if (L.cap) hair.scale.setScalar(0.92)
    }
    if (L.hair === 2) {
      m(sp(0.07), hairColour, hd, 0, 0.16, -0.15)
      m(limb(0.04, 0.018, 0.3), hairColour, hd, 0, 0.15, -0.17).rotation.x = 0.18
    }
    if (L.tash)
      m(
        geo('tash', () => new THREE.BoxGeometry(0.1, 0.022, 0.03)),
        hairColour,
        hd,
        0,
        0.118,
        0.122,
      )
    if (L.beard)
      m(
        geo('beard', () => new THREE.SphereGeometry(0.1, 12, 8, 0, TAU, 1.88, 1.27)),
        hairColour,
        hd,
        0,
        0.135,
        0.036,
      ).scale.set(1.13, 1.1, 1)
    if (L.glasses) {
      const ring = geo('lens', () => new THREE.TorusGeometry(0.03, 0.006, 6, 16))
      ;[-1, 1].forEach((q) => m(ring, 0x14100e, hd, q * 0.046, 0.18, 0.13))
      m(
        geo('bridge', () => new THREE.BoxGeometry(0.03, 0.007, 0.007)),
        0x14100e,
        hd,
        0,
        0.184,
        0.134,
      )
    }
    if (L.cap) {
      m(
        geo('cap', () => new THREE.SphereGeometry(0.142, 12, 7, 0, TAU, 0, 1.45)),
        L.cap,
        hd,
        0,
        0.195,
      )
      m(
        geo('brim', () => new THREE.CylinderGeometry(0.1, 0.1, 0.014, 12)),
        L.cap,
        hd,
        0,
        0.215,
        0.1,
      )
    }
    if (L.muffler)
      m(
        geo('muf', () => new THREE.TorusGeometry(0.085, 0.04, 7, 14)),
        L.muffler,
        tor,
        0,
        0.59,
      ).rotation.x = 1.57
    const arm = (q: number): Arm => {
      const s = G(tor, q * 0.235, 0.5)
      m(sp(0.064), L.shirt, s)
      m(limb(0.064, 0.054, 0.28), L.shirt, s)
      const e = G(s, 0, -0.28)
      m(limb(0.046, 0.036, 0.25), L.sleeve ? L.shirt : L.skin, e)
      const h = G(e, 0, -0.27)
      m(sp(0.047), L.skin, h)
      return [s, e, h]
    }
    ;[this.rs, this.re, this.rh] = arm(-1)
    ;[this.ls, this.le] = arm(1)
    const leg = (q: number): [THREE.Group, THREE.Group] => {
      const s = G(hip, q * 0.095, -0.06)
      m(limb(0.09, 0.068, 0.4), L.pants || L.skin, s)
      const k = G(s, 0, -0.4)
      m(sp(0.066), L.pants || L.skin, k)
      m(limb(0.062, 0.045, 0.38), L.pants || L.skin, k)
      m(
        geo('shoe', () => {
          const b = new THREE.BoxGeometry(0.09, 0.07, 0.23)
          b.translate(0, -0.4, 0.05)
          return b
        }),
        L.shoe || 0xe9e4d8,
        k,
      )
      return [s, k]
    }
    ;[this.rl, this.rk] = leg(-1)
    ;[this.ll, this.lk] = leg(1)
    if (L.lungi) {
      const k = m(
        geo('lungi', () => {
          const c = new THREE.CylinderGeometry(0.17, 0.235, 0.62, 14, 1, true)
          c.translate(0, -0.31, 0)
          return c
        }),
        L.lungi,
        hip,
      )
      const cloth = mat(L.lungi).clone()
      cloth.side = THREE.DoubleSide
      k.material = cloth
    }
    joinParts(this.group)
    smooth(this.group)
    this.pose(1)
  }
  /** Puts a racket or a bat in the right hand. */
  hold(kind: 'racket' | 'bat', color: number) {
    const g = new THREE.Group(),
      add = (ge: THREE.BufferGeometry, c: number, x: number, y: number, z: number) => {
        const o = new THREE.Mesh(ge, mat(c))
        o.position.set(x, y, z)
        o.castShadow = true
        g.add(o)
        return o
      }
    if (kind === 'racket') {
      // A little bigger than a real racket, so it reads well from behind.
      g.scale.setScalar(1.3)
      add(new THREE.CylinderGeometry(0.014, 0.019, 0.2, 6), 0x1a1614, 0, -0.1, 0)
      add(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 5), 0xd8dde0, 0, -0.32, 0)
      add(new THREE.TorusGeometry(0.13, 0.014, 6, 24), color, 0, -0.57, 0).scale.y = 1.2
      const n = new THREE.Mesh(
        new THREE.CircleGeometry(0.115, 20),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.3,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      )
      n.position.y = -0.56
      n.scale.y = 1.2
      g.add(n)
    } else {
      add(new THREE.CylinderGeometry(0.017, 0.017, 0.28, 7), 0x23262e, 0, -0.08, 0)
      add(new THREE.BoxGeometry(0.105, 0.52, 0.04), 0xd9b173, 0, -0.46, 0)
      add(new THREE.BoxGeometry(0.03, 0.48, 0.03), 0xc4975a, 0, -0.45, -0.028)
      add(new THREE.BoxGeometry(0.107, 0.1, 0.043), color, 0, -0.32, 0)
    }
    joinParts(g)
    this.item = g
    this.rh.add(g)
    return this
  }
  /** Plays one movement, for `dur` seconds. */
  do(n: Action, dur: number) {
    this.act = { n, t: 0, dur }
    return this
  }
  /** Takes the arm back and keeps it there. */
  windUp(n: Action, dur: number) {
    this.act = { n, t: 0, dur, wait: true }
  }
  /** Swings through, starting from the moment of contact. */
  hitNow(n: Action, dur: number) {
    this.act = { n, t: dur * BACKSWING, dur }
  }
  /** Turns towards a point on the ground. */
  face(x: number, z: number) {
    this.want = Math.atan2(x - this.x, z - this.z)
  }
  /** A small hop as the opponent hits, ready to push off either way. */
  hop() {
    this.hopLeft = HOP
  }
  remove() {
    this.group.removeFromParent()
    stopSmoothing(this.group)
    // Joined shapes belong to this player alone.
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material === JOINED) (o.geometry as THREE.BufferGeometry).dispose()
    })
  }
  update(dt: number) {
    const sp = Math.hypot(this.vx, this.vz)
    this.clock += dt
    this.hopLeft = Math.max(0, this.hopLeft - dt)
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw),
      forward = this.vx * sin + this.vz * cos
    // Backing away reverses the stride. Two limits, so it cannot flicker at the edge.
    if (this.stance === 'ready') this.gait = forward < -0.9 ? -1 : forward > -0.3 ? 1 : this.gait
    else this.gait = 1
    if (dt > 0) {
      const ax = clamp((this.vx - this.lastX) / dt, -40, 40),
        az = clamp((this.vz - this.lastZ) / dt, -40, 40),
        soft = ease(dt, 12)
      this.push.forward = lerp(this.push.forward, ax * sin + az * cos, soft)
      this.push.side = lerp(this.push.side, ax * cos - az * sin, soft)
    }
    this.lastX = this.vx
    this.lastZ = this.vz
    this.phase += this.gait * sp * dt * 2.7 + dt * 1.6 * (sp < 0.3 ? 1 : 0)
    if (this.act) {
      this.act.t += dt
      if (this.act.wait) this.act.t = Math.min(this.act.t, this.act.dur * BACKSWING)
      if (this.act.t > this.act.dur) this.act = null
    }
    if (this.want !== undefined) {
      let d = (this.want - this.yaw) % TAU
      if (d > Math.PI) d -= TAU
      if (d < -Math.PI) d += TAU
      this.yaw += d * ease(dt, 13)
    }
    this.pose(ease(dt, this.act ? 32 : 15), sp)
    const hop = Math.sin((this.hopLeft / HOP) * Math.PI) * 0.09
    this.group.position.set(this.x, this.y + hop, this.z)
    this.group.rotation.y = this.yaw
  }
  /** Works out the target pose from speed, stance and action, then blends towards it by k. */
  pose(k: number, sp = 0) {
    const t = { ...REST },
      r = clamp(sp / 4.5, 0, 1),
      s = Math.sin(this.phase),
      c = Math.cos(this.phase),
      f = this.stance
    if (sp > 0.3) {
      t.rl = -s * 0.95 * r
      t.ll = s * 0.95 * r
      t.rk = 0.15 + Math.max(0, c) * 1.25 * r
      t.lk = 0.15 + Math.max(0, -c) * 1.25 * r
      t.rs = s * 0.85 * r
      t.ls = -s * 0.85 * r
      t.re = t.le = -0.35 - r * 0.9
      t.lean = 0.06 + r * 0.17
      t.hy = -0.03 + Math.abs(c) * 0.05 * r
      t.tw = s * 0.12
    } else t.lean += Math.sin(this.phase) * 0.012
    if (f === 'ready') {
      // Racket up beside the head, other arm out for balance.
      const calm = Math.sin(this.clock * 2.1)
      t.rs = -0.95 + calm * 0.05
      t.re = -1.75 + calm * 0.08
      t.rsz = -0.42
      t.ls = -0.75 - calm * 0.05
      t.lsz = 0.45
      t.le = -0.85
      // Lean into the push: forwards when setting off, back when braking.
      t.lean += 0.12 + clamp(this.push.forward * 0.009, -0.16, 0.2)
      t.roll = clamp(-this.push.side * 0.008, -0.2, 0.2)
      if (sp > 0.3) {
        const side = this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw),
          ahead = Math.abs(this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw))
        t.hw = clamp(Math.atan2(side, ahead + 0.01), -1.15, 1.15) * this.gait * r
        t.roll -= side * 0.022
        t.tw = t.hw * 0.22 + s * 0.1 * r
        t.rs += s * 0.14 * r
        t.ls += -s * 0.55 * r
        t.lsz = 0.45 + r * 0.12
      } else {
        // On the toes, never quite still.
        const bounce = Math.sin(this.clock * 6.5)
        t.rl = -0.3
        t.ll = -0.18
        t.rk = 0.52 - bounce * 0.05
        t.lk = 0.42 - bounce * 0.05
        t.hy = -0.055 + bounce * 0.012
        t.roll += Math.sin(this.clock * 1.3) * 0.025
      }
      if (this.hopLeft > 0) {
        t.rk += 0.25
        t.lk += 0.25
      }
    }
    if (f === 'bat' && sp <= 0.3) {
      t.lean = 0.34
      t.rl = -0.34
      t.ll = -0.3
      t.rk = 0.55
      t.lk = 0.5
      t.hy = -0.06
      t.rs = -0.55
      t.rsz = 0.32
      t.re = -0.42
      t.ls = -0.62
      t.lsz = -0.36
      t.le = -0.35
      t.it = 0.25
      t.hd = 1.05
    }
    if (f === 'crouch' && sp <= 0.3) {
      t.lean = 0.75
      t.rl = -1.35
      t.ll = -1.35
      t.rk = 1.75
      t.lk = 1.75
      t.hy = -0.34
      t.rs = -1
      t.ls = -1
      t.re = t.le = -0.4
    }
    if (f === 'field' && sp <= 0.3) {
      t.lean = 0.4
      t.rl = -0.45
      t.ll = -0.45
      t.rk = 0.75
      t.lk = 0.75
      t.hy = -0.1
      t.rs = t.ls = -0.5
    }
    const a = this.act
    if (a) {
      const u = clamp(a.t / a.dur, 0, 1),
        w = clamp(u / BACKSWING, 0, 1),
        q = clamp((u - BACKSWING) / 0.28, 0, 1),
        sm = q * q * (3 - 2 * q)
      if (a.n === 'over') {
        t.rs = lerp(-2.3 * w, -0.55, sm)
        t.re = lerp(-1.9, -0.1, sm)
        t.rsz = -0.3
        t.ls = lerp(-2.1, 0.2, sm)
        t.tw = lerp(-0.55, 0.5, sm)
        t.lean = lerp(-0.14, 0.3, sm)
        if (sm > 0.1 && sm < 0.7) {
          t.rs = -2.9
        }
      }
      if (a.n === 'under') {
        t.rs = lerp(0.7, -2, sm)
        t.re = lerp(-0.4, -0.15, sm)
        t.rsz = -0.35
        t.tw = lerp(-0.4, 0.35, sm)
        t.lean = 0.3
        t.ll = -0.6
        t.lk = 0.7
        t.rl = 0.3
        t.hy = -0.12
      }
      if (a.n === 'serve') {
        t.rs = lerp(0.5, -1.4, sm)
        t.re = -0.2
        t.ls = -1.1
        t.le = -0.5
        t.tw = lerp(-0.3, 0.2, sm)
      }
      if (a.n === 'dive') {
        const d = Math.sin(clamp(u * 1.25, 0, 1) * Math.PI)
        t.lean = 0.2 + d * 0.5
        t.hz = d * 1.05
        t.hy = -0.55 * d
        t.rs = -2.7
        t.re = -0.05
        t.ls = -2.2
        t.rl = 0.3
        t.ll = 0.1
        t.rk = 0.5
      }
      if (a.n === 'swing') {
        t.lean = 0.24
        t.rs = lerp(0.35, -2.1, sm)
        t.ls = lerp(-0.1, -2.2, sm)
        t.rsz = lerp(0.5, 0.2, sm)
        t.lsz = lerp(-0.7, -0.1, sm)
        t.re = t.le = lerp(-0.9, -0.25, sm)
        t.tw = lerp(-0.6, 1.1, sm)
        t.ll = -0.6
        t.lk = 0.45
        t.rl = 0.3
        t.hy = -0.08
        t.it = lerp(-0.6, 0.5, sm)
      }
      if (a.n === 'block') {
        t.lean = 0.38
        t.rs = -0.85
        t.ls = -0.9
        t.rsz = 0.3
        t.lsz = -0.35
        t.re = t.le = -0.2
        t.ll = -0.7
        t.lk = 0.7
        t.hy = -0.1
        t.hd = 0.5
        t.it = 0.1
      }
      if (a.n === 'bowl') {
        t.rs = 1.2 - u * 6.2
        t.re = -0.05
        t.ls = lerp(-2.6, 0.6, u)
        t.lean = lerp(-0.12, 0.45, u)
        t.ll = -0.7
        t.rl = 0.5
        t.rk = 0.5
        t.tw = lerp(-0.5, 0.5, u)
      }
      if (a.n === 'throw') {
        t.rs = lerp(-1.5, -1, sm)
        if (sm > 0.05 && sm < 0.75) t.rs = -2.8
        t.re = lerp(-2, -0.1, sm)
        t.tw = lerp(-0.6, 0.5, sm)
        t.ls = lerp(-1.5, 0.4, sm)
        t.ll = -0.5
        t.lk = 0.3
        t.rl = 0.3
      }
      if (a.n === 'pick') {
        const d = Math.sin(u * Math.PI)
        t.lean = 1.25 * d
        t.rs = t.ls = -1.3 * d
        t.rl = -0.7 * d
        t.ll = -0.5 * d
        t.rk = t.lk = 1.1 * d
        t.hy = -0.28 * d
      }
      if (a.n === 'catch') {
        t.rs = t.ls = -2.7
        t.re = t.le = -0.35
        t.rsz = 0.1
        t.lsz = -0.1
        t.hd = -0.3
      }
      if (a.n === 'kick') {
        t.rl = lerp(0.95 * w, -1.25, sm)
        t.rk = lerp(1.35, 0.12, sm)
        t.ll = 0.05
        t.lean = lerp(0.18, -0.12, sm)
        t.ls = lerp(-0.7, 0.5, sm)
        t.lsz = 0.7
        t.rsz = -0.6
      }
      if (a.n === 'slide') {
        const d = Math.sin(clamp(u * 1.2, 0, 1) * Math.PI)
        t.hy = -0.64 * d
        t.lean = -0.75 * d
        t.rl = -1.55 * d
        t.rk = 0.05
        t.ll = -1.1 * d
        t.lk = 1.7 * d
        t.rs = 1 * d
        t.ls = 0.9 * d
      }
      if (a.n === 'cheer') {
        const d = Math.abs(Math.sin(a.t * 9))
        t.rs = t.ls = -2.75
        t.rsz = -0.35
        t.lsz = 0.35
        t.re = t.le = -0.2
        t.hy = d * 0.16
        t.rk = t.lk = 0.3
        t.lean = -0.05
      }
      if (a.n === 'sad') {
        t.hd = 0.1
        t.lean = 0.35
        t.rs = t.ls = -0.5
        t.re = t.le = -1.1
      }
    }
    const j = (this.angles ??= { ...t })
    for (const n of JOINTS) j[n] = lerp(j[n], t[n], k)
    this.hip.position.y = 0.9 + j.hy
    this.hip.rotation.set(j.hz, j.hw, 0, 'YXZ')
    this.tor.rotation.set(j.lean, j.tw - j.hw, j.roll, 'YXZ')
    this.head.rotation.set(-j.lean * 0.6 - j.hz * 0.7, j.hd, 0)
    this.rs.rotation.set(j.rs, 0, j.rsz)
    this.re.rotation.x = j.re
    this.ls.rotation.set(j.ls, 0, j.lsz)
    this.le.rotation.x = j.le
    this.rl.rotation.x = j.rl
    this.rk.rotation.x = j.rk
    this.ll.rotation.x = j.ll
    this.lk.rotation.x = j.lk
    if (this.item) this.item.rotation.x = j.it
  }
}
