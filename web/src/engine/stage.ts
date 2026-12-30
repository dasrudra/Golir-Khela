/** The renderer, the camera and the scene on show. One of each for the whole game. */
import * as THREE from 'three'
import { save } from '../game/save'
import { clamp, ease } from '../game/maths'
import type { Street } from './street'

type Triple = [x: number, y: number, z: number]

export const stage = {
  renderer: null as unknown as THREE.WebGLRenderer,
  camera: new THREE.PerspectiveCamera(50, 1, 0.4, 260),
  /** Fewer people and smaller shadows: phones and the Fast setting. */
  low: false,
  /** 0 is best. The Auto setting raises it, step by step, when the game runs slowly. */
  level: 0,
  street: null as Street | null,
  time: 0,
}
/** Picture size and shadow detail at each level. The picture never drops far, because a soft picture looks faded. */
const LEVELS = [
  { size: 1, shadow: 2048 },
  { size: 1, shadow: 1024 },
  { size: 0.9, shadow: 1024 },
  { size: 0.8, shadow: 1024 },
]
const streets: Street[] = []
const eye = new THREE.Vector3()
const aim = new THREE.Vector3()
let jump = true
let shaking = 0
/** A short camera shake, for the biggest hits. */
export const shake = (strength: number) => {
  shaking = Math.max(shaking, strength)
}

/** Light colours were chosen by eye as raw values, so skip the usual sRGB conversion for them. */
export const raw = (hex: number) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace)

/** Phones and the Fast setting use the simpler picture. */
const plain = () => save.gfx === 'fast' || (save.gfx === 'auto' && matchMedia('(pointer: coarse)').matches)

export const initStage = (canvas: HTMLCanvasElement) => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.22
  renderer.shadowMap.type = THREE.PCFShadowMap
  stage.renderer = renderer
  applyQuality()
  addEventListener('resize', resize)
}
export const applyQuality = () => {
  const { renderer } = stage
  const fast = save.gfx === 'fast'
  stage.low = plain()
  if (save.gfx !== 'auto') stage.level = 0
  renderer.shadowMap.enabled = !fast
  const { size, shadow } = LEVELS[stage.level]
  const sharp = Math.min(devicePixelRatio || 1, fast ? 1 : 1.75)
  renderer.setPixelRatio(sharp * size)
  for (const street of streets)
    street.scene.traverse((o) => {
      if (o instanceof THREE.SpotLight && o.castShadow) {
        // The old shadow picture is thrown away, and a new one is made at the new size.
        const detail = stage.low ? 1024 : shadow
        o.shadow.mapSize.set(detail, detail)
        o.shadow.map?.dispose()
        o.shadow.map = null
      }
      if (o instanceof THREE.Mesh) for (const m of [o.material].flat() as THREE.Material[]) m.needsUpdate = true
    })
  resize()
}
const resize = () => {
  if (!innerWidth || !innerHeight) return
  stage.renderer.setSize(innerWidth, innerHeight, false)
  stage.camera.aspect = innerWidth / innerHeight
  stage.camera.updateProjectionMatrix()
}

/** Shows a street. The camera jumps to its new place instead of gliding there. */
export const showStreet = (street: Street) => {
  if (!streets.includes(street)) streets.push(street)
  stage.street = street
}
export const cutCamera = () => {
  jump = true
}
/** Goes one level down. Returns false when there is none left. */
export const lowerQuality = () => {
  if (stage.level >= LEVELS.length - 1) return false
  stage.level++
  applyQuality()
  return true
}
export const watch = (x: number, z: number) => stage.street?.crowd.watch(x, z)
export const cheer = (level: number) => stage.street?.crowd.cheer(level)

/** Zoom that keeps `width` degrees in view on tall phones as well as wide screens. */
export const setZoom = (height: number, width: number) => {
  const { camera } = stage
  const needed = (2 * Math.atan(Math.tan((width * Math.PI) / 360) / camera.aspect) * 180) / Math.PI
  const fov = clamp(Math.max(height, needed), height, 88)
  if (Math.abs(camera.fov - fov) < 0.1) return
  camera.fov = fov
  camera.updateProjectionMatrix()
}
/** Glides the camera towards a position while looking at a target. */
export const look = (from: Triple, at: Triple, dt: number, rate = 5) => {
  const k = jump ? 1 : ease(dt, rate)
  jump = false
  eye.lerp(new THREE.Vector3(...from), k)
  aim.lerp(new THREE.Vector3(...at), k)
  stage.camera.position.copy(eye)
  if (shaking > 0.001) {
    stage.camera.position.x += Math.sin(stage.time * 71) * shaking
    stage.camera.position.y += Math.sin(stage.time * 93) * shaking
    shaking *= 1 - ease(dt, 9)
  }
  stage.camera.lookAt(aim)
}

export const drawFrame = (dt: number) => {
  const { street, renderer, camera } = stage
  if (!street) return
  stage.time += dt
  street.tick(dt, stage.time)
  renderer.render(street.scene, camera)
}
