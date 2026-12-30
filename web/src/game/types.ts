/** Types shared by the menus, the engine and the three sports. */
export type SportId = 'badminton' | 'cricket' | 'football'
export type Lang = 'bn' | 'en'
export type Button = 'a' | 'b' | 'c' | 'd'

/** Colours are hex numbers, for example 0xe8304f. */
export type Look = {
  shirt: number
  skin: number
  pants?: number
  lungi?: number
  /** 1 is short hair, 2 is long hair, 0 is none. */
  hair?: number
  cap?: number
  muffler?: number
  collar?: number
  stripe?: number
  shoe?: number
  /** Long sleeves. */
  sleeve?: number
  /** Moustache. */
  tash?: number
  /** Shirt number. */
  num?: number
  beard?: number
  /** Grey hair and beard. */
  grey?: number
  glasses?: number
  /** Width compared with normal (1). */
  wide?: number
  /** Height compared with normal (1). */
  h?: number
}

/** Everything a key can do: run in four directions, or press an action button. */
export type Move = 'up' | 'down' | 'left' | 'right' | Button

export type Named = { bn: string; en: string; tagBn: string; tagEn: string }
export type Stats = { power: number; speed: number; control: number }
export type Hero = Named & Stats & { id: string; female?: boolean; look: Look }
/** `no` is the place on the ladder, `lvl` the bot skill from 0 to 1. */
export type Rival = Named & Partial<Stats> & { no: number; lvl: number; id?: string; look?: Look; kit?: number }

export type MatchOptions = { points: number; overs: number; squad: number; minutes: number; side: number }
export type MatchConfig = MatchOptions & { rival: Rival; demo?: boolean; batFirst?: boolean }

export type MatchResult = {
  win: boolean
  draw?: boolean
  line: string
  facts: { label: string; value: number }[]
  bonus: number
}

/** What every sport must offer, so the menus and the loop can treat them all the same way. */
export type Sport = {
  start(config: MatchConfig): void
  stop(): void
  update(dt: number): void
  camera(dt: number): void
  /** Text keys for the four action buttons; an empty string hides a button. */
  buttons(): string[]
  /** The live match state, or null when no match is running. */
  state(): unknown
}
