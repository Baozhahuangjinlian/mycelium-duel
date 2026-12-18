// Keyboard map: the whole duel is playable without the mouse.
// 1-8 pick a hand card, Q/W/E plant it in a lane, S stakes, Enter reveals.

export const KEYS = {
  pick: ['1', '2', '3', '4', '5', '6', '7', '8'],
  lane: ['q', 'w', 'e'],
};

export function bindKeys(handlers) {
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    const pick = KEYS.pick.indexOf(key);
    if (pick >= 0) return handlers.pick?.(pick);
    const lane = KEYS.lane.indexOf(key);
    if (lane >= 0) return handlers.lane?.(lane);
    if (key === 'enter' || key === ' ') { event.preventDefault(); return handlers.confirm?.(); }
    if (key === 's') return handlers.stake?.();
    if (key === 'h') return handlers.hint?.();
    if (key === 'u' || key === 'backspace') return handlers.undo?.();
    if (key === 'm') return handlers.mute?.();
    if (key === 'escape') return handlers.escape?.();
  });
}
