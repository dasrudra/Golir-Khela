/** Everything that looks painted: walls, windows, shop signs, rickshaw art and glows. No image files. */
import * as THREE from 'three'
import { pick, rnd, TAU } from '../game/maths'
import { raw } from './stage'

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void
const context = (c: HTMLCanvasElement) => {
  const g = c.getContext('2d')
  if (!g) throw new Error('2D canvas is not available')
  return g
}
/** A texture painted in code. */
export const canvasTex = (w: number, h: number, draw: Draw) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(context(c), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  // Keeps signs and court lines sharp when seen at an angle.
  t.anisotropy = 8
  return t
}

let glowSheet: THREE.CanvasTexture | undefined,
  beamSheet: THREE.CanvasTexture | undefined,
  shopsSheet: THREE.CanvasTexture | undefined
export const glowTex = () =>
  (glowSheet ??= canvasTex(64, 64, (g, w) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    r.addColorStop(0, 'rgba(255,255,255,1)')
    r.addColorStop(0.25, 'rgba(255,255,255,.45)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, w, w)
  }))
/** Bare earth: soft patches, grit and small footprints. `rough` runs from 0 to 1. */
export const soil = (base: string, w: number, h: number, rough = 0.6) =>
  canvasTex(w, h, (g) => {
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
    const area = (w * h) / (1024 * 1024)
    for (let i = 0; i < 90 * area; i++) {
      const x = rnd(w),
        y = rnd(h),
        r = rnd(40, 190),
        tone = pick(['38,24,14', '38,24,14', '255,226,180'])
      // A patch that crosses an edge comes back on the other side, so tiles join without a seam.
      for (const dx of [-w, 0, w])
        for (const dy of [-h, 0, h]) {
          const px = x + dx,
            py = y + dy
          if (px + r < 0 || px - r > w || py + r < 0 || py - r > h) continue
          const soft = g.createRadialGradient(px, py, 0, px, py, r)
          soft.addColorStop(0, `rgba(${tone},${0.17 * rough})`)
          soft.addColorStop(1, `rgba(${tone},0)`)
          g.fillStyle = soft
          g.fillRect(px - r, py - r, r * 2, r * 2)
        }
    }
    for (let i = 0; i < 9000 * area; i++) {
      g.fillStyle = pick(['rgba(30,18,10,.2)', 'rgba(255,232,196,.13)', 'rgba(60,42,26,.22)'])
      const size = rnd(1, 3.2)
      g.fillRect(rnd(w), rnd(h), size, size * rnd(0.5, 1))
    }
    for (let i = 0; i < 260 * area; i++) {
      g.fillStyle = `rgba(40,25,14,${rnd(0.05, 0.16) * rough})`
      g.beginPath()
      g.ellipse(rnd(w), rnd(h), rnd(4, 9), rnd(2, 4), rnd(TAU), 0, TAU)
      g.fill()
    }
  })
/** Light that fades towards the ground. */
export const beamTex = () =>
  (beamSheet ??= canvasTex(4, 128, (g, w, h) => {
    const r = g.createLinearGradient(0, 0, 0, h)
    r.addColorStop(0, '#fff')
    r.addColorStop(0.35, '#777')
    r.addColorStop(1, '#000')
    g.fillStyle = r
    g.fillRect(0, 0, w, h)
  }))
/** A round spot of light that always faces the camera. */
export const glow = (c: number, s: number, x: number, y: number, z: number, o = 1) => {
  const m = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex(),
      color: raw(c),
      opacity: o,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  )
  m.scale.set(s, s, 1)
  m.position.set(x, y, z)
  return m
}

/** Signs are drawn at once, then again when the Bangla web font has arrived. */
const redrawWithFont = (t: THREE.CanvasTexture<HTMLCanvasElement>, font: string, text: string, draw: Draw) => {
  document.fonts
    .load(font, text)
    .then(() => {
      draw(context(t.image), t.image.width, t.image.height)
      t.needsUpdate = true
    })
    .catch(() => {})
}

