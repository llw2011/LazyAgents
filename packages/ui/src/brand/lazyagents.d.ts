/** Types for lazyagents.js (plain JavaScript, also run by Node in the icon scripts). */
export const MARK_COLORS: {
  tileTop: string;
  tileBottom: string;
  head: string;
  headLow: string;
  eye: string;
  z: string;
};
export const MARK: {
  tileRadius: number;
  head: { cx: number; cy: number; r: number };
  antenna: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    width: number;
    ball: { cx: number; cy: number; r: number };
  };
  eyes: string[];
  eyeWidth: number;
  zs: { d: string; width: number }[];
};
export function markSvg(options?: { size?: number; tile?: boolean; title?: string; id?: string }): string;
