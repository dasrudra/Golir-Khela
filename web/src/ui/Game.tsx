/** Chooses which screen and which dialog box to show, and connects them to the game loop. */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { applyQuality, cheer } from '../engine/stage'
import { hud } from '../game/hud'
import { listenToKeys } from '../game/input'
import { live } from '../game/live'
import { boot, setPaused, showDemo, SPORTS, startMatch } from '../game/loop'
import { recordResult } from '../game/progress'
import { onMatchEnd } from '../game/result'
import { currentHero, heroesFor, levelOf, openCount, rivalsFor } from '../game/roster'
import { save, store } from '../game/save'
import { applyMute, sound, startSound } from '../game/sound'
import { t } from '../game/text'
import type { MatchConfig, MatchResult, Rival, SportId } from '../game/types'
import { HowToPlay, PauseMenu, Players, Result, Toss } from './dialogs'
import { Home } from './Home'
import { Hud } from './Hud'
import { heroPicture, rivalPicture } from './look'
import { Settings } from './Settings'

type Screen = 'home' | 'match'
type Box =
  | { kind: 'how'; beforeMatch: boolean }
  | { kind: 'toss'; won: boolean; theyBat: boolean }
  | { kind: 'players'; side: 'you' | 'rival' }
  | { kind: 'pause' }
  | { kind: 'settings'; from: 'menu' | 'pause' }
  | { kind: 'result'; result: MatchResult; earned: number; unlocked: Rival | null }

