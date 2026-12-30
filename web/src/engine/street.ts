/** Builds the lane: houses, shops, lamps, wires, tea stall, rickshaw and the crowd. */
import * as THREE from 'three'
import { lerp, rnd, TAU } from '../game/maths'
import { Batch } from './batch'
import { Crowd } from './crowd'
import type { Spectator } from './crowd'
import { props } from './props'
import type { Kit } from './props'
import { raw, stage } from './stage'
import { artPanel, beamTex, cell, facade, glow, glowTex, shopSheet, sign, soil } from './textures'

type PropName = keyof typeof props

export type StreetOptions = {
  /** The play area: a rectangle for a lane, or a circle for cricket. */
  shape: { kind: 'lane'; halfX: number; halfZ: number } | { kind: 'round'; radius: number }
  /** How far the houses stand back from the play area. */
  gap: number
  fog: number
  poleH: number
  /** Size of the glow around the lamps, and how far they reach. */
  glow: number
  reach: number
  /** The lamps that light the game. Each hangs at x, z and shines at tx, tz. The first two cast the long shadows. */
  lamps: { x: number; z: number; tx: number; tz: number }[]
  /** Strength of those lamps, and of the faint light from the sky. */
  lamp: number
  fill: number
  dirt: string
  poles: [x: number, z: number][]
  /** A wall has two ends, so it takes a second x and z instead of a turn. */
  props: (
    | [name: Exclude<PropName, 'wall'>, x: number, z: number, ry?: number]
    | [name: 'wall', x: number, z: number, x2: number, z2: number]
  )[]
  sign: { text: string; back: string; front: string; width: number; x: number; y: number; z: number }
  /** Where the rickshaw-art panel hangs, and how it is turned. */
  art?: [x: number, y: number, z: number, ry: number]
  /** A road that crosses behind a lane, at this z. Rickshaws and people pass along it. */
  road?: number
  /** Paths of the rickshaws that drive past. */
  traffic: { from: [x: number, z: number]; to: [x: number, z: number] }[]
  people: Spectator[]
}
export type Street = {
  scene: THREE.Scene
  crowd: Crowd
  /** Moves everything that is alive in the street. Called once per picture. */
  tick(dt: number, time: number): void
}

