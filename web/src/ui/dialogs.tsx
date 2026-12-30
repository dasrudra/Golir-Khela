/** Everything that can appear in the dialog box. */
import type { CSSProperties } from 'react'
import { currentHero, heroesFor, nameOf, openCount, rivalsFor } from '../game/roster'
import { save } from '../game/save'
import { HOW, num, t } from '../game/text'
import type { MatchResult, Named, Rival, SportId } from '../game/types'
import { ActionArt } from './ActionArt'
import { actionKey, MAIN_ACTIONS, toneOf } from './actions'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { heroPicture, rivalPicture } from './look'
import { BigButton, Keycap } from './parts'

type HowProps = { sport: SportId; touch: boolean; button: string; onDone: () => void }
export const HowToPlay = ({ sport, touch, button, onDone }: HowProps) => (
  <Dialog title={t('howTitle')}>
    <ol className="grid list-decimal gap-2.5 ps-6 font-medium">
      {HOW[sport].map(([bn, en]) => (
        <li key={en}>{save.lang === 'bn' ? bn : en}</li>
      ))}
    </ol>
    <div className="grid grid-cols-4 gap-2 text-center text-[15px]">
      {MAIN_ACTIONS[sport].map((action, i) => (
        <div key={action} className="grid justify-items-center gap-1">
          <span className="orb size-12" style={{ '--tone': toneOf(action) } as CSSProperties}>
            <ActionArt action={action} />
          </span>
          {!touch && <Keycap>{actionKey(i)}</Keycap>}
          {t(action)}
        </div>
      ))}
    </div>
    <BigButton autoFocus onClick={onDone}>
      {button}
    </BigButton>
  </Dialog>
)
type TossProps = { won: boolean; theyBat: boolean; onStart: (batFirst: boolean) => void }
export const Toss = ({ won, theyBat, onStart }: TossProps) =>
  won ? (
    <Dialog title={t('toss')}>
      <BigButton autoFocus onClick={() => onStart(true)}>
        {t('batFirst')}
      </BigButton>
      <BigButton quiet onClick={() => onStart(false)}>
        {t('bowlFirst')}
      </BigButton>
    </Dialog>
  ) : (
    <Dialog title={t('tossLost')}>
      <p className="text-center text-gold">{t(theyBat ? 'theyBat' : 'theyBowl')}</p>
      <BigButton autoFocus onClick={() => onStart(!theyBat)}>
        {t('go')}
      </BigButton>
    </Dialog>
  )

type PauseProps = { onResume: () => void; onRestart: () => void; onSettings: () => void; onQuit: () => void }
export const PauseMenu = ({ onResume, onRestart, onSettings, onQuit }: PauseProps) => (
  <Dialog title={t('pause')}>
    <BigButton autoFocus onClick={onResume}>
      {t('resume')}
    </BigButton>
    <BigButton quiet onClick={onRestart}>
      {t('restart')}
    </BigButton>
    <BigButton quiet onClick={onSettings}>
      {t('settings')}
    </BigButton>
    <BigButton quiet onClick={onQuit}>
      {t('quit')}
    </BigButton>
  </Dialog>
)

type PlayersProps = {
  side: 'you' | 'rival'
  sport: SportId
  rivalNo: number
  onPick: (i: number) => void
  onDone: () => void
}
/** Everyone on one side at a glance, so nobody has to click through them one by one. */
export const Players = ({ side, sport, rivalNo, onPick, onDone }: PlayersProps) => {
  const you = side === 'you'
  const people = you
    ? heroesFor(sport).map((hero) => ({
        who: hero as Named,
        picture: heroPicture(hero, sport),
        chosen: hero === currentHero(sport),
        locked: false,
      }))
    : rivalsFor(sport).map((rival) => ({
        who: rival as Named,
        picture: rivalPicture(rival, sport),
        chosen: rival.no === rivalNo,
        locked: rival.no >= openCount(sport),
      }))
  return (
    <Dialog title={t(side)} icon="people" wide onClose={onDone}>
      <div className="grid grid-cols-4 gap-2 max-md:grid-cols-3">
        {people.map(({ who, picture, chosen, locked }, i) => (
          <button
            key={who.en}
            type="button"
            aria-pressed={chosen}
            aria-label={locked ? `${nameOf(who)}: ${t('locked')}` : nameOf(who)}
            onClick={() => onPick(i)}
            className="face inset relative flex cursor-pointer flex-col overflow-hidden pb-1.5 text-center text-[15px] leading-tight"
          >
            <span className="mb-1.5 block h-24 overflow-hidden">
              <img
                src={picture}
                alt=""
                className={`size-full object-cover ${sport === 'badminton' ? 'origin-[50%_72%] scale-185 object-[50%_42%]' : 'object-[50%_24%]'} ${locked ? 'brightness-42 grayscale-85' : ''}`}
              />
            </span>
            {locked && <Icon name="lock" className="absolute inset-x-0 top-7 mx-auto size-8" />}
            <span className="m-auto px-1">{nameOf(who)}</span>
          </button>
        ))}
      </div>
    </Dialog>
  )
}

type ResultProps = {
  result: MatchResult
  earned: number
  unlocked: Rival | null
  hasNext: boolean
  onNext: () => void
  onAgain: () => void
  onMenu: () => void
}
export const Result = ({ result, earned, unlocked, hasNext, onNext, onAgain, onMenu }: ResultProps) => (
  <Dialog title={t(result.draw ? 'draw' : result.win ? 'youWin' : 'youLose')}>
    <p className="text-center text-4xl leading-tight font-bold">{result.line}</p>
    <dl className="flex justify-center gap-7 text-center">
      {[
        ...result.facts.map((f) => ({ ...f, value: num(f.value) })),
        { label: t('pointsL'), value: `+${num(earned)}` },
      ].map(({ label, value }) => (
        <div key={label}>
          <dt className="text-sm text-dim">{label}</dt>
          <dd className="text-2xl">{value}</dd>
        </div>
      ))}
    </dl>
    {unlocked && (
      <p className="text-center text-gold">
        {t('unlocked')}
        {nameOf(unlocked)}
      </p>
    )}
    {result.win && hasNext && (
      <BigButton autoFocus onClick={onNext}>
        {t('next')}
      </BigButton>
    )}
    <BigButton autoFocus={!(result.win && hasNext)} quiet={result.win && hasNext} onClick={onAgain}>
      {t('again')}
    </BigButton>
    <BigButton quiet onClick={onMenu}>
      {t('menu')}
    </BigButton>
  </Dialog>
)
