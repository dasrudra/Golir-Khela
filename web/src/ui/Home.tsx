/** The whole menu: one clear glass panel over the live street. */
import { useRef } from 'react'
import type { CSSProperties, PointerEvent, ReactNode } from 'react'
import { keyFor } from '../game/controls'
import { rankProgress, totals } from '../game/progress'
import { currentHero, heroesFor, levelOf, nameOf, openCount, rivalsFor, tagOf } from '../game/roster'
import { save } from '../game/save'
import { num, t } from '../game/text'
import type { TextKey } from '../game/text'
import type { MatchOptions, Move, SportId } from '../game/types'
import { ActionArt } from './ActionArt'
import { actionKey, MAIN_ACTIONS, toneOf } from './actions'
import { Icon } from './Icon'
import { heroPicture, rivalPicture, SPORT_LOOK } from './look'
import { Bar, BigButton, Choice, Keycap, PillButton, RoundButton, Slider } from './parts'

const SPORT_IDS: SportId[] = ['badminton', 'cricket', 'football']

/** Match choices for each sport. */
const OPTIONS: Record<SportId, { key: keyof MatchOptions; label: TextKey; values: number[] }[]> = {
  badminton: [{ key: 'points', label: 'fPoints', values: [11, 15, 21] }],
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
  touch: boolean
  onSport: (sport: SportId) => void
  onHero: (step: number) => void
  onRival: (step: number) => void
  /** Percent, or null to go back to the opponent's own level. */
  onLevel: (percent: number | null) => void
  onList: (side: 'you' | 'rival') => void
  onOption: (key: keyof MatchOptions, value: number) => void
  onSound: () => void
  onLanguage: () => void
  onSettings: () => void
  onHelp: () => void
  onPlay: () => void
}

export const Home = (props: Props) => {
  const { sport, rivalNo, touch, onSport, onHero, onRival, onLevel, onList, onOption, onPlay } = props
  const heroes = heroesFor(sport)
  const hero = currentHero(sport)
  const rivals = rivalsFor(sport)
  const rival = rivals[rivalNo]
  const locked = rivalNo >= openCount(sport)
  return (
    <main className="screen flex flex-col gap-3" style={{ '--accent': SPORT_LOOK[sport].accent } as CSSProperties}>
      <nav className="flex shrink-0 justify-between gap-2">
        <div className="flex gap-2">
          <PillButton icon={save.sound ? 'soundOn' : 'soundOff'} onClick={props.onSound}>
            {t(save.sound ? 'soundIsOn' : 'soundIsOff')}
          </PillButton>
          <PillButton onClick={props.onLanguage}>{save.lang === 'bn' ? 'English' : 'বাংলা'}</PillButton>
        </div>
        <div className="flex gap-2">
          <PillButton icon="help" onClick={props.onHelp}>
            {t('how')}
          </PillButton>
          <PillButton icon="gear" onClick={props.onSettings}>
            {t('settings')}
          </PillButton>
        </div>
      </nav>

      <div className="glass home-panel m-auto w-full max-w-262 rounded-[22px]">
        <div className="home-title flex flex-col gap-1">
          <h1 className="title text-[clamp(46px,6.2vw,74px)] leading-[1.2] short:text-4xl">{t('title')}</h1>
          <p className="text-[26px] leading-tight font-bold text-gold max-md:text-[22px] short:text-lg">
            {t('subtitle')}
          </p>
          <p className="text-[19px] text-[#ffc9a3] max-md:text-[17px] short:hidden">{t('tagline')}</p>
        </div>

        <div className="home-sports grid grid-cols-3 gap-2" role="group" aria-label={t('chooseSport')}>
          {SPORT_IDS.map((id) => (
            <SportTab key={id} sport={id} chosen={id === sport} onPick={() => onSport(id)} />
          ))}
        </div>

        <Controls sport={sport} touch={touch} />
        <Profile />

        <div className="home-players grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 max-md:gap-1.5">
          <PlayerCard
            title={t('you')}
            place={`${num(heroes.indexOf(hero) + 1)}/${num(heroes.length)}`}
            picture={heroPicture(hero, sport)}
            name={nameOf(hero)}
            note={tagOf(hero)}
            tall={sport === 'badminton'}
            onTurn={onHero}
            onList={() => onList('you')}
          >
            <Skill label={t('power')} percent={hero.power * 20} />
            <Skill label={t('speed')} percent={hero.speed * 20} />
            <Skill label={t('control')} percent={hero.control * 20} />
          </PlayerCard>
          <b className="versus grid size-12 place-items-center rounded-full text-lg max-md:size-9 max-md:text-sm">VS</b>
          <PlayerCard
            title={t('rival')}
            place={`${num(rivalNo + 1)}/${num(rivals.length)}`}
            picture={rivalPicture(rival, sport)}
            name={nameOf(rival)}
            note={locked ? t('locked') : tagOf(rival)}
            locked={locked}
            tall={sport === 'badminton'}
            onTurn={onRival}
            onList={() => onList('rival')}
            showOnShort
          >
            <Difficulty
              percent={Math.round(levelOf(sport, rival) * 100)}
              changed={save.level[sport][rivalNo] !== undefined}
              locked={locked}
              onLevel={onLevel}
            />
          </PlayerCard>
        </div>

        <div className="home-start grid gap-3 short:gap-1.5">
          <div className="flex flex-wrap gap-x-5 gap-y-2 short:gap-y-1.5">
            {OPTIONS[sport].map(({ key, label, values }) => (
              <Choice
                key={key}
                inline
                label={t(label)}
                value={save.cfg[key]}
                options={values.map((value) => ({ value }))}
                onChange={(value) => onOption(key, value)}
              />
            ))}
          </div>
          <BigButton disabled={locked} onClick={onPlay}>
            {t('play')}
          </BigButton>
        </div>
      </div>
    </main>
  )
}

