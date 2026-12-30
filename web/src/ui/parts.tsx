/** Small pieces used on more than one screen. */
import type { CSSProperties, ReactNode } from 'react'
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
    className={`min-h-14.5 shrink-0 cursor-pointer rounded-xl px-5 text-[22px] leading-tight font-bold active:translate-y-0.5 disabled:cursor-default disabled:brightness-60 disabled:grayscale-80 short:min-h-11 ${
      quiet
        ? 'bg-white/9 ring-1 ring-edge/25 ring-inset hover:bg-white/15'
        : 'bg-[#e23a2e] shadow-play hover:brightness-110'
    }`}
  >
    {children}
  </button>
)

/** A small glass button with a word on it. On narrow screens only the icon stays. */
type PillProps = { icon?: IconName; children: string; onClick: () => void }
export const PillButton = ({ icon, children, onClick }: PillProps) => (
  <button
    type="button"
    aria-label={children}
    onClick={onClick}
    className="pill flex h-10.5 min-w-10.5 cursor-pointer items-center justify-center gap-2 px-3 text-base"
  >
    {icon && <Icon name={icon} className="size-5" />}
    <span className={icon ? 'max-md:hidden' : ''}>{children}</span>
  </button>
)

export const Keycap = ({ children }: { children: string }) => (
  <kbd className="keycap min-w-7 rounded-md px-1.5 text-center font-sans text-sm leading-6.5 font-bold">{children}</kbd>
)

/** A progress or skill bar; percent runs from 0 to 100. */
export const Bar = ({ percent, className = '' }: { percent: number; className?: string }) => (
  <span className={`block h-1.5 overflow-hidden rounded bg-white/15 ${className}`}>
    <span className="block h-full bg-gold" style={{ width: `${percent}%` }} />
  </span>
)

type SliderProps = {
  label: string
  /** 0 to 100. */
  value: number
  min: number
  text: string
  disabled?: boolean
  onChange: (value: number) => void
}
/** Drag it, tap on it, or use the arrow keys. */
export const Slider = ({ label, value, min, text, disabled, onChange }: SliderProps) => (
  <input
    type="range"
    className="slider"
    aria-label={label}
    aria-valuetext={text}
    min={min}
    max={100}
    value={value}
    disabled={disabled}
    style={{ '--at': `${((value - min) / (100 - min)) * 100}%` } as CSSProperties}
    onChange={(e) => onChange(Number(e.target.value))}
  />
)

type ChoiceProps<T> = {
  label: string
  value: T
  options: { value: T; text?: string }[]
  /** Put the label beside the buttons and not above them. */
  inline?: boolean
  onChange: (value: T) => void
}
export const Choice = <T extends string | number | boolean>({
  label,
  value,
  options,
  inline,
  onChange,
}: ChoiceProps<T>) => (
  <div role="group" aria-label={label} className={inline ? 'flex flex-1 items-center gap-3 max-md:basis-full' : ''}>
    <h3 className={inline ? 'text-base whitespace-nowrap' : 'mt-3 mb-2 text-base text-dim short:my-1'}>{label}</h3>
    <div className="flex flex-1 gap-1.75">
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-10.5 flex-[1_1_44px] cursor-pointer rounded-[13px] bg-[#11151c8c] px-2 text-[17px] ring-1 ring-edge/18 ring-inset hover:bg-white/15 aria-pressed:bg-gold aria-pressed:text-ink aria-pressed:shadow-[0_0_22px_#f7c94855]"
        >
          {option.text ?? num(String(option.value))}
        </button>
      ))}
    </div>
  </div>
)
