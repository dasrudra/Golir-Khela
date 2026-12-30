/** Small maths helpers used all over the game. */
export const TAU = Math.PI * 2
export type Point = { x: number; z: number }
export type Vec3 = { x: number; y: number; z: number }

export const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v)
/** Blend from a to b; k = 0 gives a, k = 1 gives b. */
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** rnd(5) is 0 to 5, rnd(2, 4) is 2 to 4. */
export const rnd = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a))
export const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]
/** Random error around 0, usually small and never beyond -1 or 1. */
export const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
/** Distance along the ground. */
export const dist2 = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
/** Smoothing factor that behaves the same at any frame rate. */
export const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate)
