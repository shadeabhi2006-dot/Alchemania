export type MotionSetting = 'system' | 'full' | 'reduced';

export interface Settings {
  sound: boolean;
  volume: number; // 0..1
  ambience: boolean;
  motion: MotionSetting;
  hints: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  volume: 0.6,
  ambience: false,
  motion: 'system',
  hints: true,
};

export function sanitizeSettings(raw: unknown): Settings {
  const s = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Partial<Record<keyof Settings, unknown>>;
  if (typeof r.sound === 'boolean') s.sound = r.sound;
  if (typeof r.volume === 'number' && r.volume >= 0 && r.volume <= 1) s.volume = r.volume;
  if (typeof r.ambience === 'boolean') s.ambience = r.ambience;
  if (r.motion === 'system' || r.motion === 'full' || r.motion === 'reduced') s.motion = r.motion;
  if (typeof r.hints === 'boolean') s.hints = r.hints;
  return s;
}

export function prefersReducedMotion(setting: MotionSetting): boolean {
  if (setting === 'reduced') return true;
  if (setting === 'full') return false;
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