export const buildStreet = (o: StreetOptions): Street => {
  const s = new THREE.Scene(),
    b = new Batch(),
    fogC = 0x2d2a28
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
  s.add(new THREE.HemisphereLight(raw(0x8290a8), raw(0x3a2c22), o.fill * 0.3 * Math.PI))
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
    // Where a road crosses, leave out the last houses at the sides and make the far row longer.
    const wide = o.road === undefined ? 0 : step * 2
    for (let z = -Z + 1 + (wide ? step : 0); z <= Z + 8; z += step)
      ring.push([-X, z, Math.PI / 2], [X, z, -Math.PI / 2])
    for (let x = -X + step * 0.6 - wide; x < X + wide; x += step) {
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
            color: raw(0xb0a89e),
            emissiveIntensity: 0.42,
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
        emissiveIntensity: 0.2,
      }),
    ),
    op.mesh(new THREE.MeshBasicMaterial({ map: sheet, vertexColors: true, color: raw(0x8f867a) })),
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
    size: 0.68,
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
  const gt = soil(o.dirt, 1024, 1024, 0.9)
  gt.wrapS = gt.wrapT = THREE.RepeatWrapping
  gt.repeat.set(12, 12)
  const gr = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200, 16, 16),
    new THREE.MeshLambertMaterial({ map: gt, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }),
  )
  gr.rotation.x = -Math.PI / 2
  // A little below the courts, or the two surfaces would flicker through each other.
  gr.position.y = -0.02
  gr.receiveShadow = true
  s.add(gr)
  /* light poles made of bamboo, with clusters of bulbs */
  o.poles.forEach(([x, z]) => {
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
    eb.box(0xffb45a, 0.9, 0.58, 0.05, 0, h - 0.2, 0.14)
    for (let q = 0; q < 6; q++) eb.ball(0xfff2d0, 0.07, ((q % 3) - 1) * 0.28, h - 0.05 - ((q / 3) | 0) * 0.3, 0.2)
    eb.reset()
    const cg = new THREE.CylinderGeometry(0.35, h * 0.5, h, 24, 1, true)
    cg.translate(0, -h / 2, 0)
    const cone = new THREE.Mesh(
      cg,
      new THREE.MeshBasicMaterial({
        map: beamTex(),
        color: raw(0xff9d3c),
        transparent: true,
        opacity: 0.045,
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
    s.add(glow(0xff9a35, o.glow * 0.62, x * 0.97, h - 0.2, z * 0.97, 0.7))
    // A small, almost white centre makes the bulbs look hot.
    s.add(glow(0xfff0cc, o.glow * 0.3, x * 0.95, h - 0.2, z * 0.95, 0.9))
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
  /* stalls, walls and everything they light up */
  const steams: { sprite: THREE.Sprite; x: number; y: number; z: number; age: number }[] = [],
    lit: THREE.PointLight[] = [],
    spotOf = (x: number, z: number, ry: number, right: number, forward: number) =>
      [x + right * Math.cos(ry) + forward * Math.sin(ry), z - right * Math.sin(ry) + forward * Math.cos(ry)] as const
  const kit: Kit = {
    stalls: 0,
    sign(text, width, x, y, z, ry, forward) {
      const [sx, sz] = spotOf(x, z, ry, 0, forward),
        [back, front] = kit.stalls % 2 ? ['#0f5c4c', '#ffe9a8'] : ['#8d1f33', '#fff1cf'],
        map = sign(text, back, front),
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(width, (width * 160) / 1024),
          new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 }),
        )
      m.position.set(sx, y, sz)
      m.rotation.y = ry
      s.add(m)
    },
    bulb(x, y, z, ry, right, forward) {
      const [lx, lz] = spotOf(x, z, ry, right, forward)
      eb.ball(0xffd08a, 0.055, lx, y, lz)
      lp.push(lx, y, lz, lx, y + 0.4, lz)
      s.add(glow(0xffa850, 1.5, lx, y, lz, 0.75))
      if (stage.low) return
      const light = new THREE.PointLight(raw(0xffa95c), 7.5, 7, 1.4)
      light.position.set(lx, y - 0.1, lz)
      lit.push(light)
      s.add(light)
    },
    steam(x, y, z, ry, right, forward) {
      const [px, pz] = spotOf(x, z, ry, right, forward)
      for (let i = 0; i < 6; i++) {
        const sprite = glow(0xb9b2a8, 0.2, px, y, pz, 0)
        steams.push({ sprite, x: px, y, z: pz, age: i / 6 })
        s.add(sprite)
      }
    },
    ember(x, y, z, ry, right, forward) {
      const [px, pz] = spotOf(x, z, ry, right, forward)
      s.add(glow(0xff6a20, 0.9, px, y, pz, 0.7))
    },
  }
  for (const prop of o.props) {
    if (prop[0] === 'wall') props.wall(b, kit, prop[1], prop[2], prop[3], prop[4])
    else props[prop[0]](b, kit, prop[1], prop[2], prop[3])
  }
  lp.push(...hung)
  const lg = new THREE.BufferGeometry()
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3))
  s.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x0b1112 })))
  {
    const { text, back, front, width: w, x, y, z } = o.sign,
      ry = 0
    const map = sign(text, back, front)
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, (w * 160) / 1024),
      new THREE.MeshLambertMaterial({
        map,
        emissive: 0xffffff,
        emissiveMap: map,
        emissiveIntensity: 0.4,
        side: THREE.DoubleSide,
        fog: false,
      }),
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
  const fogBanks: { sprite: THREE.Sprite; angle: number; radius: number }[] = []
  for (let i = 0; i < (stage.low ? 4 : 7); i++) {
    const a = i * 2.4,
      r = R * rnd(0.55, 1.25),
      m = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex(),
          color: raw(0xa9a7a6),
          opacity: 0.03,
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
  /* rickshaws: the driver is one of the people, and the rickshaw follows them */
  const drivers = o.traffic.map(({ from: [x, z], to }): Spectator => ({
    x,
    z,
    to,
    facing: 0,
    height: 0.98,
    sit: false,
    job: 'ride',
  }))
  const crowd = new Crowd(s, [...o.people, ...drivers])
  const rickshaws = drivers.map((_, i) => {
    const shape = new Batch()
    props.rickshaw(shape, null, 0, 0)
    const m = shape.mesh()
    m.add(glow(0xffc070, 0.7, 0, 0.95, 1.5, 0.8))
    s.add(m)
    return { m, driver: crowd.people[o.people.length + i] }
  })
  const tick = (dt: number, time: number) => {
    crowd.update(dt, time)
    fairy.opacity = 0.75 + Math.sin(time * 2.4) * 0.25
    for (const bank of fogBanks) {
      bank.angle += dt * 0.012
      bank.sprite.position.x = Math.sin(bank.angle) * bank.radius
      bank.sprite.position.z = Math.cos(bank.angle) * bank.radius
    }
    for (const puff of steams) {
      puff.age = (puff.age + dt * 0.42) % 1
      const a = puff.age
      puff.sprite.position.set(puff.x + Math.sin(time * 1.3 + a * 5) * 0.09 * a, puff.y + a * 0.75, puff.z)
      puff.sprite.scale.setScalar(0.12 + a * 0.42)
      puff.sprite.material.opacity = Math.sin(a * Math.PI) * 0.3
    }
    // Old bulbs are never quite steady.
    lit.forEach((light, i) => {
      light.intensity = 7.5 + Math.sin(time * 11 + i * 3) * 0.25 + Math.sin(time * 27 + i) * 0.2
    })
    for (const { m, driver } of rickshaws) {
      m.position.set(driver.x - Math.sin(driver.facing) * 0.5, 0, driver.z - Math.cos(driver.facing) * 0.5)
      m.rotation.y = driver.facing
    }
  }
  return { scene: s, crowd, tick }
}

