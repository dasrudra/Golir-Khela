/** Builds the lane: houses, shops, lamps, wires, tea stall, rickshaw and the crowd. */
import * as THREE from 'three'
import { lerp, pick, rnd, TAU } from '../game/maths'
import { Batch, vec } from './batch'
import { Crowd } from './crowd'
import type { Spectator } from './crowd'
import { raw, stage } from './stage'
import { artPanel, beamTex, canvasTex, cell, facade, glow, glowTex, shopSheet, sign } from './textures'

/* ---------- street furniture ---------- */
const props = {
  tea(b: Batch, x: number, z: number, ry = 0) {
    b.at(x, z, ry)
    b.box(0x7a4a28, 2.6, 0.9, 1, 0, 0.45, 0).box(0xa8693a, 2.8, 0.08, 1.2, 0, 0.92, 0)
    ;[-1.25, 1.25].forEach((s) =>
      b.cyl(0xb58a4a, 0.05, 0.05, 2.4, s, 1.2, 0.5).cyl(0xb58a4a, 0.05, 0.05, 2.4, s, 1.2, -0.5),
    )
    b.box(0xe8304f, 3.1, 0.07, 1.9, 0, 2.42, 0.1, 0, 0.14).box(0xf7e3b4, 3.1, 0.22, 0.04, 0, 2.18, 1.02)
    b.cyl(0xb9c2c4, 0.16, 0.2, 0.26, -0.6, 1.1, 0)
      .cyl(0xb9c2c4, 0.02, 0.05, 0.22, -0.4, 1.14, 0, 0, 0, -0.9)
      .ball(0x333a3c, 0.04, -0.6, 1.26, 0)
    for (let i = 0; i < 5; i++) b.cyl(0xe0a25a, 0.045, 0.035, 0.1, 0.1 + i * 0.16, 1.01, 0.2)
    for (let i = 0; i < 6; i++) b.box([0xe8304f, 0xf7c948, 0x13a08c][i % 3], 0.16, 0.3, 0.03, -1 + i * 0.4, 1.95, 0.95)
    b.box(0x5a3820, 2.2, 0.07, 0.35, 0, 0.45, 1.5)
      .box(0x5a3820, 0.07, 0.45, 0.3, -0.9, 0.22, 1.5)
      .box(0x5a3820, 0.07, 0.45, 0.3, 0.9, 0.22, 1.5)
      .reset()
  },
  pitha(b: Batch, x: number, z: number, ry = 0) {
    b.at(x, z, ry)
    b.cyl(0x9c5130, 0.34, 0.42, 0.42, 0, 0.21, 0)
      .cyl(0x241b18, 0.3, 0.3, 0.06, 0, 0.45, 0)
      .cyl(0x9c5130, 0.3, 0.36, 0.38, 0.85, 0.19, 0.1)
      .ball(0xf4ead2, 0.16, 0.85, 0.42, 0.1, vec(1, 0.5, 1))
      .box(0x7a4a28, 1, 0.3, 0.5, -0.95, 0.15, 0.1)
    for (let i = 0; i < 5; i++) b.ball(0xf4ead2, 0.09, -1.3 + i * 0.17, 0.34, 0.1, vec(1, 0.45, 1))
    b.reset()
  },
  rickshaw(b: Batch, x: number, z: number, ry = 0) {
    b.at(x, z, ry)
    const tyre = new THREE.TorusGeometry(0.36, 0.035, 6, 18)
    ;[
      [0.45, -0.5],
      [-0.45, -0.5],
      [0, 1.35],
    ].forEach(([a, c]) => {
      b.add(tyre, 0x17181a, a, 0.4, c, Math.PI / 2)
      for (let k = 0; k < 3; k++) b.cyl(0xb9c2c4, 0.01, 0.01, 0.7, a, 0.4, c, 0, k * 1.05, 0, 4)
    })
    b.box(0x138a7e, 0.86, 0.5, 0.7, 0, 0.75, -0.45)
      .box(0xe8304f, 0.8, 0.14, 0.56, 0, 1.02, -0.35)
      .box(0xe8304f, 0.8, 0.5, 0.12, 0, 1.3, -0.72)
    for (let i = 0; i < 5; i++)
      b.box(
        i % 2 ? 0xf7c948 : 0xe8304f,
        0.96,
        0.05,
        0.34,
        0,
        1.45 + Math.sin(i * 0.5 + 0.3) * 0.5,
        -1.02 + i * 0.24,
        0,
        -0.75 + i * 0.4,
      )
    b.cyl(0x1f2b2d, 0.025, 0.025, 1.6, 0, 0.7, 0.5, 0, 1.45)
      .cyl(0x1f2b2d, 0.025, 0.025, 0.8, 0, 0.8, 1.25, 0, 0.2)
      .cyl(0xb9c2c4, 0.018, 0.018, 0.6, 0, 1.18, 1.2, 0, 0, Math.PI / 2)
      .box(0x1c1c22, 0.16, 0.07, 0.3, 0, 1, 0.55)
      .reset()
  },
  tree(b: Batch, x: number, z: number) {
    b.cyl(0x4a3524, 0.22, 0.42, 4.4, x, 2.2, z)
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = i ? 1.5 : 0
      b.ball(
        [0x21493a, 0x2a5a43, 0x1b3c33][i % 3],
        rnd(1.1, 1.6),
        x + Math.cos(a) * r,
        4.9 + (i % 3) * 0.7,
        z + Math.sin(a) * r,
        vec(1, 0.72, 1),
      )
    }
  },
  dog(b: Batch, x: number, z: number, ry = 0) {
    b.at(x, z, ry)
      .ball(0xa8743f, 0.24, 0, 0.17, 0, vec(1.6, 0.75, 1))
      .ball(0xa8743f, 0.13, 0.42, 0.16, 0.1)
      .box(0x6b4524, 0.05, 0.08, 0.03, 0.42, 0.29, 0.04)
      .box(0x6b4524, 0.05, 0.08, 0.03, 0.42, 0.29, 0.17)
      .cyl(0xa8743f, 0.03, 0.02, 0.34, -0.42, 0.1, 0.12, 0.6, 0, 1.4)
      .reset()
  },
}

