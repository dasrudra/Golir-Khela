/** Every sound is made in code with the Web Audio API, so there are no audio files. */
import { live } from './live'
import { clamp, rnd } from './maths'
import { save } from './save'

type Audio = { ctx: AudioContext; out: GainNode; noise: AudioBuffer }
let audio: Audio | null = null
/** Menu clicks may sound even when no match is running. */
let menuSound = false

/** Browsers allow sound only after a click or tap, so this runs on the first one. */
export const startSound = () => {
  if (audio) {
    if (audio.ctx.state === 'suspended') void audio.ctx.resume().catch(() => {})
    return
  }
  try {
    const ctx = new AudioContext()
    const out = ctx.createGain()
    out.gain.value = save.sound ? 0.8 : 0
    out.connect(ctx.destination)
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    // A quiet crowd murmur that never stops.
    const murmur = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const volume = ctx.createGain()
    murmur.buffer = noise
    murmur.loop = true
    filter.type = 'bandpass'
    filter.frequency.value = 520
    filter.Q.value = 0.6
    volume.gain.value = 0.022
    murmur.connect(filter).connect(volume).connect(out)
    murmur.start()
    audio = { ctx, out, noise }
  } catch {
    audio = null
  }
}
export const applyMute = () => {
  if (audio) audio.out.gain.value = save.sound ? 0.8 : 0
}

/** A burst of filtered noise. */
const puff = (freq: number, q: number, vol: number, length: number, delay = 0) => {
  if (!audio || (!live.playing && !menuSound)) return
  const { ctx, noise, out } = audio
  const at = ctx.currentTime + delay
  const source = ctx.createBufferSource()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  source.buffer = noise
  filter.type = 'bandpass'
  filter.frequency.value = freq
  filter.Q.value = q
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.linearRampToValueAtTime(vol, at + Math.min(0.01, length / 4))
  gain.gain.exponentialRampToValueAtTime(0.0008, at + length)
  source.connect(filter).connect(gain).connect(out)
  source.start(at, Math.random())
  source.stop(at + length + 0.02)
}
/** A note that slides from one pitch to another. */
const tone = (from: number, to: number, vol: number, length: number, type: OscillatorType = 'sine', delay = 0) => {
  if (!audio || (!live.playing && !menuSound)) return
  const { ctx, out } = audio
  const at = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + length)
  gain.gain.setValueAtTime(vol, at)
  gain.gain.exponentialRampToValueAtTime(0.0008, at + length)
  osc.connect(gain).connect(out)
  osc.start(at)
  osc.stop(at + length + 0.02)
}

/** Power values run from 0 to 1. */
export const sound = {
  racket(power: number) {
    puff(1500 + power * 1500, 2, 0.25 + power * 0.4, 0.07)
    tone(620 + power * 300, 240, 0.16 + power * 0.2, 0.06, 'triangle')
  },
  bat(power: number) {
    tone(330, 120, 0.3 + power * 0.3, 0.08, 'triangle')
    puff(900, 1.4, 0.3 + power * 0.4, 0.06)
  },
  kick(power: number) {
    tone(170, 55, 0.35 + power * 0.35, 0.12)
    puff(420, 1, 0.2 + power * 0.2, 0.05)
  },
  bowl: () => puff(700, 1, 0.12, 0.1),
  bounce: (speed: number) => tone(190, 90, clamp(speed * 0.03, 0.02, 0.2), 0.06),
  bar: () => tone(620, 400, 0.3, 0.25, 'triangle'),
  stumps: () => [0, 0.04, 0.1].forEach((d, i) => tone(900 - i * 140, 420, 0.25, 0.07, 'square', d)),
  whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      tone(2350, 2280, 0.14, 0.22, 'square', i * 0.3)
      tone(2480, 2400, 0.1, 0.22, 'sine', i * 0.3)
    }
  },
  cheer(level: number) {
    puff(950, 0.5, 0.12 + 0.3 * level, 0.9 + level * 1.6)
    puff(1700, 0.7, 0.06 + 0.16 * level, 0.7 + level * 1.2, 0.06)
    if (level > 0.6) [0, 0.18, 0.3].forEach((d) => tone(rnd(900, 1300), rnd(1500, 2100), 0.035, 0.3, 'sine', d))
  },
  ooh() {
    tone(330, 210, 0.06, 0.6, 'sawtooth')
    puff(480, 1.2, 0.22, 0.8)
  },
  click() {
    menuSound = true
    tone(520, 760, 0.09, 0.07, 'triangle')
    menuSound = false
  },
}

/** Short vibration on phones that support it. */
export const buzz = (ms: number) => {
  try {
    navigator.vibrate?.(ms)
  } catch {
    // Not supported: nothing to do.
  }
}
