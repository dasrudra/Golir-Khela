/** How each sport and player is pictured in the menus. */
import { portrait } from '../engine/portraits'
import type { Kit } from '../engine/portraits'
import { HEROES } from '../game/roster'
import type { Hero, Rival, SportId } from '../game/types'

export const SPORT_LOOK: Record<SportId, { kit: Kit; tint: number; accent: string; hero: string }> = {
  badminton: { kit: 'racket', tint: 0x12716c, accent: '#1fb8a6', hero: 'shuvo' },
  cricket: { kit: 'bat', tint: 0x8a1f3a, accent: '#ff4d6a', hero: 'tanvir' },
  football: { kit: 'ball', tint: 0x4b2f8a, accent: '#a07bff', hero: 'gaffar' },
}
const RIVAL_TINT = 0x6a2436
const SKINS = [0x9a6240, 0x7f4d30, 0xb07a52, 0x8a5636]

export const heroPicture = (hero: Hero, sport: SportId) => {
  const { kit, tint } = SPORT_LOOK[sport]
  return portrait({ look: hero.look, kit, tint })
}
export const sportPicture = (sport: SportId) => {
  const { kit, tint, hero } = SPORT_LOOK[sport]
  const { look } = HEROES.find((h) => h.id === hero) ?? HEROES[0]
  return portrait({ look, kit, tint, wide: true })
}
export const rivalPicture = (rival: Rival, sport: SportId) => {
  const { kit } = SPORT_LOOK[sport]
  if (rival.look) return portrait({ look: rival.look, kit, tint: RIVAL_TINT })
  // A team has no single face, so show one of its players in the team shirt.
  const shirt = rival.kit ?? 0x4d88c4
  const cap = sport === 'cricket' || rival.no % 4 === 3 ? shirt : 0
  const look = {
    shirt,
    pants: 0x24303a,
    skin: SKINS[rival.no % 4],
    hair: 1,
    tash: rival.no % 3 === 1 ? 1 : 0,
    cap,
    stripe: 0x14181a,
  }
  return portrait({ look, kit, tint: RIVAL_TINT })
}
