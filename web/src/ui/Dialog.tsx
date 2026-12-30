import type { ReactNode } from 'react'

/** A box in the middle of the screen. The page behind it is dimmed. */
export const Dialog = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="fixed inset-0 z-10 grid touch-pan-y place-items-center overflow-y-auto bg-deep/80 p-4">
    <section
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="dialog grid max-h-full w-[min(430px,100%)] gap-3 overflow-y-auto rounded-[26px] px-5 pt-5.5 pb-5 short:gap-2 short:py-3.5"
    >
      <h2 className="text-center font-title text-4xl leading-snug short:text-[26px]">{title}</h2>
      {children}
    </section>
  </div>
)
