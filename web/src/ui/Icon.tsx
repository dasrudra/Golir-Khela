const PATHS = {
  gear: 'M12 8.800a3.200 3.200 0 1 0 0 6.400a3.200 3.200 0 0 0 0-6.400M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  help: 'M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.800v.1',
  soundOn: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11',
  soundOff: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',
  lock: 'M7 11h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2M8 11V8a4 4 0 0 1 8 0v3',
  pause: 'M9 6v12M15 6v12',
  badminton: 'M9.500 14.500 4 20M14.500 3.500a5.500 6.500 45 1 1-.1 0M11 6l7 7M10 9.500l4.500 4.500M14 5l5 5',
  cricket: 'M4 20l3.500-3.500M7 14l3 3 8.500-8.500-3-3zM19.500 17.500a1.800 1.800 0 1 1-.1 0',
  football:
    'M12 3a9 9 0 1 0 .1 0M12 8.500l3.500 2.500-1.300 4H9.800l-1.300-4zM12 3v5.500M3.500 10l5 1M20.500 10l-5 1M7 19.500l2.800-4.500M17 19.500l-2.800-4.500',
}
export type IconName = keyof typeof PATHS

export const Icon = ({ name, className = 'size-5.5' }: { name: IconName; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={`fill-none stroke-current stroke-2 ${className}`}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={PATHS[name]} />
  </svg>
)