type PropName = keyof typeof props

export type StreetOptions = {
  /** The play area: a rectangle for a lane, or a circle for cricket. */
  shape: { kind: 'lane'; halfX: number; halfZ: number } | { kind: 'round'; radius: number }
  /** How far the houses stand back from the play area. */
  gap: number
  fog: number
  poleH: number
  /** Size of the glow around the lamps, their brightness and how far they reach. */
  glow: number
  bulb: number
  reach: number
  /** The lamps that light the game. Each hangs at x, z and shines at tx, tz. The first two cast the long shadows. */
  lamps: { x: number; z: number; tx: number; tz: number }[]
  /** Strength of those lamps, and of the faint light from the sky. */
  lamp: number
  fill: number
  dirt: string
  poles: [x: number, z: number][]
  props: [name: PropName, x: number, z: number, ry?: number][]
  sign: { text: string; back: string; front: string; width: number; x: number; y: number; z: number }
  /** Where the rickshaw-art panel hangs, and how it is turned. */
  art?: [x: number, y: number, z: number, ry: number]
  people: Spectator[]
}
export type Street = {
  scene: THREE.Scene
  crowd: Crowd
  fairy: THREE.PointsMaterial
  fogBanks: { sprite: THREE.Sprite; angle: number; radius: number }[]
}

/** Lamp strength that gives about half brightness a third of the way out. */
const lampPower = (brightness: number, reach: number) => ((brightness * 0.54 * reach) / 3) * Math.PI

