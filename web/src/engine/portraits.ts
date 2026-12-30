/** Pictures of the players for the menus, taken with the real 3D models. */
import * as THREE from 'three'
import type { Look } from '../game/types'
import { mat, Person } from './person'
import { raw } from './stage'
import { glow } from './textures'

export type Kit = 'racket' | 'bat' | 'ball'
type Shot = { look: Look; kit: Kit; tint: number; /** A wide picture shows the player in action. */ wide?: boolean }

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

export const portrait = ({ look, kit, tint, wide = false }: Shot): string => {
  const key = JSON.stringify([look, kit, tint, wide])
  const old = album.get(key)
  if (old) return old

  const [width, height] = wide ? [480, 340] : [320, 360]
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(tint).multiplyScalar(0.16)
  const key1 = new THREE.DirectionalLight(raw(0xffcf96), 1.25 * Math.PI)
  const rim = new THREE.PointLight(raw(0xff9a48), 14, 9, 1)
  key1.position.set(-2, 3, 3.5)
  rim.position.set(1.6, 2.4, -1.4)
  scene.add(new THREE.HemisphereLight(raw(0x8fb7bd), raw(0x3a2418), 0.55 * Math.PI), key1, rim)
  for (const [x, y, z, size, colour, strength] of LIGHTS) scene.add(glow(colour, size, x, y, z, strength))
  scene.add(glow(tint, 7, 0.2, 1.5, -3.5, 0.5))

  const person = new Person(scene, { ...look, h: 1 })
  person.phase = 0
  if (kit === 'racket') {
    person.hold('racket', 0xf7c948)
    person.stance = 'ready'
    if (wide) person.act = { n: 'over', t: 0.43, dur: 1 }
    person.group.rotation.y = wide ? 0.55 : 0.3
  } else if (kit === 'bat') {
    person.hold('bat', look.shirt)
    if (wide) person.act = { n: 'swing', t: 0.5, dur: 1 }
    person.group.rotation.y = wide ? -0.5 : -0.3
  } else {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), mat(0xfbf7ea))
    scene.add(ball)
    if (wide) person.act = { n: 'kick', t: 0.52, dur: 1 }
    ball.position.set(...((wide ? [0.52, 1.2, 0.5] : [-0.27, 0.93, 0.22]) as [number, number, number]))
    person.group.rotation.y = wide ? 0.5 : 0.25
  }
  person.pose(1)

  const camera = new THREE.PerspectiveCamera(wide ? 34 : 26, width / height, 0.1, 30)
  const middle = wide ? 1.02 : 1.36
  camera.position.set(0, middle + 0.1, wide ? 3.7 : 2.75)
  camera.lookAt(0, middle, 0)

  if (!studio) {
    studio = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    studio.toneMapping = THREE.ACESFilmicToneMapping
    studio.toneMappingExposure = 1.05
  }
  studio.setSize(width, height, false)
  studio.render(scene, camera)
  const picture = studio.domElement.toDataURL('image/jpeg', 0.9)
  album.set(key, picture)
  return picture
}
