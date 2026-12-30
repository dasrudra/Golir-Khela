import type { CSSProperties } from 'react'
import { rankProgress, totals } from '../game/progress'
import { rivalsFor } from '../game/roster'
import { save } from '../game/save'
import { num, t } from '../game/text'
import type { SportId } from '../game/types'
import { SPORT_LOOK, sportPicture } from './look'
import { Bar, RoundButton } from './parts'

const SPORT_IDS: SportId[] = ['badminton', 'cricket', 'football']

type Props = { onPick: (sport: SportId) => void; onSound: () => void; onLanguage: () => void; onSettings: () => void }

export const Home = ({ onPick, onSound, onLanguage, onSettings }: Props) => (
  <main className="screen flex flex-col gap-4.5 *:mx-auto *:w-full *:max-w-310 max-md:gap-3.5 short:gap-2">
    <header className="flex items-start justify-between gap-3">
      <div>
        <h1 className="title -mt-[.12em] text-[clamp(42px,7.4vw,84px)] leading-[1.3] short:text-4xl">{t('title')}</h1>
        <p className="text-[clamp(16px,2vw,20px)] text-shadow-[0_1px_8px_#000]">{t('tagline')}</p>
      </div>
      <nav className="flex gap-2.5">
        <RoundButton
          className="glass"
          label={t('sound')}
          icon={save.sound ? 'soundOn' : 'soundOff'}
          onClick={onSound}
        />
        <RoundButton className="glass" label={t('lang')} onClick={onLanguage}>
          {save.lang === 'bn' ? 'EN' : 'বাং'}
        </RoundButton>
        <RoundButton className="glass" label={t('settings')} icon="gear" onClick={onSettings} />
      </nav>
    </header>
    <div className="mt-auto grid grid-cols-3 gap-4.5 max-md:grid-cols-1 max-md:gap-3">
      {SPORT_IDS.map((sport) => (
        <SportCard key={sport} sport={sport} onPick={() => onPick(sport)} />
      ))}
    </div>
    <Profile />
  </main>
)

const SportCard = ({ sport, onPick }: { sport: SportId; onPick: () => void }) => {
  const total = rivalsFor(sport).length
  const beaten = Math.min(total, save.beat[sport])
  return (
    <button
      type="button"
      data-sport={sport}
      onClick={onPick}
      style={{ '--accent': SPORT_LOOK[sport].accent } as CSSProperties}
      className="glass sport-card relative block h-[clamp(230px,46vh,400px)] cursor-pointer overflow-hidden rounded-3xl text-start max-md:h-[clamp(118px,19vh,160px)] short:h-[min(210px,50vh)]"
    >
      <img
        src={sportPicture(sport)}
        alt=""
        className="absolute inset-0 size-full object-cover object-[50%_30%] md:mask-b-from-48% md:mask-b-to-86% max-md:w-[52%] max-md:object-[50%_20%] max-md:mask-r-from-55%"
      />
      <span className="absolute inset-x-0 bottom-0 grid gap-1 bg-linear-to-t from-[#081315e6] from-54% to-transparent px-5 pt-13 pb-4.5 max-md:inset-y-0 max-md:left-[44%] max-md:content-center max-md:gap-0.5 max-md:bg-none max-md:py-2 max-md:pr-3.5 max-md:pl-1.5">
        <b className="font-title text-[clamp(23px,2.5vw,34px)] leading-normal font-normal text-shadow-[0_0_22px_var(--accent)] max-md:text-[22px]">
          {t(sport)}
        </b>
        <span className="text-[15px] leading-snug">{t(`${sport}D`)}</span>
        <Bar percent={(beaten / total) * 100} className="mt-1.75" />
        <small className="text-sm text-dim">
          {num(beaten)}/{num(total)} {t('beaten')}
        </small>
      </span>
    </button>
  )
}

const Profile = () => {
  const { rank, next, percent } = rankProgress()
  const { played, won } = totals()
  const figures = [
    { label: t('pointsL'), value: save.points },
    { label: t('played'), value: played },
    { label: t('wins'), value: won },
  ]
  return (
    <footer className="glass flex flex-wrap items-center gap-x-8.5 gap-y-3 rounded-[20px] px-5 py-3 max-md:gap-x-4.5 max-md:gap-y-2 max-md:px-4 short:py-1.5">
      <div className="grid flex-[1_1_230px] gap-1 max-md:basis-full">
        <b className="text-lg leading-tight">{rank[save.lang]}</b>
        <Bar percent={percent} className="short:hidden" />
        {next && (
          <small className="text-sm text-dim short:hidden">
            {t('nextRank')}: {next[save.lang]} ({num(next.from)})
          </small>
        )}
      </div>
      {figures.map(({ label, value }) => (
        <div key={label} className="text-center max-md:flex max-md:items-baseline max-md:gap-1.5">
          <b className="block text-2xl leading-tight max-md:text-[19px]">{num(value)}</b>
          <small className="text-sm text-dim">{label}</small>
        </div>
      ))}
    </footer>
  )
}
