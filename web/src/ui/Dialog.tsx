import type { ReactNode } from 'react'
import { t } from '../game/text'
import { Icon } from './Icon'
import type { IconName } from './Icon'
import { RoundButton } from './parts'

type Props = {
  title: string
  /** With an icon, the title moves to the left and a close button appears. */
  icon?: IconName
  wide?: boolean
  onClose?: () => void
  children: ReactNode
}
/** A box in the middle of the screen. The page behind it is dimmed. */
export const Dialog = ({ title, icon, wide, onClose, children }: Props) => (
  <div className="fixed inset-0 z-10 grid touch-pan-y place-items-center overflow-y-auto bg-deep/70 p-4 backdrop-blur-[3px]">
    <section
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`dialog grid max-h-full gap-3 overflow-y-auto rounded-[26px] px-5 pt-5.5 pb-5 short:gap-2 short:py-3.5 ${wide ? 'w-[min(560px,100%)]' : 'w-[min(430px,100%)]'}`}
    >
      {icon ? (
        <header className="flex items-center gap-3">
          <span className="badge grid size-12 shrink-0 place-items-center rounded-full text-gold short:size-9">
            <Icon name={icon} className="size-6" />
          </span>
          <h2 className="flex-1 font-title text-[32px] leading-snug short:text-2xl">{title}</h2>
          {onClose && <RoundButton className="pill size-10.5" label={t('close')} icon="close" onClick={onClose} />}
        </header>
      ) : (
        <h2 className="text-center font-title text-4xl leading-snug short:text-[26px]">{title}</h2>
      )}
      {children}
    </section>
  </div>
)
