/** The people watching. Each body part is one instanced mesh, so 200 people cost seven draw calls. */
import * as THREE from 'three'
import { pick, rnd, TAU } from '../game/maths'
import { Batch, vec } from './batch'
import { stage } from './stage'

export type Spectator = { x: number; z: number; facing: number; height: number; sit: boolean }

export class Crowd {
  private people: (Spectator & { phase: number; size: number })[]
  private parts: Record<'body' | 'legs' | 'scarf' | 'head' | 'cap' | 'armL' | 'armR', THREE.InstancedMesh>
  /** Excitement from 0 to 1. It fades by itself. */
  private excitement = 0
  private skip = 0

  constructor(scene: THREE.Scene, spots: Spectator[]) {
    const n = spots.length,
      lam = () => new THREE.MeshLambertMaterial()
    const mk = (g: THREE.BufferGeometry, colors: number[]) => {
      const m = new THREE.InstancedMesh(g, lam(), n)
      colors.forEach((c, i) => m.setColorAt(i, new THREE.Color(c)))
      m.frustumCulled = false
      scene.add(m)
      return m
    }
    const shawl = spots.map(() =>
        pick([0x8c3b4a, 0x3f6d78, 0xa3783f, 0x5d6b45, 0x6a4a7c, 0xc4b08a, 0x35424f, 0xb0532e]),
      ),
      pants = spots.map(() => pick([0x24303a, 0x3b2d28, 0x2f5a50, 0x54365a])),
      skin = spots.map(() => pick([0x9a6240, 0x7f4d30, 0xb07a52])),
      cap = spots.map(() => pick([0x1a1614, 0xb2323f, 0x24303a, 0xf4e3c0, 0x138a7e]))
    const cloak = new THREE.LatheGeometry(
        [
          [0.29, -0.36],
          [0.27, -0.2],
          [0.245, 0.05],
          [0.235, 0.2],
          [0.2, 0.29],
          [0.11, 0.35],
          [0, 0.37],
        ].map((p) => new THREE.Vector2(p[0], p[1])),
        12,
      ),
      lg = new Batch()
    cloak.scale(1, 1, 0.78)
    lg.cyl(0xffffff, 0.105, 0.075, 0.72, -0.105, 0, 0)
      .cyl(0xffffff, 0.105, 0.075, 0.72, 0.105, 0, 0)
      .box(0xffffff, 0.1, 0.07, 0.22, -0.105, -0.34, 0.06)
      .box(0xffffff, 0.1, 0.07, 0.22, 0.105, -0.34, 0.06)
    const scarf = spots.map(() => pick([0xb2323f, 0xf4e3c0, 0xf0a51e, 0x138a7e, 0x24303a])),
      tg = new THREE.TorusGeometry(0.1, 0.05, 6, 12)
    tg.rotateX(Math.PI / 2)
    const ag = new THREE.CylinderGeometry(0.07, 0.05, 0.56, 8)
    ag.translate(0, -0.24, 0)
    this.parts = {
      body: mk(cloak, shawl),
      legs: mk(lg.mesh().geometry, pants),
      scarf: mk(tg, scarf),
      head: mk(new THREE.SphereGeometry(0.13, 10, 8), skin),
      cap: mk(new THREE.SphereGeometry(0.145, 10, 6, 0, TAU, 0, 1.75), cap),
      armL: mk(ag, shawl),
      armR: mk(ag, shawl),
    }
    this.people = spots.map((p) => ({ ...p, phase: rnd(TAU), size: rnd(0.82, 1.08) }))
    this.update(0, 0, true)
  }
  cheer(level: number) {
    this.excitement = Math.max(this.excitement, level)
  }
  /** Moves everyone. Runs only every second or third frame, which nobody notices. */
  update(dt: number, t: number, force = false) {
    this.excitement = Math.max(0, this.excitement - dt * 0.42)
    this.skip = (this.skip + 1) % (stage.low ? 3 : 2)
    if (!force && this.skip) return
    const h = this.excitement,
      { body, legs, scarf, head, cap, armL, armR } = this.parts,
      p = vec(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler(),
      sc = vec(),
      m = new THREE.Matrix4()
    const put = (
      mesh: THREE.InstancedMesh,
      i: number,
      x: number,
      y: number,
      z: number,
      ry: number,
      rx: number,
      rz: number,
      s: number,
    ) => {
      m.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), sc.set(s, s, s))
      mesh.setMatrixAt(i, m)
    }
    this.people.forEach(({ x, z, facing: ry, height: base, sit, size: s, phase: f }, i) => {
      const up = h * Math.abs(Math.sin(t * 8 + f)) * 0.26,
        sway = Math.sin(t * 1.3 + f) * 0.03,
        y = base + up,
        d = sit ? -0.32 : 0,
        c = Math.cos(ry),
        sn = Math.sin(ry)
      put(
        legs,
        i,
        x + (sit ? sn * 0.16 : 0),
        y + (0.36 + d * 0.5) * s,
        z + (sit ? c * 0.16 : 0),
        ry,
        sit ? -0.7 : 0,
        0,
        s,
      )
      put(body, i, x, y + (1.02 + d) * s, z, ry, sway, sway, s)
      put(scarf, i, x, y + (1.375 + d) * s, z, ry, 0, 0, s)
      put(head, i, x, y + (1.5 + d) * s, z, ry, 0, 0, s)
      put(cap, i, x, y + (1.53 + d) * s, z, ry, -0.25, 0, s)
      const lift = 0.25 + h * (2.2 + Math.sin(t * 9 + f) * 0.45)
      ;(
        [
          [armL, 0.2, 1],
          [armR, -0.2, -1],
        ] as const
      ).forEach(([a, o, g]) =>
        put(a, i, x + c * o * s, y + (1.28 + d) * s, z - sn * o * s, ry, -0.25 - h * 0.5, g * lift, s),
      )
    })
    for (const part of Object.values(this.parts)) part.instanceMatrix.needsUpdate = true
  }
}