/* front of a flat block: a sheet of four windows across and two storeys, plus a second sheet that holds only the light */
export const facade = (kind: number) => {
  const S = 1024,
    c2 = document.createElement('canvas')
  c2.width = c2.height = S
  const e = context(c2)
  e.fillStyle = '#000'
  e.fillRect(0, 0, S, S)
  const wall = ['#776b60', '#566d6a', '#855f50'][kind]
  const map = canvasTex(S, S, (g) => {
    g.fillStyle = wall
    g.fillRect(0, 0, S, S)
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${pick(['15,18,20', '15,18,20', '225,205,180'])},${rnd(0.02, 0.08)})`
      g.fillRect(rnd(S), rnd(S), rnd(6, 90), rnd(20, 220))
    }
    /* plaster that has fallen away from the brick */
    for (let p = 0; p < 3; p++) {
      const x = rnd(S - 160),
        y = pick([20, 460, 540, 940])
      for (let r = 0; r < 5; r++)
        for (let q = 0; q < 6; q++)
          if (Math.random() < 0.8 - Math.abs(r - 2) * 0.18) {
            g.fillStyle = pick(['#7d3f2e', '#8a4a35', '#6d3728'])
            g.fillRect(x + q * 25 + (r % 2) * 12, y + r * 13, 23, 11)
          }
    }
    ;[0, 512].forEach((y0) => {
      g.fillStyle = 'rgba(0,0,0,.35)'
      g.fillRect(0, y0 + 492, S, 20)
      g.fillStyle = 'rgba(255,240,215,.13)'
      g.fillRect(0, y0 + 486, S, 6)
      for (let i = 0; i < 4; i++) {
        const x = 50 + i * 256,
          y = y0 + 140,
          w = 156,
          h = 226,
          lit = Math.random() < 0.45,
          warm = Math.random() < 0.75
        g.fillStyle = '#231d19'
        g.fillRect(x - 9, y - 9, w + 18, h + 18)
        const gr = g.createLinearGradient(0, y, 0, y + h)
        gr.addColorStop(0, lit ? (warm ? '#ffd990' : '#d9efe8') : '#15242b')
        gr.addColorStop(1, lit ? (warm ? '#c8782f' : '#6fa79d') : '#0b1418')
        g.fillStyle = gr
        g.fillRect(x, y, w, h)
        if (lit) {
          e.fillStyle = gr
          e.fillRect(x, y, w, h)
        }
        if (Math.random() < 0.75) {
          const cc = pick(['#a3324b', '#2a7f79', '#b9692a', '#5b4a86', '#8a8f4a']),
            cw = rnd(30, 62)
          ;(
            [
              [x, cw],
              [x + w - cw * 0.8, cw * 0.8],
            ] as const
          ).forEach(([a, b]) => {
            g.fillStyle = cc
            g.fillRect(a, y, b, h)
            e.fillStyle = lit ? cc : '#000'
            e.globalAlpha = 0.6
            e.fillRect(a, y, b, h)
            e.globalAlpha = 1
            for (let k = 0; k < b; k += 9) {
              g.fillStyle = 'rgba(0,0,0,.2)'
              g.fillRect(a + k, y, 3, h)
            }
          })
        }
        if (lit && Math.random() < 0.3)
          [g, e].forEach((q) => {
            q.fillStyle = '#1a1210'
            q.beginPath()
            q.arc(x + w * 0.55, y + h * 0.52, 17, 0, TAU)
            q.fill()
            q.fillRect(x + w * 0.55 - 31, y + h * 0.6, 62, h * 0.4)
          })
        ;[g, e].forEach((q) => {
          q.strokeStyle = '#0f0c0b'
          q.lineWidth = 4
          q.beginPath()
          if (i % 2)
            for (let k = -h; k < w; k += 24) {
              q.moveTo(x + Math.max(0, k), y + Math.max(0, -k))
              q.lineTo(x + Math.min(w, k + h), y + Math.min(h, w - k))
              q.moveTo(x + Math.max(0, k), y + h - Math.max(0, -k))
              q.lineTo(x + Math.min(w, k + h), y + h - Math.min(h, w - k))
            }
          else {
            for (let k = 1; k < 8; k++) {
              q.moveTo(x + (k * w) / 8, y)
              q.lineTo(x + (k * w) / 8, y + h)
            }
            q.moveTo(x, y + h * 0.33)
            q.lineTo(x + w, y + h * 0.33)
            q.moveTo(x, y + h * 0.66)
            q.lineTo(x + w, y + h * 0.66)
          }
          q.stroke()
        })
        g.fillStyle = '#4d443c'
        g.fillRect(x - 24, y - 36, w + 48, 17)
        g.fillStyle = 'rgba(0,0,0,.38)'
        g.fillRect(x - 24, y - 19, w + 48, 12)
        g.fillStyle = 'rgba(255,240,215,.2)'
        g.fillRect(x - 16, y + h + 10, w + 32, 8)
        g.fillStyle = 'rgba(12,14,14,.2)'
        g.fillRect(x - 6, y + h + 18, 16, 90)
        g.fillRect(x + w - 12, y + h + 18, 12, 62)
      }
      g.fillStyle = '#2b2a29'
      g.fillRect(242, y0, 9, 512)
      g.fillStyle = '#b9b6aa'
      g.fillRect(730, y0 + 380, 74, 52)
      g.fillStyle = '#4a4a48'
      g.beginPath()
      g.arc(757, y0 + 406, 20, 0, TAU)
      g.fill()
    })
  })
  const light = new THREE.CanvasTexture(c2)
  light.colorSpace = THREE.SRGBColorSpace
  ;[map, light].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
  })
  return { map, light }
}

/* one sheet of shop signs (ten rows) and lit shop interiors (six cells) */
const SHOPS = [
  ['ভাই ভাই স্টোর', '#b3203c', '#fff1cf'],
  ['মায়ের দোয়া হোটেল', '#0d6d6a', '#ffe08a'],
  ['ডিজিটাল সেলুন', '#25427e', '#ffffff'],
  ['ঝটপট ফ্লেক্সিলোড', '#d0701c', '#fff8e6'],
  ['নিরাময় ফার্মেসি', '#1c7a45', '#ffffff'],
  ['স্টাইল টেইলার্স', '#6b2f7d', '#ffe4f0'],
  ['ফাটাফাটি ফুচকা', '#c8294a', '#ffe08a'],
  ['জ্ঞানের আলো লাইব্রেরি', '#f0b52a', '#3a1720'],
  ['মামা ইলেকট্রনিক্স', '#14333a', '#7ff0dd'],
  ['গরম গরম পরোটা', '#7c1530', '#ffd98a'],
]
const shopText = SHOPS.map(([name]) => name).join('')
export const shopSheet = () =>
  (shopsSheet ??= (() => {
    const draw = (g: CanvasRenderingContext2D) => {
      SHOPS.forEach(([s, bg, fg], i) => {
        const y = i * 128,
          gr = g.createLinearGradient(0, y, 0, y + 128)
        gr.addColorStop(0, bg)
        gr.addColorStop(1, '#0c0d0e')
        g.fillStyle = bg
        g.fillRect(0, y, 1024, 128)
        g.globalAlpha = 0.4
        g.fillStyle = gr
        g.fillRect(0, y, 1024, 128)
        g.globalAlpha = 1
        g.strokeStyle = fg
        g.lineWidth = 5
        g.strokeRect(9, y + 9, 1006, 110)
        g.fillStyle = fg
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.font = '700 68px "Noto Sans Bengali", sans-serif'
        g.fillText(s, 512, y + 68, 940)
      })
      for (let i = 0; i < 6; i++) {
        const x = (i % 2) * 512,
          y = 1280 + ((i / 2) | 0) * 256,
          gr = g.createRadialGradient(x + 256, y + 40, 20, x + 256, y + 90, 330)
        gr.addColorStop(0, i % 3 === 1 ? '#e8fff6' : '#ffe2a0')
        gr.addColorStop(0.4, i % 3 === 1 ? '#86b5a8' : '#c98a42')
        gr.addColorStop(1, '#2a1a12')
        g.fillStyle = gr
        g.fillRect(x, y, 512, 256)
        let sd = i * 37 + 5
        const R = () => (sd = (sd * 73 + 41) % 997) / 997
        for (let r = 0; r < 3; r++) {
          g.fillStyle = '#4a2f1c'
          g.fillRect(x, y + 70 + r * 58, 512, 7)
          for (let q = 6; q < 500;) {
            const w = 12 + R() * 22,
              h = 22 + R() * 24
            g.fillStyle = ['#e8304f', '#f7c948', '#13a08c', '#fff3dc', '#4d88c4', '#d0701c', '#7a55c8'][(R() * 7) | 0]
            g.fillRect(x + q, y + 70 + r * 58 - h, w, h)
            g.fillStyle = 'rgba(0,0,0,.25)'
            g.fillRect(x + q + w - 4, y + 70 + r * 58 - h, 4, h)
            q += w + 3 + R() * 8
          }
        }
        g.fillStyle = '#5c3720'
        g.fillRect(x, y + 212, 512, 44)
        if (i % 2) {
          g.fillStyle = '#2b1a14'
          g.beginPath()
          g.arc(x + 300, y + 128, 23, 0, TAU)
          g.fill()
          g.fillStyle = '#7c1530'
          g.beginPath()
          g.ellipse(x + 300, y + 212, 52, 64, 0, Math.PI, 0)
          g.fill()
        }
      }
    }
    const t = canvasTex(1024, 2048, draw)
    t.anisotropy = 8
    redrawWithFont(t, '700 40px "Noto Sans Bengali"', shopText, draw)
    return t
  })())
/** A flat panel showing one part of a texture. */
export const cell = (w: number, h: number, u0: number, v0: number, u1: number, v1: number) => {
  const g = new THREE.PlaneGeometry(w, h),
    u = g.attributes.uv
  for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) ? u1 : u0, 1 - (u.getY(i) ? v0 : v1))
  return g
}

/* rickshaw-art panel, drawn fresh for this game */
export const artPanel = () =>
  canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#0d6d6a'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#e8304f'
    g.fillRect(16, 16, w - 32, h - 32)
    g.fillStyle = '#f7c948'
    g.fillRect(26, 26, w - 52, h - 52)
    const sky = g.createLinearGradient(0, 30, 0, 170)
    sky.addColorStop(0, '#f27fa5')
    sky.addColorStop(1, '#ffd98a')
    g.fillStyle = sky
    g.fillRect(34, 34, w - 68, h - 68)
    g.fillStyle = '#fff6dd'
    g.beginPath()
    g.arc(256, 128, 40, 0, TAU)
    g.fill()
    g.fillStyle = '#138a7e'
    g.fillRect(34, 160, w - 68, 62)
    ;[110, 402].forEach((x) => {
      for (let i = 0; i < 8; i++) {
        g.save()
        g.translate(x, 128)
        g.rotate((i * TAU) / 8)
        g.fillStyle = i % 2 ? '#e8304f' : '#fff0d0'
        g.beginPath()
        g.ellipse(0, -30, 13, 28, 0, 0, TAU)
        g.fill()
        g.restore()
      }
      g.fillStyle = '#7b2fa0'
      g.beginPath()
      g.arc(x, 128, 15, 0, TAU)
      g.fill()
    })
    g.fillStyle = '#7a3d1d'
    g.beginPath()
    g.moveTo(200, 186)
    g.quadraticCurveTo(256, 218, 318, 182)
    g.lineTo(304, 200)
    g.quadraticCurveTo(256, 226, 214, 202)
    g.fill()
    g.fillStyle = '#fffaf0'
    g.beginPath()
    g.moveTo(254, 98)
    g.lineTo(254, 184)
    g.lineTo(306, 176)
    g.fill()
  })

export const sign = (bn: string, bg: string, fg: string) => {
  const draw: Draw = (g, w, h) => {
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
    g.strokeStyle = fg
    g.lineWidth = 6
    g.strokeRect(12, 12, w - 24, h - 24)
    g.fillStyle = fg
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `${h * 0.46}px Galada, "Noto Sans Bengali", sans-serif`
    g.fillText(bn, w / 2, h / 2 + 4, w - 60)
  }
  const t = canvasTex(1024, 160, draw)
  redrawWithFont(t, '60px Galada', bn, draw)
  return t
}
