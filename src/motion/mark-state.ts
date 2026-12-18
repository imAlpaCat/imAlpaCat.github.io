// 左上角 >_< 标志的表情状态机纯计算：不碰 DOM / Canvas，可直接单元测试。

export type FaceName =
  | 'reset'
  | 'record'
  | 'lost'
  | 'prompt'
  | 'idle'
  | 'blink'
  | 'happy'
  | 'dizzy'
  | 'sleep'
  | 'wake'
  | 'poke0'
  | 'poke1'
  | 'poke2'
  | 'poke3'
  | 'lightsOff'
  | 'lightsOn';

export interface MarkStateInput {
  now: number;
  calm: boolean;
  bootAt: number;
  lastInput: number;
  pokeT: number;
  pokes: number;
  scrollT: number;
  wakeT: number;
  themeT: number;
  themeFace: 'lightsOff' | 'lightsOn' | '';
  hover: boolean;
  blinkAt: number;
}

/** 根据当前时间戳与交互状态决定应该展示哪个表情（优先级：开场 > 戳 > 晕 > 惊醒 > 切主题 > 悬停 > 睡着 > 眨眼 > 待机）。 */
export function resolveFace(s: MarkStateInput): FaceName {
  if (!s.calm && s.now - s.bootAt < 1600) return 'prompt';
  if (s.now - s.pokeT < 1100) return `poke${Math.min(3, Math.max(0, s.pokes - 1))}` as FaceName;
  if (s.now - s.scrollT < 1100) return 'dizzy';
  if (s.now - s.wakeT < 900) return 'wake';
  if (s.now - s.themeT < 1400 && s.themeFace) return s.themeFace;
  if (s.hover) return 'happy';
  if (s.now - s.lastInput > 60000) return 'sleep';
  if (!s.calm && s.now > s.blinkAt) return 'blink';
  return 'idle';
}
