/**
 * Merges many simple shapes into one mesh. A whole street then costs the graphics
 * card one draw call instead of thousands, which is what keeps phones smooth.
 */
import * as THREE from 'three'

const col = new THREE.Color(),
  M4 = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  EU = new THREE.Euler()
export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export class Batch {
  /** Positions, normals, colours and texture coordinates of everything added so far. */
  p: number[] = []
  n: number[] = []
  c: number[] = []
  u: number[] = []
  /** Where the next shapes go: see at(). */
  m: THREE.Matrix4 | null = null

  /** Adds any shape. ry, rx and rz are rotations; s is the size. */
  add(
    geo: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    ry = 0,
    rx = 0,
    rz = 0,
    s: number | THREE.Vector3 = 1,
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    M4.compose(vec(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? vec(s, s, s) : s)
    g.applyMatrix4(this.m ? M4.premultiply(this.m) : M4)
    const a = g.attributes
    col.set(color)
    for (let i = 0; i < a.position.count; i++) {
      this.p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i))
      this.n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i))
      this.c.push(col.r, col.g, col.b)
      this.u.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0)
    }
    return this
  }
  box(
    c: number,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    ry?: number,
    rx?: number,
    rz?: number,
  ) {
    return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, ry, rx, rz)
  }
  /** a is the top radius and b the bottom one. */
  cyl(
    c: number,
    a: number,
    b: number,
    h: number,
    x: number,
    y: number,
    z: number,
    ry?: number,
    rx?: number,
    rz?: number,
    seg = 10,
  ) {
    return this.add(new THREE.CylinderGeometry(a, b, h, seg), c, x, y, z, ry, rx, rz)
  }
  ball(c: number, r: number, x: number, y: number, z: number, s?: THREE.Vector3, seg = 10) {
    return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.75)), c, x, y, z, 0, 0, 0, s)
  }
  /** Later shapes are placed around this spot. */
  at(x: number, z: number, ry: number) {
    this.m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z)
    return this
  }
  /** Back to the middle of the world. */
  reset() {
    this.m = null
    return this
  }
  mesh(mat?: THREE.Material) {
    const g = new THREE.BufferGeometry()
    const set = (name: string, list: number[], size: number) =>
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
    set('position', this.p, 3)
    set('normal', this.n, 3)
    set('color', this.c, 3)
    set('uv', this.u, 2)
    return new THREE.Mesh(g, mat ?? new THREE.MeshLambertMaterial({ vertexColors: true }))
  }
}

/** Painted lines on the ground, each from [x1, z1] to [x2, z2]. */
export const paintLines = (b: Batch, segs: number[][], w = 0.05, c = 0xf3ead6) =>
  segs.forEach(([x1, z1, x2, z2]) => {
    const l = Math.hypot(x2 - x1, z2 - z1)
    b.box(c, w, 0.008, l + w, (x1 + x2) / 2, 0.012, (z1 + z2) / 2, Math.atan2(x2 - x1, z2 - z1))
  })
