import { mixHex } from "@agenteschat/ui/agent/engine";

/**
 * The launch splash: pure pieces the screen and the tests share. No React
 * Native imports. Times in seconds.
 */
export const LAUNCH = {
  /** The shortest it plays before it may leave, once its rise is under way. */
  min: 0.9,
  /**
   * Ready this soon (its first frames: the session and the workspace kept from last time), it leaves at once, with no
   * minimum to sit through: its rise had barely begun.
   */
  quick: 0.15,
  /** The sky rising and the agent lifting with it. */
  rise: 0.85,
  /** Leaving: the agent and the name go up and out first, the sky sinks, the screen fades into the app. */
  exit: 0.55,
  /** Leaving with reduced motion: a short fade. */
  reducedExit: 0.25,
  /** When the name comes in. */
  nameAt: 0.45,
  /** How long it waits before one line says why it is still here. */
  lineAfter: 2.5,
  /** How high the sky rises (share of the screen's height). */
  sky: 0.5,
  /** How far the agent lifts with it (points). */
  lift: 26,
  /** Waiting on something the person can act on (a server that doesn't answer): the agent's height, as a share of the screen. */
  waitingAgent: 0.3,
  /** And the sky's level then (its top just under the name). */
  waitingSky: 0.56,
} as const;

/** The native launch image (assets/images/splash-icon.png) is 120 pt wide. */
export const NATIVE_IMAGE = 120;
/** The whole sleepy tile has the native image's size, centered on the screen. */
export const LOGO = NATIVE_IMAGE;

/** One breath, 0 to 1 and back. Zero matches the native image and reduced-motion state. */
export function sleepMotion(phase: number) {
  "worklet";
  const k = Math.min(1, Math.max(0, phase));
  return {
    scaleX: 1 + 0.025 * k,
    scaleY: 1 + 0.04 * k,
    rotate: -1.2 * k,
    faceY: -0.012 * k,
    dreamY: -0.04 * k,
    dreamOpacity: 1 - 0.65 * k,
  };
}

/** Whether the app, ready `readyMs` after the splash came up, skips its minimum (`LAUNCH.quick`). */
export const launchesAtOnce = (readyMs: number) => readyMs <= LAUNCH.quick * 1000;

/** The line under the name while it waits: none at first, then why (no network, or just slow). */
export function waitLine(late: boolean, offline: boolean): "offline" | "slow" | null {
  if (!late) return null;
  return offline ? "offline" : "slow";
}

/** The little pixel agents going up through the sky: a column each, their own pace and start. */
export const SPRITES = [
  { x: 0.08, speed: 0.05, phase: 0.1 },
  { x: 0.25, speed: 0.072, phase: 0.55 },
  { x: 0.41, speed: 0.04, phase: 0.3 },
  { x: 0.58, speed: 0.065, phase: 0.8 },
  { x: 0.74, speed: 0.045, phase: 0.05 },
  { x: 0.9, speed: 0.06, phase: 0.62 },
] as const;

/**
 * Where a sprite is (share of the height from the top) with the sky at `level`: it rises from `bottom` (near the
 * screen's bottom, or above what the splash shows there) to a little under the sky's top and starts again; null
 * while the sky is too low to hold it.
 */
export function spriteY(sprite: (typeof SPRITES)[number], t: number, level: number, bottom = 0.95): number | null {
  "worklet";
  const travel = bottom - (1 - level) - 0.06;
  if (travel <= 0.04) return null;
  const k = t * sprite.speed + sprite.phase * travel;
  return bottom - (k - travel * Math.floor(k / travel));
}

/**
 * The sky's tones, deep to light from the screen's background. `dusk`: the sky of a team's own server (lilac, as
 * the workspace's sky at dusk), so the splash that waits on that server says which one fell silent.
 */
export function launchSkyTones(bg: string, dark: boolean, dusk = false): string[] {
  if (dusk) {
    const [deep, light] = dark ? ["#4a40a8", "#7b6fe0"] : ["#c9c0ff", "#aaa6f5"];
    return dark
      ? [bg, mixHex(bg, deep, 0.14), mixHex(bg, deep, 0.3), mixHex(bg, deep, 0.48), mixHex(bg, light, 0.66)]
      : [bg, mixHex(bg, deep, 0.22), mixHex(bg, deep, 0.48), mixHex(bg, deep, 0.78), deep, light];
  }
  if (dark)
    return [
      bg,
      mixHex(bg, "#2b74e6", 0.14),
      mixHex(bg, "#2b74e6", 0.3),
      mixHex(bg, "#2b74e6", 0.48),
      mixHex(bg, "#4b93ff", 0.66),
    ];
  return [
    bg,
    mixHex(bg, "#a6cfff", 0.22),
    mixHex(bg, "#a6cfff", 0.48),
    mixHex(bg, "#a6cfff", 0.78),
    "#a6cfff",
    "#78b4ff",
  ];
}
