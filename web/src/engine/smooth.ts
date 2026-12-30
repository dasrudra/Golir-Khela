/**
 * Even movement on every screen. The rules run exactly 60 times a second, but a screen
 * may draw 60, 75 or 144 times. So each picture shows things part of the way between
 * the last two steps, and then puts them back where the rules left them.
 */
import type * as THREE from 'three'

type Mover = {
  before: THREE.Vector3
  now: THREE.Vector3
  turnBefore: THREE.Quaternion
  turnNow: THREE.Quaternion
  angles: THREE.Euler
}
const movers = new Map<THREE.Object3D, Mover>()
/** Anything that moves further than this in one step was placed there, so it must not glide. */
const JUMP = 1.2

export const smooth = <T extends THREE.Object3D>(thing: T): T => {
  movers.set(thing, {
    before: thing.position.clone(),
    now: thing.position.clone(),
    turnBefore: thing.quaternion.clone(),
    turnNow: thing.quaternion.clone(),
    angles: thing.rotation.clone(),
  })
  return thing
}
export const stopSmoothing = (thing: THREE.Object3D) => void movers.delete(thing)

/** Call before every step. */
export const rememberPlaces = () => {
  for (const [thing, m] of movers) {
    m.before.copy(thing.position)
    m.turnBefore.copy(thing.quaternion)
  }
}
/** Draws one picture `part` of the way (0 to 1) from the previous step to the newest one. */
export const drawBetween = (part: number, draw: () => void) => {
  for (const [thing, m] of movers) {
    m.now.copy(thing.position)
    m.turnNow.copy(thing.quaternion)
    m.angles.copy(thing.rotation)
    if (m.before.distanceTo(m.now) > JUMP) continue
    thing.position.lerpVectors(m.before, m.now, part)
    thing.quaternion.slerpQuaternions(m.turnBefore, m.turnNow, part)
  }
  draw()
  for (const [thing, m] of movers) {
    thing.position.copy(m.now)
    thing.rotation.copy(m.angles)
  }
}
