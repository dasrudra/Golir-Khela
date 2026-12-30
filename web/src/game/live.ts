/** Tiny flags shared by input and sound, so they need not import the whole match code. */
export const live = {
  /** True while a real match is on screen, not the menu backdrop. */
  playing: false,
  /** Set by the match code; called on Escape, P or when the window loses focus. */
  pause: () => {},
}
