/** The settings box, with your own keys and gamepad buttons. */
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import {
  ACTION_BUTTONS,
  DEFAULT_KEYS,
  DEFAULT_PAD,
  isFreeKey,
  isPadButton,
  keyName,
  MOVES,
  PAD_START,
  padName,
  setKey,
  setPad,
} from '../game/controls'
import { save } from '../game/save'
import type { Graphics } from '../game/save'
import { t } from '../game/text'
import type { TextKey } from '../game/text'
import type { Button, Lang, Move, SportId } from '../game/types'
import { ActionArt } from './ActionArt'
import { MAIN_ACTIONS, toneOf } from './actions'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import type { IconName } from './Icon'
import { BigButton } from './parts'

export type SettingsChange = Partial<Pick<typeof save, 'lang' | 'sound' | 'gfx' | 'keys' | 'pad'>>
type Props = { sport: SportId; onChange: (change: SettingsChange) => void; onDone: () => void }

const LANGUAGES: { value: Lang; text: string }[] = [
  { value: 'bn', text: 'বাংলা' },
  { value: 'en', text: 'English' },
]

export const Settings = ({ sport, onChange, onDone }: Props) => {
  const [open, setOpen] = useState<'keys' | 'pad' | null>(null)
  const [full, setFull] = useState(() => !!document.fullscreenElement)
  useEffect(() => {
    const changed = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])
  const graphics: { value: Graphics; text: string }[] = [
    { value: 'auto', text: t('auto') },
    { value: 'fast', text: t('fast') },
    { value: 'pretty', text: t('pretty') },
  ]
  const onOff = [
    { value: true, text: t('on') },
    { value: false, text: t('off') },
  ]
  const fullScreen = (on: boolean) => {
    if (on) void document.documentElement.requestFullscreen?.().catch(() => {})
    else if (document.fullscreenElement) void document.exitFullscreen()
  }
  const toggle = (part: 'keys' | 'pad') => setOpen(open === part ? null : part)
  return (
    <Dialog title={t('settings')} icon="gear" wide onClose={onDone}>
      <Row icon="globe" label={t('lang')}>
        <Segments label={t('lang')} value={save.lang} options={LANGUAGES} onChange={(lang) => onChange({ lang })} />
      </Row>
      <Row icon="soundOn" label={t('sound')}>
        <Segments label={t('sound')} value={save.sound} options={onOff} onChange={(sound) => onChange({ sound })} />
      </Row>
      <Row icon="picture" label={t('gfx')}>
        <Segments label={t('gfx')} value={save.gfx} options={graphics} onChange={(gfx) => onChange({ gfx })} />
      </Row>
      {document.fullscreenEnabled && (
        <Row icon="expand" label={t('full')}>
          <Segments label={t('full')} value={full} options={onOff} onChange={fullScreen} />
        </Row>
      )}
      <h3 className="mt-1 text-[15px] text-dim">{t('controls')}</h3>
      <Fold icon="keyboard" label={t('keyboard')} open={open === 'keys'} onToggle={() => toggle('keys')}>
        <KeyPanel sport={sport} onChange={(keys) => onChange({ keys })} />
      </Fold>
      <Fold icon="gamepad" label={t('gamepad')} open={open === 'pad'} onToggle={() => toggle('pad')}>
        <PadPanel sport={sport} onChange={(pad) => onChange({ pad })} />
      </Fold>
      <BigButton onClick={onDone}>{t('done')}</BigButton>
    </Dialog>
  )
}

const Row = ({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) => (
  <div className="inset flex min-h-15 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3.5 py-2">
    <span className="flex items-center gap-2.5 text-lg whitespace-nowrap">
      <Icon name={icon} className="size-5.5 text-gold" />
      {label}
    </span>
    {children}
  </div>
)

type SegmentProps<T> = {
  label: string
  value: T
  options: { value: T; text: string }[]
  onChange: (value: T) => void
}
const Segments = <T extends string | boolean>({ label, value, options, onChange }: SegmentProps<T>) => (
  <div role="group" aria-label={label} className="segments ms-auto flex rounded-full p-1">
    {options.map((option) => (
      <button
        key={String(option.value)}
        type="button"
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
        className="h-9.5 min-w-16 cursor-pointer rounded-full px-3.5 text-base hover:bg-white/10"
      >
        {option.text}
      </button>
    ))}
  </div>
)

type FoldProps = { icon: IconName; label: string; open: boolean; onToggle: () => void; children: ReactNode }
const Fold = ({ icon, label, open, onToggle, children }: FoldProps) => (
  <div className="inset overflow-hidden">
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="flex min-h-14 w-full cursor-pointer items-center gap-2.5 px-3.5 text-lg hover:bg-white/8"
    >
      <Icon name={icon} className="size-5.5 text-gold" />
      <span className="flex-1 text-start">{label}</span>
      <Icon name="next" className={`size-5 transition-transform ${open ? 'rotate-90' : ''}`} />
    </button>
    {open && <div className="grid gap-1.5 border-t border-edge/15 px-3.5 pt-3 pb-3.5">{children}</div>}
  </div>
)

/** The name of a move. The four action buttons are named after the chosen sport. */
const wordFor = (move: Move, sport: SportId): TextKey => {
  const place = ACTION_BUTTONS.indexOf(move as Button)
  return place < 0 ? (move as TextKey) : MAIN_ACTIONS[sport][place]
}
const ARROWS: Partial<Record<Move, string>> = { up: '-rotate-90', down: 'rotate-90', left: 'rotate-180', right: '' }
const MoveName = ({ move, sport }: { move: Move; sport: SportId }) => {
  const turn = ARROWS[move]
  const word = wordFor(move, sport)
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5 leading-tight">
      {turn === undefined ? (
        <span className="orb size-8 shrink-0" style={{ '--tone': toneOf(word) } as CSSProperties}>
          <ActionArt action={word} className="size-5.5" />
        </span>
      ) : (
        <span className="badge grid size-8 shrink-0 place-items-center rounded-full">
          <Icon name="next" className={`size-4.5 ${turn}`} />
        </span>
      )}
      {t(word)}
    </span>
  )
}

