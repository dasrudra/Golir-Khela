import { lazy, Suspense } from 'react'
import { t } from './game/text'

// The 3D engine is large, so it loads after the title is already on screen.
const Game = lazy(() => import('./ui/Game'))

const Loading = () => (
  <div className="fixed inset-0 grid place-content-center gap-2 bg-night p-6 text-center">
    <h1 className="title text-[clamp(44px,11vw,76px)] leading-snug">{t('title')}</h1>
    <p className="text-dim">{t('loading')}</p>
  </div>
)

const App = () => (
  <Suspense fallback={<Loading />}>
    <Game />
  </Suspense>
)
export default App
