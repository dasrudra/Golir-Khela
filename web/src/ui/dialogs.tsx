/** Everything that can appear in the dialog box. */
import { nameOf } from '../game/roster'
import { save } from '../game/save'
import type { Graphics } from '../game/save'
import { HOW, num, t } from '../game/text'
import type { TextKey } from '../game/text'
import type { Lang, MatchResult, Rival, SportId } from '../game/types'
import { Dialog } from './Dialog'
import { BigButton, Choice } from './parts'

const KEY_NAMES = ['J', 'K', 'L', 'Space']
const ACTIONS: Record<SportId, TextKey[]> = {
  badminton: ['clear', 'smash', 'drop', 'dive'],
  cricket: ['defend', 'ground', 'loft', 'run'],
  football: ['pass', 'shoot', 'lob', 'sprint'],
}

type HowProps = { sport: SportId; touch: boolean; button: string; onDone: () => void }
export const HowToPlay = ({ sport, touch, button, onDone }: HowProps) => (
  <Dialog title={t('howTitle')}>
    <ol className="grid list-decimal gap-2.5 ps-6 font-medium">
      {HOW[sport].map(([bn, en]) => (
        <li key={en}>{save.lang === 'bn' ? bn : en}</li>
      ))}
    </ol>
    {!touch && (
      <div className="flex flex-wrap gap-x-3.5 gap-y-2 text-sm">
        <KeyHint name="WASD" action={t('move')} />
        {ACTIONS[sport].map((action, i) => (
          <KeyHint key={action} name={KEY_NAMES[i]} action={t(action)} />
        ))}
      </div>
    )}
    <BigButton autoFocus onClick={onDone}>
      {button}
    </BigButton>
  </Dialog>
)
const KeyHint = ({ name, action }: { name: string; action: string }) => (
  <span>
    <kbd className="me-1.25 rounded-md bg-cream px-2 py-0.5 font-sans font-bold text-ink">{name}</kbd>
    {action}
  </span>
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

type SettingsProps = {
  onChange: (change: Partial<Pick<typeof save, 'lang' | 'sound' | 'gfx' | 'assist'>>) => void
  onDone: () => void
}
export const Settings = ({ onChange, onDone }: SettingsProps) => {
  const languages: { value: Lang; text: string }[] = [
    { value: 'bn', text: 'বাংলা' },
    { value: 'en', text: 'English' },
  ]
  const graphics: { value: Graphics; text: string }[] = [
    { value: 'auto', text: t('auto') },
    { value: 'fast', text: t('fast') },
    { value: 'pretty', text: t('pretty') },
  ]
  const onOff = [
    { value: true, text: t('on') },
    { value: false, text: t('off') },
  ]
  const fullScreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.().catch(() => {})
  }
  return (
    <Dialog title={t('settings')}>
      <Choice label={t('lang')} value={save.lang} options={languages} onChange={(lang) => onChange({ lang })} />
      <Choice label={t('sound')} value={save.sound} options={onOff} onChange={(sound) => onChange({ sound })} />
      <Choice label={t('gfx')} value={save.gfx} options={graphics} onChange={(gfx) => onChange({ gfx })} />
      <Choice label={t('assist')} value={save.assist} options={onOff} onChange={(assist) => onChange({ assist })} />
      <BigButton quiet onClick={fullScreen}>
        {t('full')}
      </BigButton>
      <BigButton onClick={onDone}>{t('done')}</BigButton>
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
