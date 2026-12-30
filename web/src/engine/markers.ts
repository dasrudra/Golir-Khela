/** Helpers that show the player where to look. */
import * as THREE from 'three'
import type { Vec3 } from '../game/maths'
import { glow } from './textures'

type Ring = THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
/** A flat ring on the ground, hidden until needed. */
export const ring = (scene: THREE.Scene, c: number, r = 0.45, w = 0.07): Ring => {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(r - w, r, 48),
    new THREE.MeshBasicMaterial({
      // Brighter than white paint, so it still stands out under the lamps.
      color: new THREE.Color(c).multiplyScalar(1.7),
      toneMapped: false,
      fog: false,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.025
  m.visible = false
  m.renderOrder = 3
  scene.add(m)
  return m
}

export type Trail = { push(p: Vec3, on: boolean): void }
/** Fading spots of light behind a fast ball. */
export const trail = (scene: THREE.Scene, c: number, n = 14): Trail => {
  const g: THREE.Sprite[] = []
  for (let i = 0; i < n; i++) {
    const m = glow(c, 0.3 * (1 - i / n), 0, -5, 0, 0.5 * (1 - i / n))
    scene.add(m)
    g.push(m)
  }
  return {
    push(p, on) {
      for (let i = n - 1; i > 0; i--) g[i].position.copy(g[i - 1].position)
      g[0].position.set(p.x, on ? p.y : -5, p.z)
    },
  }
}