const Game = () => {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [screen, setScreen] = useState<Screen>('home')
  const [box, setBox] = useState<Box | null>(null)
  const [sport, setSport] = useState<SportId>('badminton')
  const [rivalNo, setRivalNo] = useState(() => openCount('badminton') - 1)
  const [touch, setTouch] = useState(() => matchMedia('(pointer: coarse)').matches)
  /** `save` is a plain object, so tell React when something in it has changed. */
  const [, saveChanged] = useReducer((n: number) => n + 1, 0)
  const config = useRef<MatchConfig | null>(null)
  const resultTimer = useRef(0)
  const rivals = rivalsFor(sport)

  /** React calls this when the canvas is on the page. */
  const attach = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return
    try {
      boot(canvas)
      setState('ready')
    } catch (error) {
      console.error(error)
      setState('failed')
    }
  }, [])
  useEffect(() => {
    document.documentElement.lang = save.lang
  })

  const pause = useCallback(() => {
    if (!live.playing) return
    setPaused(true)
    // Keep a box that is already open, such as the settings.
    setBox((open) => open ?? { kind: 'pause' })
  }, [])
  useEffect(() => {
    live.pause = pause
    const stopKeys = listenToKeys()
    const onPointer = (e: globalThis.PointerEvent) => {
      if (e.pointerType === 'touch') setTouch(true)
    }
    const onKey = (e: KeyboardEvent) => {
      if (/^(Key|Arrow|Space)/.test(e.code)) setTouch(false)
    }
    // The first click unlocks sound; every menu click makes a small sound.
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest('button')) return
      startSound()
      if (!live.playing) sound.click()
    }
    addEventListener('pointerdown', onPointer, true)
    addEventListener('keydown', onKey)
    addEventListener('click', onClick, true)
    return () => {
      stopKeys()
      removeEventListener('pointerdown', onPointer, true)
      removeEventListener('keydown', onKey)
      removeEventListener('click', onClick, true)
    }
  }, [pause])

  useEffect(() => {
    onMatchEnd((result) => {
      // The match is over, so Escape must not open the pause box any more.
      live.pause = () => {}
      const { earned, unlocked } = recordResult(sport, rivalNo, config.current?.rival.lvl ?? 0, result)
      sound.cheer(result.win ? 1 : 0.4)
      cheer(1)
      hud.hideMeter()
      resultTimer.current = setTimeout(() => setBox({ kind: 'result', result, earned, unlocked }), 1300)
    })
  }, [sport, rivalNo])

  const changeSave = useCallback(
    (change: Partial<typeof save>) => {
      Object.assign(save, change)
      store()
      if ('sound' in change) applyMute()
      if ('gfx' in change) applyQuality()
      if ('lang' in change && live.playing) hud.buttons(SPORTS[sport].buttons())
      saveChanged()
    },
    [sport],
  )

  const toggleSound = () => changeSave({ sound: !save.sound })

  const openSport = (id: SportId) => {
    if (id === sport) return
    setSport(id)
    setRivalNo(openCount(id) - 1)
    showDemo(id)
  }
  const chooseHero = (i: number) => {
    changeSave({ hero: heroesFor(sport)[i].id })
    showDemo(sport)
  }
  const turnHero = (step: number) => {
    const heroes = heroesFor(sport)
    chooseHero((heroes.indexOf(currentHero(sport)) + step + heroes.length) % heroes.length)
  }
  const changeLevel = (percent: number | null) => {
    const levels = { ...save.level[sport] }
    if (percent === null) delete levels[rivalNo]
    else levels[rivalNo] = percent / 100
    changeSave({ level: { ...save.level, [sport]: levels } })
  }
  /** The opponent at the difficulty you chose. */
  const opponent = (no: number) => ({ ...rivals[no], lvl: levelOf(sport, rivals[no]) })
  const goHome = () => {
    clearTimeout(resultTimer.current)
    showDemo(sport)
    setBox(null)
    setScreen('home')
  }

  const begin = (matchConfig: MatchConfig) => {
    clearTimeout(resultTimer.current)
    config.current = matchConfig
    live.pause = pause
    setBox(null)
    setScreen('match')
    startMatch(sport, matchConfig)
  }
  /** Cricket starts with a toss; the other sports start at once. */
  const prepare = (no: number) => {
    setRivalNo(no)
    if (sport === 'cricket') setBox({ kind: 'toss', won: Math.random() < 0.5, theyBat: Math.random() < 0.5 })
    else begin({ ...save.cfg, rival: opponent(no) })
  }
  const play = () => {
    if (save.seen[sport]) {
      prepare(rivalNo)
      return
    }
    changeSave({ seen: { ...save.seen, [sport]: true } })
    setBox({ kind: 'how', beforeMatch: true })
  }
  const resume = () => {
    setPaused(false)
    setBox(null)
  }

  return (
    <>
      <canvas ref={attach} aria-hidden="true" className="fixed inset-0 block size-full" />
      <div
        className={`veil pointer-events-none fixed inset-0 transition-opacity duration-400 ${screen === 'match' ? 'opacity-0' : ''}`}
      />

      {state === 'ready' && screen === 'home' && (
        <Home
          sport={sport}
          rivalNo={rivalNo}
          touch={touch}
          onSport={openSport}
          onHero={turnHero}
          onRival={(step) => setRivalNo((rivalNo + step + rivals.length) % rivals.length)}
          onLevel={changeLevel}
          onList={(side) => setBox({ kind: 'players', side })}
          onOption={(key, value) => changeSave({ cfg: { ...save.cfg, [key]: value } })}
          onSound={toggleSound}
          onLanguage={() => changeSave({ lang: save.lang === 'bn' ? 'en' : 'bn' })}
          onSettings={() => setBox({ kind: 'settings', from: 'menu' })}
          onHelp={() => setBox({ kind: 'how', beforeMatch: false })}
          onPlay={play}
        />
      )}
      {screen === 'match' && (
        <Hud
          touch={touch}
          faces={[heroPicture(currentHero(sport), sport), rivalPicture(rivals[rivalNo], sport)]}
          onSound={toggleSound}
          onPause={() => live.pause()}
        />
      )}

      {box?.kind === 'how' && (
        <HowToPlay
          sport={sport}
          touch={touch}
          button={t(box.beforeMatch ? 'howGo' : 'done')}
          onDone={() => (box.beforeMatch ? prepare(rivalNo) : setBox(null))}
        />
      )}
      {box?.kind === 'players' && (
        <Players
          side={box.side}
          sport={sport}
          rivalNo={rivalNo}
          onPick={(i) => {
            if (box.side === 'you') chooseHero(i)
            else setRivalNo(i)
            setBox(null)
          }}
          onDone={() => setBox(null)}
        />
      )}
      {box?.kind === 'toss' && (
        <Toss
          won={box.won}
          theyBat={box.theyBat}
          onStart={(batFirst) => begin({ ...save.cfg, rival: opponent(rivalNo), batFirst })}
        />
      )}
      {box?.kind === 'pause' && (
        <PauseMenu
          onResume={resume}
          onRestart={() => config.current && begin(config.current)}
          onSettings={() => setBox({ kind: 'settings', from: 'pause' })}
          onQuit={goHome}
        />
      )}
      {box?.kind === 'settings' && (
        <Settings
          sport={sport}
          onChange={changeSave}
          onDone={() => setBox(box.from === 'pause' ? { kind: 'pause' } : null)}
        />
      )}
      {box?.kind === 'result' && (
        <Result
          result={box.result}
          earned={box.earned}
          unlocked={box.unlocked}
          hasNext={rivalNo < rivals.length - 1}
          onNext={() => prepare(rivalNo + 1)}
          onAgain={() => prepare(rivalNo)}
          onMenu={goHome}
        />
      )}

      {state === 'failed' && (
        <p className="fixed inset-0 grid place-content-center bg-night p-6 text-center">{t('noGL')}</p>
      )}
    </>
  )
}
export default Game