type Row = {
  from: [x: number, z: number]
  to: [x: number, z: number]
  facing: number
  /** Ground height, or seat height for people who sit. */
  height?: number
  sit?: boolean
  /** Metres between people. */
  every?: number
}
/** Loose rows of people with natural gaps; `density` thins the crowd on slow devices. */
export const rowsOfPeople = (rows: Row[], density: number): Spectator[] =>
  rows.flatMap(({ from, to, facing, sit = false, height = sit ? 0.42 : 0, every = 0.8 }) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    const list: Spectator[] = []
    for (let d = rnd(0.3); d < length; d += (every * rnd(0.75, 1.5)) / density) {
      const u = d / length
      const loose = sit ? 0.03 : 0.22
      list.push({
        x: lerp(from[0], to[0], u) + rnd(-loose, loose),
        z: lerp(from[1], to[1], u) + rnd(-loose, loose),
        facing: facing + rnd(-0.25, 0.25),
        height,
        sit,
      })
    }
    return list
  })
/** The people of one tea stall that stands at x, z and is turned by ry: the seller and the customers. */
export const teaPeople = (x: number, z: number, ry: number): Spectator[] => {
  const at = (right: number, forward: number, turn: number, extra: Partial<Spectator> = {}): Spectator => ({
    x: x + right * Math.cos(ry) + forward * Math.sin(ry),
    z: z - right * Math.sin(ry) + forward * Math.cos(ry),
    facing: ry + turn,
    height: 0,
    sit: false,
    job: 'tea',
    ...extra,
  })
  return [
    at(-0.35, -0.05, 0, { job: 'seller' }),
    at(-0.35, 1.75, 0.2, { sit: true, height: 0.42 }),
    at(0.65, 1.75, -0.3, { sit: true, height: 0.42, job: 'watch' }),
    at(1.35, 1.25, -2.5),
  ]
}
/** People walking up and down, each between x1, z1 and x2, z2. */
export const walkers = (paths: [x1: number, z1: number, x2: number, z2: number][]): Spectator[] =>
  paths.map(([x, z, x2, z2]) => ({ x, z, to: [x2, z2], facing: 0, height: 0, sit: false, job: 'walk' }))
