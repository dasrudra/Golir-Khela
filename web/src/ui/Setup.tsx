import { useRef } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { currentHero, heroesFor, nameOf, rivalsFor, tagOf } from '../game/roster'
import { save } from '../game/save'
import { num, t } from '../game/text'
import type { TextKey } from '../game/text'
import type { MatchOptions, SportId } from '../game/types'
import { Icon } from './Icon'
import { heroPicture, rivalPicture, SPORT_LOOK } from './look'
import { Bar, BigButton, Choice, RoundButton } from './parts'

/** Match choices for each sport. */
const OPTIONS: Record<SportId, { key: keyof MatchOptions; label: TextKey; values: number[] }[]> = {
  badminton: [{ key: 'points', label: 'fPoints', values: [7, 11, 21] }],
  cricket: [
    { key: 'overs', label: 'fOvers', values: [2, 6, 8, 10] },
    { key: 'squad', label: 'fSquad', values: [9, 10, 11] },
  ],
  football: [
    { key: 'minutes', label: 'fMinutes', values: [5, 7, 10] },
    { key: 'side', label: 'fSide', values: [5, 6] },
  ],
}

type Props = {
  sport: SportId
  rivalNo: number
  onHero: (step: number) => void
  onRival: (step: number) => void
  onOption: (key: keyof MatchOptions, value: number) => void
  onBack: () => void
  onHelp: () => void
  onPlay: () => void
}

export const Setup = ({ sport, rivalNo, onHero, onRival, onOption, onBack, onHelp, onPlay }: Props) => {
  const heroes = heroesFor(sport)
  const hero = currentHero(sport)
  const rivals = rivalsFor(sport)
  const rival = rivals[rivalNo]
  const locked = rivalNo >= save.open[sport]
  return (
    <main className="screen flex py-3.5">
      <div className="glass m-auto flex max-h-full w-[min(640px,100%)] flex-col overflow-hidden rounded-[28px] short:w-[min(760px,100%)]">
        <header className="flex items-center gap-3 px-4 pt-3.5 pb-2">
          <RoundButton label={t('back')} icon="back" onClick={onBack} />
          <h2
            className="flex-1 text-center font-title text-[clamp(25px,4.6vw,34px)] leading-snug"
            style={{ textShadow: `0 0 24px ${SPORT_LOOK[sport].accent}` }}
          >
            {t(sport)}
          </h2>
          <RoundButton label={t('how')} icon="help" onClick={onHelp} />
        </header>
        <div className="flex-1 touch-pan-y overflow-y-auto px-4 pt-1 pb-3.5 [scrollbar-width:thin]">
          <div className="grid grid-cols-2 gap-4 max-md:gap-2.5">
            <PlayerCard
              title={t('you')}
              place={`${num(heroes.indexOf(hero) + 1)}/${num(heroes.length)}`}
              picture={heroPicture(hero, sport)}
              name={nameOf(hero)}
              note={tagOf(hero)}
              onTurn={onHero}
            >
              <Skill label={t('power')} percent={hero.power * 20} />
              <Skill label={t('speed')} percent={hero.speed * 20} />
              <Skill label={t('control')} percent={hero.control * 20} />
            </PlayerCard>
            <PlayerCard
              title={t('rival')}
              place={`${num(rivalNo + 1)}/${num(rivals.length)}`}
              picture={rivalPicture(rival, sport)}
              name={nameOf(rival)}
              note={locked ? t('locked') : tagOf(rival)}
              locked={locked}
              onTurn={onRival}
            >
              <Skill label={t('difficulty')} percent={rival.lvl * 100} />
            </PlayerCard>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(230px,100%),1fr))] gap-x-4.5">
            {OPTIONS[sport].map(({ key, label, values }) => (
              <Choice
                key={key}
                label={t(label)}
                value={save.cfg[key]}
                options={values.map((value) => ({ value }))}
                onChange={(value) => onOption(key, value)}
              />
            ))}
          </div>
        </div>
        <div className="grid px-4 pb-4">
          <BigButton disabled={locked} onClick={onPlay}>
            {t('play')}
          </BigButton>
        </div>
      </div>
    </main>
  )
}

const Skill = ({ label, percent }: { label: string; percent: number }) => (
  <>
    <span>{label}</span>
    <Bar percent={percent} />
  </>
)

type CardProps = {
  title: string
  place: string
  picture: string
  name: string
  note: string
  locked?: boolean
  onTurn: (step: number) => void
  children: ReactNode
}
const PlayerCard = ({ title, place, picture, name, note, locked = false, onTurn, children }: CardProps) => {
  // Swipe left or right on the card, as well as using the arrows.
  const startX = useRef<number | null>(null)
  const swipeEnd = (e: PointerEvent) => {
    const moved = startX.current === null ? 0 : e.clientX - startX.current
    startX.current = null
    if (Math.abs(moved) > 36) onTurn(moved < 0 ? 1 : -1)
  }
  const arrow = 'absolute bottom-1.75 bg-[#071517a8] ring-1 ring-edge/33 ring-inset hover:bg-chili'
  return (
    <section
      className="glass flex touch-pan-y flex-col rounded-[20px] p-3 leading-snug backdrop-filter-none max-md:p-2.25"
      onPointerDown={(e) => {
        startX.current = (e.target as Element).closest('button') ? null : e.clientX
      }}
      onPointerUp={swipeEnd}
    >
      <h3 className="mb-2 flex justify-between text-[15px] text-dim max-md:text-sm">
        {title} <span>{place}</span>
      </h3>
      <div className="relative overflow-hidden rounded-[14px] bg-deep shadow-[0_0_0_1px_#ffe6c238,0_0_30px_#ffa84a2e]">
        <img
          src={picture}
          alt=""
          draggable={false}
          className={`block h-[clamp(120px,23vh,250px)] w-full object-cover object-[50%_22%] short:h-27.5 ${locked ? 'brightness-42 grayscale-85' : ''}`}
        />
        {locked && <Icon name="lock" className="absolute inset-0 m-auto size-11.5" />}
        <RoundButton className={`${arrow} left-1.75`} label={t('prev')} icon="back" onClick={() => onTurn(-1)} />
        <RoundButton className={`${arrow} right-1.75`} label={t('nxt')} icon="next" onClick={() => onTurn(1)} />
      </div>
      <b className="mt-2.5 text-[19px] max-md:text-base">{name}</b>
      <small className="min-h-9.5 text-sm font-medium text-[#d6e4de]">{note}</small>
      <div className="mt-auto grid grid-cols-[auto_1fr] items-center gap-x-2.25 gap-y-0.75 text-sm font-medium">
        {children}
      </div>
    </section>
  )
}
