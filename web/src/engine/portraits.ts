/** Pictures of the players for the menus, taken with the real 3D models. */
import * as THREE from 'three'
import type { Look } from '../game/types'
import { mat, Person } from './person'
import { raw } from './stage'
import { glow } from './textures'

export type Kit = 'racket' | 'bat' | 'ball'
type Shot = { look: Look; kit: Kit; tint: number }

let studio: THREE.WebGLRenderer | null = null
const album = new Map<string, string>()

/** Background lights: x, y, z, size, colour, strength. */
const LIGHTS = [
  [-1.5, 2.35, -2.6, 2.6, 0xffb75a, 0.8],
  [1.55, 2.2, -2.4, 3, 0xffa347, 0.9],
  [-0.9, 1.1, -3, 1.1, 0xff5a6a, 0.5],
  [1.1, 0.9, -3, 1.3, 0x3fd8b8, 0.5],
  [0, 2.75, -3.2, 1.2, 0x6f8cff, 0.5],
]

export const portrait = ({ look, kit, tint }: Shot): string => {
  const key = JSON.stringify([look, kit, tint])
  const old = album.get(key)
  if (old) return old

  const [width, height] = [400, 400]
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(tint).multiplyScalar(0.07)
  const key1 = new THREE.DirectionalLight(raw(0xffcf96), 1.25 * Math.PI)
  const rim = new THREE.PointLight(raw(0xff9a48), 14, 9, 1)
  key1.position.set(-2, 3, 3.5)
  rim.position.set(1.6, 2.4, -1.4)
  scene.add(new THREE.HemisphereLight(raw(0x8f9fbd), raw(0x3a2418), 0.42 * Math.PI), key1, rim)
  for (const [x, y, z, size, colour, strength] of LIGHTS) scene.add(glow(colour, size, x, y, z, strength))
  scene.add(glow(tint, 7, 0.2, 1.5, -3.5, 0.3))

  const person = new Person(scene, { ...look, h: 1 })
  person.phase = 0
  if (kit === 'racket') {
    person.hold('racket', 0xf7c948)
    person.stance = 'ready'
    person.group.rotation.y = 0.3
  } else if (kit === 'bat') {
    person.hold('bat', look.shirt)
    person.act = { n: 'swing', t: 0.5, dur: 1 }
    person.group.rotation.y = -0.4
  } else {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), mat(0xfbf7ea))
    scene.add(ball)
    ball.position.set(-0.3, 1.02, 0.26)
    person.group.rotation.y = 0.25
  }
  person.pose(1)

  const camera = new THREE.PerspectiveCamera(26, width / height, 0.1, 30)
  // Stand further back when there is a racket in the air.
  const middle = kit === 'racket' ? 1.62 : 1.36
  camera.position.set(0, middle + 0.1, kit === 'racket' ? 3.8 : 2.85)
  camera.lookAt(0, middle, 0)

  if (!studio) {
    studio = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    studio.toneMapping = THREE.ACESFilmicToneMapping
    studio.toneMappingExposure = 1.05
  }
  studio.setSize(width, height, false)
  studio.render(scene, camera)
  person.remove()
  const picture = studio.domElement.toDataURL('image/jpeg', 0.9)
  album.set(key, picture)
  return picture
}