const Note = ({ children }: { children: string }) => (
  <p className="mt-1 text-[15px] leading-snug font-medium text-dim">{children}</p>
)
const Reset = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="pill mt-1 h-10 cursor-pointer justify-self-start px-4 text-base">
    {t('resetKeys')}
  </button>
)

type KeyPanelProps = { sport: SportId; onChange: (keys: typeof save.keys) => void }
const KeyPanel = ({ sport, onChange }: KeyPanelProps) => {
  const [waiting, setWaiting] = useState<{ move: Move; slot: 0 | 1 } | null>(null)
  const [message, setMessage] = useState<TextKey | null>(null)
  useEffect(() => {
    if (!waiting) return
    // Catch the key before the game or a focused button can use it.
    const catchKey = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.repeat) return
      setMessage(null)
      if (e.code === 'Escape') {
        setWaiting(null)
        return
      }
      const code = e.code === 'Backspace' ? '' : e.code
      if (code && !isFreeKey(code)) {
        setMessage('keyTaken')
        return
      }
      const old = save.keys[waiting.move][waiting.slot]
      if (code && code !== old && MOVES.some((move) => save.keys[move].includes(code))) setMessage('keySwapped')
      onChange(setKey(save.keys, waiting.move, waiting.slot, code))
      setWaiting(null)
    }
    addEventListener('keydown', catchKey, true)
    return () => removeEventListener('keydown', catchKey, true)
  }, [waiting, onChange])
  return (
    <>
      {MOVES.map((move) => (
        <div key={move} className="flex items-center gap-2">
          <MoveName move={move} sport={sport} />
          {([0, 1] as const).map((slot) => {
            const active = waiting?.move === move && waiting.slot === slot
            const name = keyName(save.keys[move][slot])
            return (
              <button
                key={slot}
                type="button"
                data-key={`${move}${slot}`}
                aria-label={`${t(wordFor(move, sport))} ${slot + 1}: ${name}`}
                onClick={() => {
                  setMessage(null)
                  setWaiting(active ? null : { move, slot })
                }}
                className={`key-box w-24 max-md:w-20 ${active ? 'waiting' : ''}`}
              >
                {active ? t('pressKey') : name}
              </button>
            )
          })}
        </div>
      ))}
      {message && (
        <p role="status" className="mt-1 text-[15px] text-gold">
          {t(message)}
        </p>
      )}
      <Note>{`${t('keyHelp')} ${t('sameKeys')}`}</Note>
      <Reset
        onClick={() => {
          setWaiting(null)
          setMessage(null)
          onChange(structuredClone(DEFAULT_KEYS))
        }}
      />
    </>
  )
}

const pushedButtons = () => {
  try {
    const gamepad = navigator.getGamepads?.().find((p) => p?.connected)
    return gamepad ? gamepad.buttons.flatMap((button, i) => (button.pressed ? [i] : [])) : []
  } catch {
    // Gamepads can be blocked by the browser.
    return []
  }
}
type PadPanelProps = { sport: SportId; onChange: (pad: typeof save.pad) => void }
const PadPanel = ({ sport, onChange }: PadPanelProps) => {
  const [waiting, setWaiting] = useState<Button | null>(null)
  useEffect(() => {
    if (!waiting) return
    const cancel = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return
      e.stopImmediatePropagation()
      setWaiting(null)
    }
    // Gamepads send no events, so look 60 times a second. Ignore buttons that were already down.
    let before = pushedButtons()
    let frame = 0
    const look = () => {
      const now = pushedButtons()
      const fresh = now.filter((i) => !before.includes(i))
      before = now
      const chosen = fresh.find(isPadButton)
      if (fresh.includes(PAD_START)) setWaiting(null)
      else if (chosen !== undefined) {
        onChange(setPad(save.pad, waiting, chosen))
        setWaiting(null)
      } else frame = requestAnimationFrame(look)
    }
    frame = requestAnimationFrame(look)
    addEventListener('keydown', cancel, true)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('keydown', cancel, true)
    }
  }, [waiting, onChange])
  return (
    <>
      {ACTION_BUTTONS.map((button, i) => (
        <div key={button} className="flex items-center gap-2">
          <MoveName move={button} sport={sport} />
          <button
            type="button"
            data-pad={button}
            aria-label={`${t(MAIN_ACTIONS[sport][i])}: ${padName(save.pad[button])}`}
            onClick={() => setWaiting(waiting === button ? null : button)}
            className={`key-box w-32 ${waiting === button ? 'waiting' : ''}`}
          >
            {waiting === button ? t('pressPad') : padName(save.pad[button])}
          </button>
        </div>
      ))}
      <Note>{t('padHelp')}</Note>
      <Reset
        onClick={() => {
          setWaiting(null)
          onChange({ ...DEFAULT_PAD })
        }}
      />
    </>
  )
}
