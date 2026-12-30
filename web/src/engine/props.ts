/** Things that stand in the lane: tea stalls, rickshaws, walls, chairs, trees and a sleepy dog. */
import * as THREE from 'three'
import { lerp, rnd, TAU } from '../game/maths'
import { Batch, vec } from './batch'

/* ---------- street furniture ---------- */
/** What a prop may add to the street besides its shape. Positions are the prop's own spot plus an offset. */
export type Kit = {
  stalls: number
  sign(text: string, width: number, x: number, y: number, z: number, ry: number, forward: number): void
  bulb(x: number, y: number, z: number, ry: number, right: number, forward: number): void
  steam(x: number, y: number, z: number, ry: number, right: number, forward: number): void
  ember(x: number, y: number, z: number, ry: number, right: number, forward: number): void
}
/** "Uncle's tea shop" and the sign every shopkeeper hangs: "Please do not embarrass us by asking for credit". */
const TEA_SIGNS = ['মামার টং · চা ৫ টাকা', 'বাকি চাহিয়া লজ্জা দিবেন না']

export const props = {
  /** A tong: the little tea shop found on almost every lane. */
  tea(b: Batch, kit: Kit, x: number, z: number, ry = 0) {
    const text = TEA_SIGNS[kit.stalls++ % TEA_SIGNS.length]
    b.at(x, z, ry)
    const wood = 0x6b4226,
      dark = 0x4a2d1a,
      pole = 0x9a763c
    /* frame, back and half walls of rough planks */
    for (const px of [-1.4, 1.4])
      b.cyl(pole, 0.045, 0.05, 2.5, px, 1.25, 0.75).cyl(pole, 0.045, 0.05, 2.2, px, 1.1, -0.75)
    for (let i = 0; i < 9; i++) b.box(i % 2 ? wood : dark, 0.31, 1.9, 0.04, -1.25 + i * 0.3125, 0.98, -0.78)
    for (const px of [-1.42, 1.42])
      for (let i = 0; i < 4; i++) b.box(i % 2 ? dark : wood, 0.04, 1, 0.36, px, 0.55, -0.6 + i * 0.37)
    /* tin roof: ridges that catch the light */
    for (let i = 0; i < 22; i++)
      b.box(i % 2 ? 0x6d7478 : 0x8f979a, 0.15, 0.04, 2.2, -1.6 + i * 0.152, 2.42 + (i % 2) * 0.02, 0.1, 0, 0.14)
    /* counter */
    b.box(wood, 2.7, 0.8, 0.5, 0, 0.4, 0.62).box(0x9a6a3a, 2.84, 0.06, 0.66, 0, 0.83, 0.64)
    for (let i = 0; i < 9; i++) b.box(dark, 0.02, 0.76, 0.02, -1.25 + i * 0.3125, 0.4, 0.88)
    /* clay stove with two kettles */
    b.cyl(0x8a4a2c, 0.2, 0.24, 0.16, -0.95, 0.94, 0.62).cyl(0xff7a22, 0.13, 0.13, 0.02, -0.95, 1.02, 0.62)
    b.cyl(0xb4bcbf, 0.1, 0.19, 0.22, -0.95, 1.14, 0.62)
      .cyl(0x9aa2a6, 0.105, 0.105, 0.03, -0.95, 1.26, 0.62)
      .ball(0x2b2b2b, 0.03, -0.95, 1.3, 0.62)
      .cyl(0xb4bcbf, 0.018, 0.035, 0.24, -0.74, 1.17, 0.62, 0, 0, -0.85)
    b.add(new THREE.TorusGeometry(0.12, 0.012, 5, 12, Math.PI), 0x2b2b2b, -0.95, 1.26, 0.62)
    b.cyl(0x3a3f42, 0.12, 0.15, 0.2, -0.5, 0.96, 0.6).cyl(0x3a3f42, 0.014, 0.026, 0.18, -0.34, 1, 0.6, 0, 0, -0.85)
    /* tray of glasses, some already filled */
    b.cyl(0xc9ced0, 0.24, 0.24, 0.02, 0, 0.87, 0.68, 0, 0, 0, 16)
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 6,
        r = i === 6 ? 0 : 0.15
      b.cyl(i % 3 ? 0xc8752a : 0xdfe8e6, 0.034, 0.026, 0.09, Math.cos(a) * r, 0.92, 0.68 + Math.sin(a) * r)
    }
    /* jars of biscuits, toast and sweets */
    ;[0xd9a55a, 0xb8743a, 0xe8304f, 0xf0d28a, 0x7a4a28].forEach((c, i) => {
      const jx = 0.42 + i * 0.2
      b.cyl(c, 0.08, 0.08, 0.2, jx, 0.96, 0.66).cyl(0xc02a3a, 0.084, 0.084, 0.04, jx, 1.08, 0.66)
    })
    /* two shelves at the back: tins, packets and bottles */
    for (const sy of [1.25, 1.62]) {
      b.box(0x8a5a34, 2.6, 0.04, 0.26, 0, sy, -0.62)
      for (let i = 0; i < 13; i++) {
        const c = [0xe8304f, 0xf7c948, 0x13a08c, 0xfff3dc, 0x4d88c4, 0xd0701c][(i * 5 + (sy > 1.5 ? 2 : 0)) % 6],
          h = 0.13 + ((i * 7) % 5) * 0.025
        if (i % 3) b.box(c, 0.13, h, 0.1, -1.2 + i * 0.2, sy + 0.02 + h / 2, -0.62)
        else b.cyl(c, 0.035, 0.045, h + 0.05, -1.2 + i * 0.2, sy + 0.045 + h / 2, -0.62)
      }
    }
    /* chips packets on strings and a bunch of bananas */
    for (let i = 0; i < 12; i++)
      b.box(
        [0xe8304f, 0xf7c948, 0x13a08c, 0xff8a2a][i % 4],
        0.15,
        0.2,
        0.03,
        -0.55 + (i % 6) * 0.2,
        2.06 - ((i / 6) | 0) * 0.23,
        0.98,
      )
    for (let i = 0; i < 6; i++)
      b.cyl(
        0xe8c22e,
        0.022,
        0.02,
        0.2,
        1.02 + (i % 3) * 0.05,
        1.86 - ((i / 3) | 0) * 0.08,
        0.96,
        0,
        0.25,
        (i - 2.5) * 0.12,
      )
    /* benches, water jar and a crate */
    for (const [bx, bz, turn] of [
      [0.2, 1.75, 0],
      [-1.95, 0.9, Math.PI / 2],
    ]) {
      const c = Math.cos(turn),
        n = Math.sin(turn)
      b.box(0x8a5a34, 1.9, 0.06, 0.32, bx, 0.42, bz, turn)
      for (const e of [-0.8, 0.8]) b.box(dark, 0.07, 0.4, 0.28, bx + e * c, 0.2, bz - e * n, turn)
    }
    b.ball(0x9c5130, 0.24, 1.75, 0.24, 0.5).cyl(0x9c5130, 0.1, 0.13, 0.12, 1.75, 0.5, 0.5)
    b.box(0xc0392b, 0.44, 0.28, 0.3, 1.8, 0.14, 1.05)
    b.reset()
    kit.sign(text, 2.9, x, 2.62, z, ry, 1.12)
    kit.bulb(x, 1.98, z, ry, 0.25, 0.35)
    kit.steam(x, 1.36, z, ry, -0.95, 0.62)
    kit.steam(x, 1.0, z, ry, 0, 0.68)
    kit.ember(x, 1.0, z, ry, -0.95, 0.8)
  },
  /** A low brick wall from x, z to x2, z2: the best seats in the lane. */
  wall(b: Batch, _kit: Kit, x: number, z: number, x2 = x, z2 = z) {
    const length = Math.hypot(x2 - x, z2 - z),
      turn = Math.atan2(x2 - x, z2 - z),
      n = Math.max(1, Math.round(length / 0.5))
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5 + (row % 2 ? 0.25 : 0)) / n
        b.box(
          [0x7a3b2a, 0x8a4632, 0x6c3325, 0x824030][(i * 3 + row * 5) % 4],
          0.36,
          0.115,
          length / n - 0.02,
          lerp(x, x2, Math.min(u, 1)),
          0.065 + row * 0.122,
          lerp(z, z2, Math.min(u, 1)),
          turn,
        )
      }
    b.box(0x9a8c7c, 0.44, 0.05, length, (x + x2) / 2, 0.39, (z + z2) / 2, turn)
  },
  /** A plastic chair. */
  chair(b: Batch, _kit: Kit, x: number, z: number, ry = 0) {
    const c = [0x1c8a5a, 0xb8324a, 0x2f6fb0, 0xc06a9a][Math.abs(Math.round(x * 7 + z * 3)) % 4]
    b.at(x, z, ry).box(c, 0.44, 0.04, 0.42, 0, 0.4, 0).box(c, 0.44, 0.42, 0.04, 0, 0.64, -0.2, 0, -0.12)
    for (const [lx, lz] of [
      [-0.19, -0.18],
      [0.19, -0.18],
      [-0.19, 0.18],
      [0.19, 0.18],
    ])
      b.cyl(c, 0.018, 0.022, 0.4, lx, 0.2, lz)
    b.reset()
  },
  /** Winter rice cakes, steamed over a clay stove. */
  pitha(b: Batch, kit: Kit, x: number, z: number, ry = 0) {
    kit.steam(x, 0.6, z, ry, 0, 0)
    kit.steam(x, 0.55, z, ry, 0.85, 0.1)
    kit.ember(x, 0.4, z, ry, 0, 0)
    b.at(x, z, ry)
    b.cyl(0x9c5130, 0.34, 0.42, 0.42, 0, 0.21, 0)
      .cyl(0x241b18, 0.3, 0.3, 0.06, 0, 0.45, 0)
      .cyl(0x9c5130, 0.3, 0.36, 0.38, 0.85, 0.19, 0.1)
      .ball(0xf4ead2, 0.16, 0.85, 0.42, 0.1, vec(1, 0.5, 1))
      .box(0x7a4a28, 1, 0.3, 0.5, -0.95, 0.15, 0.1)
    for (let i = 0; i < 5; i++) b.ball(0xf4ead2, 0.09, -1.3 + i * 0.17, 0.34, 0.1, vec(1, 0.45, 1))
    b.reset()
  },
  rickshaw(b: Batch, _kit: Kit | null, x: number, z: number, ry = 0) {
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
  tree(b: Batch, _kit: Kit | null, x: number, z: number) {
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
  dog(b: Batch, _kit: Kit | null, x: number, z: number, ry = 0) {
    b.at(x, z, ry)
      .ball(0xa8743f, 0.24, 0, 0.17, 0, vec(1.6, 0.75, 1))
      .ball(0xa8743f, 0.13, 0.42, 0.16, 0.1)
      .box(0x6b4524, 0.05, 0.08, 0.03, 0.42, 0.29, 0.04)
      .box(0x6b4524, 0.05, 0.08, 0.03, 0.42, 0.29, 0.17)
      .cyl(0xa8743f, 0.03, 0.02, 0.34, -0.42, 0.1, 0.12, 0.6, 0, 1.4)
      .reset()
  },
}