const SportTab = ({ sport, chosen, onPick }: { sport: SportId; chosen: boolean; onPick: () => void }) => {
  const total = rivalsFor(sport).length
  return (
    <button
      type="button"
      data-sport={sport}
      aria-pressed={chosen}
      onClick={onPick}
      style={{ '--accent': SPORT_LOOK[sport].accent } as CSSProperties}
      className="sport-tab grid cursor-pointer justify-items-center gap-0.5 rounded-xl px-1.5 pt-2.5 pb-2 text-center short:py-1"
    >
      <Icon name={sport} className="size-7.5 short:hidden" />
      <b className="text-[17px] leading-tight max-md:text-[15px]">{t(`${sport}S`)}</b>
      <small className="text-sm font-medium text-dim">
        {num(Math.min(total, save.beat[sport]))}/{num(total)} {t('beaten')}
      </small>
    </button>
  )
}

const key = (move: Move) => keyFor(save.keys, move)
const Controls = ({ sport, touch }: { sport: SportId; touch: boolean }) => (
  <section className="home-controls grid gap-2 short:hidden" aria-label={t('how')}>
    <div className={`grid gap-2 ${touch ? '' : 'grid-cols-[auto_1fr]'}`}>
      {!touch && (
        <div className="inset grid content-center justify-items-center gap-1 px-2.5 py-2">
          <Keycap>{key('up')}</Keycap>
          <div className="flex gap-1">
            <Keycap>{key('left')}</Keycap>
            <Keycap>{key('down')}</Keycap>
            <Keycap>{key('right')}</Keycap>
          </div>
          <small className="mt-0.5 text-[15px]">{t('move')}</small>
        </div>
      )}
      <div className="inset grid grid-cols-4 gap-1 px-1.5 py-2.5">
        {MAIN_ACTIONS[sport].map((action, i) => (
          <div key={action} className="grid content-start justify-items-center gap-1 text-center">
            <span className="orb size-12" style={{ '--tone': toneOf(action) } as CSSProperties}>
              <ActionArt action={action} />
            </span>
            {!touch && <Keycap>{actionKey(i)}</Keycap>}
            <small className="text-[15px] leading-tight">{t(action)}</small>
          </div>
        ))}
      </div>
    </div>
    <p className="text-center text-[15px] leading-snug font-medium text-[#efe6d6]">{t(`${sport}Tip`)}</p>
  </section>
)

const Profile = () => {
  const { rank, next, percent } = rankProgress()
  const { played, won } = totals()
  return (
    <footer className="home-profile inset grid gap-1.5 px-3.5 py-2.5 short:hidden">
      <div className="flex items-baseline justify-between gap-2">
        <b className="text-lg leading-tight text-gold">{rank[save.lang]}</b>
        <span className="text-[15px]">
          {num(save.points)} {t('pointsL')} · {num(won)}/{num(played)} {t('wins')}
        </span>
      </div>
      <Bar percent={percent} />
      {next && (
        <small className="text-sm font-medium text-dim">
          {t('nextRank')}: {next[save.lang]} ({num(next.from)})
        </small>
      )}
    </footer>
  )
}

