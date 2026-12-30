/** The renderer, the camera and the scene on show. One of each for the whole game. */
import * as THREE from 'three'
import { save } from '../game/save'
import { clamp, ease } from '../game/maths'
import { renderWithGlow } from './effects'
import type { Street } from './street'

type Triple = [x: number, y: number, z: number]

export const stage = {
  renderer: null as unknown as THREE.WebGLRenderer,
  camera: new THREE.PerspectiveCamera(50, 1, 0.4, 260),
  /** Fewer people and no glow pass: phones and the Fast setting. */
  low: false,
  /** 0 is full sharpness. The Auto setting raises it, step by step, when the game runs slowly. */
  level: 0,
  street: null as Street | null,
  time: 0,
}
/** Picture size at each level. Shadows and lights stay, because they matter more than the last bit of sharpness. */
const SHARPNESS = [1, 0.82, 0.68, 0.55]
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
  // The glow pass smooths edges itself, so the browser need not do it a second time.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: plain(), powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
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
  const sharp = Math.min(devicePixelRatio || 1, fast ? 1 : stage.low ? 1.4 : 1.75)
  renderer.setPixelRatio(sharp * SHARPNESS[stage.level])
  for (const street of streets)
    street.scene.traverse((o) => {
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
/** Makes the picture a little smaller. Returns false when it cannot get any smaller. */
export const lowerSharpness = () => {
  if (stage.level >= SHARPNESS.length - 1) return false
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
  if (stage.low) renderer.render(street.scene, camera)
  else renderWithGlow(renderer, street.scene, camera, stage.time)
}
