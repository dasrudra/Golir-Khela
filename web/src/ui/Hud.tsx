/** What you see during a match: score, messages, meters and the touch controls. */
import { useRef } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { useHud } from '../game/hud'
import type { Score } from '../game/hud'
import { input, press, release } from '../game/input'
import { num, t } from '../game/text'
import type { Button } from '../game/types'
import { RoundButton } from './parts'

export const Hud = ({ touch, onPause }: { touch: boolean; onPause: () => void }) => (
  <div className={`pointer-events-none fixed inset-0 select-none ${touch ? 'touch' : ''}`}>
    {touch && <Stick />}
    <ScoreBoard />
    <Messages />
    <Meters />
    <ActionButtons />
    <RoundButton
      className="pointer-events-auto absolute top-safe-3 right-safe-3.5 bg-deep ring-2 ring-white/12 hover:bg-teal"
      label={t('pause')}
      icon="pause"
      onClick={onPause}
    />
  </div>
)

const ScoreBoard = () => {
  const score = useHud('score')
  if (!score) return null
  return (
    <div className="scoreboard absolute top-safe-3 left-1/2 max-w-[calc(100%-148px)] -translate-x-1/2 overflow-hidden rounded-[14px]">
      {score.kind === 'versus' ? <Versus score={score} /> : <CricketCard score={score} />}
    </div>
  )
}
const cell = 'flex items-center gap-2.25 px-3 py-1.5 max-md:gap-1.75 max-md:px-2.25'
const figure = 'text-[25px] leading-tight tabular-nums max-md:text-[21px]'
const name = 'max-w-57.5 truncate max-md:max-w-[21vw] max-md:text-sm'

const Versus = ({ score: { left, right, middle } }: { score: Extract<Score, { kind: 'versus' }> }) => {
  const dot = <i className="size-2.25 shrink-0 rounded-full bg-gold" />
  return (
    <div className="flex items-stretch whitespace-nowrap">
      <div className={cell}>
        {left.serving && dot}
        <span className={name}>{left.name}</span>
        <b className={figure}>{num(left.score)}</b>
      </div>
      <div className={`${cell} bg-chili font-bold`}>{middle}</div>
      <div className={cell}>
        {right.serving && dot}
        <b className={figure}>{num(right.score)}</b>
        <span className={name}>{right.name}</span>
      </div>
    </div>
  )
}
const CricketCard = ({ score }: { score: Extract<Score, { kind: 'cricket' }> }) => (
  <div className="flex flex-wrap items-stretch justify-center max-md:text-sm">
    <div className={cell}>
      <span>{score.batter}</span>
      <b className={figure}>{score.runs}</b>
    </div>
    <div className={cell}>{score.overs}</div>
    <div className={`${cell} bg-chili font-bold`}>{score.middle}</div>
    <div className="flex min-h-7.75 w-full items-center justify-center gap-1.25 px-2.5 pt-1 pb-1.5">
      {score.balls.length === 0 && <span>{t('thisOver')}</span>}
      {score.balls.slice(-10).map((ball, i) => (
        <i
          key={i}
          className={`h-5.25 min-w-5.5 rounded-full px-1.25 text-center text-[13px] leading-5.5 not-italic ${
            ball === 'W' ? 'bg-chili' : ball === 4 ? 'bg-gold text-ink' : 'bg-[#1a5054]'
          }`}
        >
          {num(ball)}
        </i>
      ))}
    </div>
  </div>
)

const Messages = () => {
  const message = useHud('message')
  const tip = useHud('tip')
  return (
    <div role="status" className="absolute inset-x-4 top-[max(108px,18%)] grid justify-items-center gap-3 text-center">
      {tip && <p className="scoreboard rounded-[20px] px-4.25 py-1.75">{tip}</p>}
      {message && (
        <div>
          <b
            className={`block font-title text-[clamp(46px,9vw,88px)] leading-snug font-normal short:text-[44px] ${message.good ? 'title' : 'title-cold'}`}
          >
            {message.title}
          </b>
          <span className="text-[21px] text-shadow-[0_2px_6px_#000]">{message.note}</span>
        </div>
      )}
    </div>
  )
}

const Meters = () => {
  const meter = useHud('meter')
  const stamina = useHud('stamina')
  return (
    <>
      {meter && (
        <div
          className={`meter absolute bottom-[26%] left-1/2 h-5.5 w-[min(300px,56%)] -translate-x-1/2 overflow-hidden rounded-xl ring-3 ring-cream ${meter.fill ? 'bg-deep' : 'meter-timing'}`}
        >
          {meter.fill ? (
            <i className="block h-full bg-gold" style={{ width: `${meter.value * 100}%` }} />
          ) : (
            <i className="absolute inset-y-0 -ml-0.75 w-1.5 bg-white" style={{ left: `${meter.value * 100}%` }} />
          )}
        </div>
      )}
      {stamina < 0.98 && (
        <div className="absolute bottom-safe-4 left-1/2 h-1.75 w-30 -translate-x-1/2 overflow-hidden rounded bg-black/60">
          <i className="block h-full bg-gold" style={{ width: `${stamina * 100}%` }} />
        </div>
      )}
    </>
  )
}

const BUTTONS: { id: Button; key: string }[] = [
  { id: 'a', key: 'J' },
  { id: 'b', key: 'K' },
  { id: 'c', key: 'L' },
  { id: 'd', key: 'Space' },
]
const ActionButtons = () => {
  const labels = useHud('buttons')
  const down = (id: Button) => (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    press(id)
  }
  return (
    <div className="actions absolute" onContextMenu={(e) => e.preventDefault()}>
      {BUTTONS.map(({ id, key }, i) => (
        <button
          key={id}
          type="button"
          tabIndex={-1}
          data-button={id}
          className={`pointer-events-auto touch-none font-bold active:brightness-125 ${labels[i] ? '' : 'invisible'}`}
          onPointerDown={down(id)}
          onPointerUp={() => release(id)}
          onPointerCancel={() => release(id)}
        >
          {labels[i] && t(labels[i])}
          <kbd>{key}</kbd>
        </button>
      ))}
    </div>
  )
}

/** A stick that appears wherever the left thumb lands. */
const REACH = 50
const Stick = () => {
  const area = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const place = (vars: Record<string, string>) => {
    for (const [name, value] of Object.entries(vars)) area.current?.style.setProperty(name, value)
  }
  const move = (e: PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return
    let x = e.clientX - drag.current.x
    let y = e.clientY - drag.current.y
    const length = Math.hypot(x, y)
    const k = length > REACH ? REACH / length : 1
    x *= k
    y *= k
    place({ '--dx': `${x}px`, '--dy': `${y}px` })
    // The first few pixels do nothing, so a resting thumb does not move the player.
    input.stick.x = length < 9 ? 0 : x / REACH
    input.stick.y = length < 9 ? 0 : -y / REACH
  }
  const start = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) return
    const box = e.currentTarget.getBoundingClientRect()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    place({ '--x': `${e.clientX - box.left}px`, '--y': `${e.clientY - box.top}px` })
    move(e)
  }
  const end = (e: PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return
    drag.current = null
    input.stick.x = input.stick.y = 0
    area.current?.removeAttribute('style')
  }
  return (
    <div
      ref={area}
      className="stick"
      style={{} as CSSProperties}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <i />
    </div>
  )
}
