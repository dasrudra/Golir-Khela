/** Small pieces used on more than one screen. */
import type { ReactNode } from 'react'
import { num } from '../game/text'
import { Icon } from './Icon'
import type { IconName } from './Icon'

type RoundProps = { label: string; icon?: IconName; children?: ReactNode; className?: string; onClick: () => void }
export const RoundButton = ({
  label,
  icon,
  children,
  className = 'bg-deep ring-2 ring-white/12 hover:bg-teal',
  onClick,
}: RoundProps) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className={`grid size-11.5 shrink-0 cursor-pointer place-items-center rounded-full text-[15px] font-bold ${className}`}
  >
    {icon ? <Icon name={icon} /> : children}
  </button>
)

type BigProps = { children: ReactNode; quiet?: boolean; disabled?: boolean; autoFocus?: boolean; onClick: () => void }
export const BigButton = ({ children, quiet = false, disabled, autoFocus, onClick }: BigProps) => (
  <button
    type="button"
    disabled={disabled}
    autoFocus={autoFocus}
    onClick={onClick}
    className={`min-h-14.5 shrink-0 cursor-pointer rounded-2xl px-5 text-[21px] leading-tight font-bold active:translate-y-0.5 disabled:cursor-default disabled:brightness-60 disabled:grayscale-80 short:min-h-11 ${
      quiet
        ? 'bg-white/9 ring-1 ring-edge/25 ring-inset hover:bg-white/15'
        : 'bg-linear-to-b from-[#f2455f] to-[#d3213f] shadow-play'
    }`}
  >
    {children}
  </button>
)

/** A progress or skill bar; percent runs from 0 to 100. */
export const Bar = ({ percent, className = '' }: { percent: number; className?: string }) => (
  <span className={`block h-1.5 overflow-hidden rounded bg-white/15 ${className}`}>
    <span className="block h-full bg-gold" style={{ width: `${percent}%` }} />
  </span>
)

type ChoiceProps<T> = { label: string; value: T; options: { value: T; text?: string }[]; onChange: (value: T) => void }
export const Choice = <T extends string | number | boolean>({ label, value, options, onChange }: ChoiceProps<T>) => (
  <div role="group" aria-label={label}>
    <h3 className="mt-3 mb-2 text-[15px] text-dim short:my-1">{label}</h3>
    <div className="flex flex-wrap gap-1.75">
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-11.5 flex-[1_1_52px] cursor-pointer rounded-[13px] bg-white/8 px-2 text-[17px] ring-1 ring-edge/18 ring-inset hover:bg-white/15 aria-pressed:bg-gold aria-pressed:text-ink aria-pressed:shadow-[0_0_22px_#f7c94855]"
        >
          {option.text ?? num(String(option.value))}
        </button>
      ))}
    </div>
  </div>
)