export const buildStreet = (o: StreetOptions): Street => {
  const s = new THREE.Scene(),
    b = new Batch(),
    fogC = 0x1d232b
  s.background = new THREE.Color(fogC)
  s.fog = new THREE.FogExp2(fogC, o.fog * 1.25)
  const [halfX, halfZ] = o.shape.kind === 'lane' ? [o.shape.halfX, o.shape.halfZ] : [o.shape.radius, o.shape.radius],
    circle = o.shape.kind === 'round' ? o.shape.radius : 0
  const R = circle || Math.max(halfX, halfZ) + 1
  /* warm lamps over a dark lane: this contrast is what makes it feel like night */
  o.lamps.forEach(({ x, z, tx, tz }, i) => {
    const light = new THREE.SpotLight(raw(0xffb468), o.lamp * Math.PI, o.reach, 1.12, 0.85, 1)
    light.position.set(x, o.poleH - 0.2, z)
    light.target.position.set(tx, 0, tz)
    if (i < 2) {
      light.castShadow = true
      light.shadow.mapSize.set(stage.low ? 1024 : 2048, stage.low ? 1024 : 2048)
      light.shadow.camera.near = 0.6
      light.shadow.camera.far = o.reach
      light.shadow.bias = -0.0004
      light.shadow.normalBias = 0.025
      light.shadow.radius = 2.5
    }
    s.add(light, light.target)
  })
  s.add(new THREE.HemisphereLight(raw(0x7288a8), raw(0x3a2c22), o.fill * 0.3 * Math.PI))
  const walls = [0, 1, 2].map(() => new Batch()),
    eb = new Batch(),
    sg = new Batch(),
    op = new Batch(),
    pts: number[] = [],
    pc: number[] = []
  /* where things go: a list of spots around the ground, each facing inwards */
  const ring: [x: number, z: number, ry: number][] = [],
    step = 7.4,
    gap = o.gap
  if (circle) {
    const r = circle + gap + 3.5,
      n = Math.floor((TAU * r) / step)
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU
      ring.push([Math.sin(a) * r, Math.cos(a) * r, a + Math.PI])
    }
  } else {
    const X = halfX + gap + 3,
      Z = halfZ + gap + 5
    for (let z = -Z + 1; z <= Z + 8; z += step) ring.push([-X, z, Math.PI / 2], [X, z, -Math.PI / 2])
    for (let x = -X + step * 0.6; x < X; x += step) {
      ring.push([x, -Z - 3, 0])
      ring.push([x, Z + 13, Math.PI])
    }
  }
  ring.forEach(([x, z, ry], i) => {
    const w = step - 0.3,
      fl = 2 + ((i * 7 + 3) % 4),
      h = fl * 3,
      d = 6,
      k = (i * 5) % 3,
      wb = walls[k]
    wb.at(x, z, ry)
    const box = new THREE.BoxGeometry(w, h, d),
      uv = box.attributes.uv
    for (let q = 0; q < uv.count; q++)
      uv.setXY(q, uv.getX(q) * 0.5 + (i % 4) * 0.25, (uv.getY(q) * fl) / 2 + (i % 2) * 0.5)
    wb.add(box, [0xffffff, 0xe6d9c6, 0xcfdcd8, 0xf0c9b0][i % 4], 0, h / 2 + 2.9, 0).reset()
    b.at(x, z, ry).box(0x5c5048, w + 0.1, 2.9, d - 0.1, 0, 1.45, 0)
    const f = d / 2
    for (let q = 0; q < 2; q++) {
      const sx = -w / 4 + (q * w) / 2,
        n = i * 3 + q,
        sw = w / 2 - 0.5
      sg.at(x, z, ry)
        .add(cell(w / 2 - 0.22, 0.62, 0, (n % 10) * 0.0625, 1, ((n % 10) + 1) * 0.0625), 0xffffff, sx, 3.12, f + 0.16)
        .reset()
      if (n % 5 < 2) {
        const k = n % 6,
          u = (k % 2) * 0.5,
          v = 0.625 + ((k / 2) | 0) * 0.125
        op.at(x, z, ry)
          .add(cell(sw, 2.2, u, v, u + 0.5, v + 0.125), 0xffffff, sx, 1.15, f + 0.07)
          .reset()
        b.box(0x5a3820, sw, 0.8, 0.4, sx, 0.4, f + 0.28).box(0x8a5a34, sw + 0.06, 0.06, 0.5, sx, 0.83, f + 0.3)
        for (let v2 = 0; v2 < 7; v2++)
          b.box(
            [0xe8304f, 0xf7c948, 0x13a08c, 0xfff3dc][(v2 + n) % 4],
            0.15,
            0.34,
            0.03,
            sx - sw / 2 + 0.25 + (v2 * (sw - 0.5)) / 6,
            2.02,
            f + 0.5,
          )
        eb.at(x, z, ry)
          .ball(0xffd98a, 0.07, sx, 2.12, f + 0.4)
          .reset()
      } else {
        b.box([0x2f5c61, 0x6d3a30, 0x454d57, 0x35603f, 0x7a622e][n % 5], sw, 2.2, 0.1, sx, 1.15, f)
        for (let v = 0; v < 11; v++) b.box(0x15181a, sw, 0.022, 0.03, sx, 0.22 + v * 0.19, f + 0.06)
        b.box(0xb9b6aa, 0.2, 0.09, 0.05, sx, 0.22, f + 0.09)
      }
      b.box(0x4a4038, 0.16, 2.9, 0.24, -w / 2 + (q * w) / 2 + 0.1, 1.45, f + 0.05)
    }
    b.box([0xe8304f, 0x138a7e, 0xf0a51e, 0x7a55c8][i % 4], w - 0.3, 0.05, 1.15, 0, 2.64, f + 0.55, 0, 0.3)
      .box([0xb21f3b, 0x0d6460, 0xb87a10, 0x573b96][i % 4], w - 0.3, 0.17, 0.03, 0, 2.38, f + 1.09)
      .box(0x3f3833, w + 0.3, 0.18, d + 0.3, 0, h + 3, 0)
      .box(0x6a5e54, w + 0.3, 0.7, 0.12, 0, h + 3.35, f + 0.1)
    for (let q = 1; q < fl; q += 1 + (i % 2)) {
      b.box(0x57504a, w * 0.46, 0.12, 1, (i % 2 ? 1 : -1) * w * 0.22, 2.9 + q * 3, f + 0.5)
      for (let v = 0; v < 8; v++)
        b.box(
          0x2a2826,
          0.035,
          0.8,
          0.035,
          (i % 2 ? 1 : -1) * w * 0.22 - w * 0.22 + v * w * 0.063,
          3.35 + q * 3,
          f + 0.98,
        )
      b.box(0x2a2826, w * 0.46, 0.05, 0.05, (i % 2 ? 1 : -1) * w * 0.22, 3.75 + q * 3, f + 0.98)
      if ((i + q) % 2)
        for (let v = 0; v < 4; v++)
          b.box(
            [0xe8304f, 0xf4e3c0, 0x4d88c4, 0x13a08c][(v + i) % 4],
            0.42,
            0.62,
            0.03,
            (i % 2 ? 1 : -1) * w * 0.22 - 0.9 + v * 0.56,
            3.5 + q * 3,
            f + 1.05,
          )
    }
    if (i % 3 === 0) b.cyl(0x16191b, 0.6, 0.6, 1.3, w * 0.2, h + 3.8, 0)
    if (i % 4 === 1) {
      const c = Math.cos(ry),
        sn = Math.sin(ry),
        cs = [
          [1, 0.12, 0.16],
          [1, 0.62, 0.08],
          [0.1, 0.9, 0.4],
          [0.15, 0.45, 1],
        ]
      for (let a = 0; a < 12; a++)
        for (let v = 0; v < 13; v++) {
          const lx = -w / 2 + 0.3 + (a * (w - 0.6)) / 11,
            ly = 3.2 + (v * (h - 0.6)) / 12,
            lz = f + 0.2
          pts.push(x + lx * c + lz * sn, ly + Math.sin(a * 1.7) * 0.15, z - lx * sn + lz * c)
          pc.push(...cs[(a + v) % 4])
        }
    }
    b.reset()
  })
  walls.forEach((wb, k) => {
    if (wb.p.length) {
      const t = facade(k)
      s.add(
        wb.mesh(
          new THREE.MeshLambertMaterial({
            map: t.map,
            vertexColors: true,
            emissive: 0xffffff,
            emissiveMap: t.light,
            emissiveIntensity: 0.8,
          }),
        ),
      )
    }
  })
  const sheet = shopSheet()
  s.add(
    sg.mesh(
      new THREE.MeshLambertMaterial({
        map: sheet,
        vertexColors: true,
        emissive: 0xffffff,
        emissiveMap: sheet,
        emissiveIntensity: 0.3,
      }),
    ),
    op.mesh(new THREE.MeshBasicMaterial({ map: sheet, vertexColors: true, color: raw(0xd9d9d9) })),
  )
  /* coloured bulbs hung across the lane, or from pole to pole around a round ground */
  const hung: number[] = [],
    strings: [number[], number[], number, number][] = circle
      ? o.poles.map((p, i) => [p, o.poles[(i + 1) % o.poles.length], 6.4, 1.5])
      : [-0.95, -0.55, -0.15].map((q, i) => [
          [-halfX - gap, q * halfZ],
          [halfX + gap, (q + 0.14) * halfZ],
          o.poleH + 2.5 + i * 0.3,
          1.4,
        ])
  strings.forEach(([a, c, y, sag], n) => {
    const m = Math.round(Math.hypot(a[0] - c[0], a[1] - c[1]) / 0.55)
    for (let k = 0; k <= m; k++) {
      const u = k / m,
        px = lerp(a[0], c[0], u),
        pz = lerp(a[1], c[1], u),
        py = y - Math.sin(u * Math.PI) * sag
      pts.push(px, py, pz)
      pc.push(
        ...[
          [1, 0.12, 0.16],
          [1, 0.62, 0.08],
          [0.1, 0.9, 0.4],
          [0.15, 0.45, 1],
        ][(k + n) % 4],
      )
      if (k) hung.push(px, py + 0.06, pz)
      if (k < m) hung.push(px, py + 0.06, pz)
    }
  })
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3))
  const fairy = new THREE.PointsMaterial({
    size: 0.4,
    toneMapped: false,
    fog: false,
    map: glowTex(),
    color: raw(0xffffff).multiplyScalar(1.6),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  s.add(new THREE.Points(pg, fairy))
  /* ground */
  const gt = canvasTex(512, 512, (g, w) => {
    g.fillStyle = o.dirt
    g.fillRect(0, 0, w, w)
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = pick(['rgba(30,20,12,.13)', 'rgba(255,225,180,.07)', 'rgba(60,45,30,.16)'])
      g.beginPath()
      g.ellipse(rnd(w), rnd(w), rnd(1, 7), rnd(1, 4), rnd(3), 0, TAU)
      g.fill()
    }
  })
  gt.wrapS = gt.wrapT = THREE.RepeatWrapping
  gt.repeat.set(22, 22)
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ map: gt }))
  gr.rotation.x = -Math.PI / 2
  gr.receiveShadow = true
  s.add(gr)
  /* light poles made of bamboo, with clusters of bulbs */
  o.poles.forEach(([x, z], i) => {
    const h = o.poleH,
      ry = Math.atan2(-x, -z)
    b.cyl(0xb8924e, 0.055, 0.08, h, x, h / 2, z)
    for (let q = 1; q < h; q += 0.75) b.cyl(0x8a6a34, 0.078, 0.078, 0.05, x, q, z)
    b.at(x, z, ry)
      .box(0x9a7850, 1, 0.68, 0.06, 0, h - 0.2, 0.08)
      .box(0x6d5236, 1.04, 0.05, 0.09, 0, h + 0.13, 0.09)
      .box(0x6d5236, 1.04, 0.05, 0.09, 0, h - 0.53, 0.09)
      .reset()
    eb.at(x, z, ry)
    eb.box(0xff9c2e, 0.9, 0.58, 0.05, 0, h - 0.2, 0.14)
    for (let q = 0; q < 6; q++) eb.ball(0xffcf7a, 0.07, ((q % 3) - 1) * 0.28, h - 0.05 - ((q / 3) | 0) * 0.3, 0.2)
    eb.reset()
    const cg = new THREE.CylinderGeometry(0.35, h * 0.5, h, 24, 1, true)
    cg.translate(0, -h / 2, 0)
    const cone = new THREE.Mesh(
      cg,
      new THREE.MeshBasicMaterial({
        map: beamTex(),
        color: raw(0xff9d3c),
        transparent: true,
        opacity: 0.07,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    )
    cone.position.set(x, h - 0.2, z)
    cone.rotation.set(0, ry, 0, 'YXZ')
    cone.rotation.x = -0.42
    s.add(cone)
    s.add(glow(0xff9a35, o.glow * 0.95, x * 0.97, h - 0.2, z * 0.97, 0.75))
    s.add(glow(0xff8a2a, o.glow * 3, x, h - 0.3, z, 0.07))
    if (i < (stage.low ? 2 : 4)) {
      const l = new THREE.PointLight(raw(0xffbe74), lampPower(o.bulb, o.reach), o.reach, 1)
      l.position.set(x * 0.94, h - 0.3, z * 0.94)
      s.add(l)
    }
  })
  /* tangled wires */
  const lp: number[] = []
  const inside = (x: number, z: number) =>
    circle ? Math.hypot(x, z) < circle : Math.abs(x) < halfX + 0.5 && Math.abs(z) < halfZ + 12
  for (let i = 0; i < 60; i++) {
    const a = ring[(i * 3) % ring.length],
      c = ring[(i * 3 + 2 + (i % 5)) % ring.length]
    if ([0.2, 0.35, 0.5, 0.65, 0.8].some((u) => inside(lerp(a[0], c[0], u) * 0.93, lerp(a[1], c[1], u) * 0.93)))
      continue
    const ya = rnd(6, 9),
      yb = rnd(6, 9)
    for (let k = 0; k < 14; k++)
      [k, k + 1].forEach((q) => {
        const u = q / 14
        lp.push(
          lerp(a[0], c[0], u) * 0.93,
          lerp(ya, yb, u) - Math.sin(u * Math.PI) * 1.2 + 1.5,
          lerp(a[1], c[1], u) * 0.93,
        )
      })
  }
  lp.push(...hung)
  const lg = new THREE.BufferGeometry()
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3))
  s.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x0b1112 })))
  o.props.forEach(([k, ...a]) => {
    props[k](b, ...a)
    if (k === 'pitha') s.add(glow(0xff7a30, 1.7, a[0], 0.45, a[1], 0.8))
    if (k === 'tea') {
      s.add(glow(0xffc873, 2.4, a[0], 2, a[1], 0.6))
    }
  })
  {
    const { text, back, front, width: w, x, y, z } = o.sign,
      ry = 0
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, (w * 160) / 1024),
      new THREE.MeshLambertMaterial({ map: sign(text, back, front), side: THREE.DoubleSide, fog: false }),
    )
    m.position.set(x, y, z)
    m.rotation.y = ry
    s.add(m)
    ;[-1, 1].forEach((q) =>
      b.cyl(
        0xb8924e,
        0.045,
        0.055,
        y + w * 0.09,
        x + (Math.cos(ry) * q * w) / 2,
        (y + w * 0.09) / 2,
        z - (Math.sin(ry) * q * w) / 2,
      ),
    )
  }
  if (o.art) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 2.2),
      new THREE.MeshLambertMaterial({ map: artPanel(), emissive: raw(0x2a2420) }),
    )
    const [ax, ay, az, turn] = o.art
    m.position.set(ax, ay, az)
    m.rotation.y = turn
    s.add(m)
  }
  s.add(
    eb.mesh(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: raw(0xffffff).multiplyScalar(1.7),
        toneMapped: false,
        fog: false,
      }),
    ),
  )
  const st = b.mesh()
  st.castShadow = false
  st.receiveShadow = true
  s.add(st)
  /* slow fog banks */
  const fogBanks: Street['fogBanks'] = []
  for (let i = 0; i < (stage.low ? 7 : 14); i++) {
    const a = i * 2.4,
      r = R * rnd(0.55, 1.25),
      m = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex(),
          color: raw(0xa9a7a6),
          opacity: 0.04,
          transparent: true,
          depthWrite: false,
        }),
      )
    m.scale.set(R * 1.3, R * 0.42, 1)
    m.position.set(Math.sin(a) * r, rnd(1.4, 4), Math.cos(a) * r)
    fogBanks.push({ sprite: m, angle: a, radius: r })
    s.add(m)
  }
  const moon = glow(0xdce9df, 26, -45, 62, -95, 0.5)
  s.add(moon, glow(0xf4f5e6, 8, -45, 62, -95, 1))
  return { scene: s, fairy, fogBanks, crowd: new Crowd(s, o.people) }
}

/** Rows of people. Each row runs from [x1, z1] to [x2, z2]; `density` thins the crowd on slow devices. */
export type Row = { from: [number, number]; to: [number, number]; facing: number; height?: number; sit?: boolean }
export const rowsOfPeople = (rows: Row[], n: number) => {
  const out: Spectator[] = []
  rows.forEach(({ from: [x1, z1], to: [x2, z2], facing: ry, height = 0, sit = false }) => {
    const l = Math.hypot(x2 - x1, z2 - z1),
      m = Math.max(1, Math.round((l / 0.85) * n))
    for (let i = 0; i < m; i++) {
      const u = (i + rnd(0.2, 0.8)) / m
      out.push({
        x: lerp(x1, x2, u) + rnd(-0.12, 0.12),
        z: lerp(z1, z2, u) + rnd(-0.12, 0.12),
        facing: ry + rnd(-0.25, 0.25),
        height,
        sit,
      })
    }
  })
  return out
}
