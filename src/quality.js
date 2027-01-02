// Graphics quality. "auto" starts from the device type and steps down if a run is not smooth.
export const QUALITY_MODES = ['auto', 'low', 'medium', 'high'];
export const QUALITY = {
  low: { pixelRatio: 1, cityShare: 0.5, shadowSize: 0, glow: false },
  medium: { pixelRatio: 1.5, cityShare: 1, shadowSize: 1024, glow: false },
  high: { pixelRatio: 2, cityShare: 1, shadowSize: 2048, glow: true },
};
const ORDER = ['low', 'medium', 'high'];
const WINDOW_SECONDS = 3;
const SLOW_FPS = 50;

export function createQuality(mode, isTouch, onChange) {
  let current = mode;
  let level;
  let time = 0;
  let frames = 0;
  const startLevel = () => (current === 'auto' ? (isTouch ? 'medium' : 'high') : current);
  level = startLevel();
  return {
    get mode() { return current; },
    get level() { return level; },
    setMode(next) {
      current = next;
      level = startLevel();
      time = frames = 0;
      onChange(level);
    },
    // Call once per frame during a run with the real seconds since the last frame.
    sample(seconds) {
      if (current !== 'auto' || level === 'low' || seconds > 0.25) return;
      time += seconds;
      frames++;
      if (time < WINDOW_SECONDS) return;
      const fps = frames / time;
      time = frames = 0;
      if (fps < SLOW_FPS) {
        level = ORDER[ORDER.indexOf(level) - 1];
        onChange(level);
      }
    },
  };
}