const Skill = ({ label, percent }: { label: string; percent: number }) => (
  <>
    <span>{label}</span>
    <Bar percent={percent} />
  </>
)

/** Below each percent, the word for it. */
const LEVEL_WORDS: [below: number, word: TextKey][] = [
  [40, 'easy'],
  [65, 'middling'],
  [85, 'hard'],
  [101, 'ustad'],
]
type DifficultyProps = {
  percent: number
  changed: boolean
  locked: boolean
  onLevel: (percent: number | null) => void
}
const Difficulty = ({ percent, changed, locked, onLevel }: DifficultyProps) => {
  const word = t(LEVEL_WORDS.find(([below]) => percent < below)![1])
  return (
    <div className="col-span-2">
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-2">
        <span>{t('difficulty')}</span>
        <span className="flex items-center gap-1.5 text-gold">
          {changed && !locked && (
            <button
              type="button"
              onClick={() => onLevel(null)}
              className="pill cursor-pointer px-2 text-[13px] leading-5.5 text-cream"
            >
              {t('ownLevel')}
            </button>
          )}
          <b>{word}</b>
        </span>
      </div>
      <Slider
        label={t('difficulty')}
        value={percent}
        min={10}
        text={`${word}, ${num(percent)}%`}
        disabled={locked}
        onChange={onLevel}
      />
    </div>
  )
}

type CardProps = {
  title: string
  place: string
  picture: string
  name: string
  note: string
  /** The racket is above the head, so keep the top of the picture in view. */
  tall: boolean
  locked?: boolean
  /** Keep the lines under the name on a phone held sideways. */
  showOnShort?: boolean
  onTurn: (step: number) => void
  onList: () => void
  children: ReactNode
}
const PlayerCard = ({
  title,
  place,
  picture,
  name,
  note,
  tall,
  locked = false,
  showOnShort,
  onTurn,
  onList,
  children,
}: CardProps) => {
  // Swipe left or right on the card, as well as using the arrows.
  const startX = useRef<number | null>(null)
  const swipeEnd = (e: PointerEvent) => {
    const moved = startX.current === null ? 0 : e.clientX - startX.current
    startX.current = null
    if (Math.abs(moved) > 36) onTurn(moved < 0 ? 1 : -1)
  }
  const arrow = 'pill absolute top-1/2 -translate-y-1/2 size-10'
  return (
    <section
      className="flex min-w-0 touch-pan-y flex-col self-stretch leading-snug"
      onPointerDown={(e) => {
        startX.current = (e.target as Element).closest('button, input') ? null : e.clientX
      }}
      onPointerUp={swipeEnd}
    >
      <h2 className="mb-1.5 flex items-center justify-between gap-1 text-[15px] whitespace-nowrap max-md:text-[13px] leading-tight font-medium text-[#e9dfcf]">
        {title}
        <button
          type="button"
          aria-label={`${title}: ${t('everyone')}`}
          onClick={onList}
          className="pill flex cursor-pointer items-center gap-1.5 px-2.5 leading-6 max-md:px-1.5 short:px-1.5"
        >
          <Icon name="people" className="size-4 max-md:hidden short:hidden" />
          {place}
        </button>
      </h2>
      <div className="photo relative overflow-hidden rounded-[14px]">
        <img
          src={picture}
          alt=""
          draggable={false}
          className={`block h-[clamp(120px,27vh,250px)] w-full object-cover short:h-32 ${tall ? 'object-[50%_4%]' : 'object-[50%_24%]'} ${locked ? 'brightness-42 grayscale-85' : ''}`}
        />
        {locked && <Icon name="lock" className="absolute inset-0 m-auto size-11.5" />}
        <RoundButton className={`${arrow} left-1.5`} label={t('prev')} icon="back" onClick={() => onTurn(-1)} />
        <RoundButton className={`${arrow} right-1.5`} label={t('nxt')} icon="next" onClick={() => onTurn(1)} />
      </div>
      <b className="mt-2 text-xl leading-normal max-md:text-[17px]">{name}</b>
      <small className="mb-1 min-h-5 text-[15px] leading-tight font-medium text-[#ddd5c6] short:hidden">{note}</small>
      <div
        className={`grid grid-cols-[auto_1fr] items-center gap-x-2.25 gap-y-0.5 text-[15px] font-medium ${showOnShort ? '' : 'short:hidden'}`}
      >
        {children}
      </div>
    </section>
  )
}
