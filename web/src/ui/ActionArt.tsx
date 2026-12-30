import type { TextKey } from '../game/text'
import { ART } from './actions'

export const ActionArt = ({ action, className = 'size-8' }: { action: TextKey; className?: string }) => {
  const art = ART[action]
  if (!art) return null
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={`fill-none stroke-white stroke-[2.2] ${className}`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={art.path} />
      {art.dots?.map(([x, y, r]) => (
        <circle key={`${x} ${y}`} cx={x} cy={y} r={r} className="fill-white stroke-none" />
      ))}
    </svg>
  )
}
