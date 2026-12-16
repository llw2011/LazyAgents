import { type CSSProperties, useId } from "react";
import type { SkyPair } from "../agent/engine.js";
import { MARK, MARK_COLORS } from "../brand/lazyagents.js";
import { cx } from "../cx";

/**
 * The LazyAgents mark (this fork's own; packages/ui/src/brand/lazyagents.js): a round sleepy face with an antenna and
 * two "z"s on a rounded tile. Mono: one color, the face's lines cut in the surface's color.
 */
export function LogoMark({
  size,
  className,
  label,
  sky,
}: {
  size?: number;
  className?: string;
  label?: string;
  sky?: SkyPair;
}) {
  const id = `ac-logo-${useId().replace(/[^\w-]/g, "")}`;
  const a = MARK.antenna;
  return (
    <svg
      viewBox="0 0 1024 1024"
      className={cx("ac-logo__mark", className)}
      style={size ? { width: size, height: size } : undefined}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id={`${id}-tile`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky?.[0] ?? MARK_COLORS.tileTop} />
          <stop offset="1" stopColor={sky?.[1] ?? MARK_COLORS.tileBottom} />
        </linearGradient>
        <linearGradient id={`${id}-head`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={MARK_COLORS.head} />
          <stop offset="1" stopColor={MARK_COLORS.headLow} />
        </linearGradient>
      </defs>
      <rect className="ac-logo__body" width="1024" height="1024" rx={MARK.tileRadius} fill={`url(#${id}-tile)`} />
      <g className="ac-logo__face">
        <path
          d={`M${a.x1} ${a.y1} L${a.x2} ${a.y2}`}
          stroke={MARK_COLORS.headLow}
          strokeWidth={a.width}
          strokeLinecap="round"
        />
        <circle cx={a.ball.cx} cy={a.ball.cy} r={a.ball.r} fill={MARK_COLORS.headLow} />
        <circle cx={MARK.head.cx} cy={MARK.head.cy} r={MARK.head.r} fill={`url(#${id}-head)`} />
      </g>
      <g
        className="ac-logo__eyes"
        fill="none"
        stroke={MARK_COLORS.eye}
        strokeWidth={MARK.eyeWidth}
        strokeLinecap="round"
      >
        {MARK.eyes.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="ac-logo__zs" fill="none" stroke={MARK_COLORS.z} strokeLinecap="round" strokeLinejoin="round">
        {MARK.zs.map((z) => (
          <path key={z.d} d={z.d} strokeWidth={z.width} />
        ))}
      </g>
    </svg>
  );
}

export interface LogoProps {
  /** `main` (app) or `expanded` (the same, kept for the places that asked for the longer logo). */
  variant?: "main" | "expanded";
  /** One-color version. */
  mono?: boolean;
  /** Font size in px; the mark scales with it. Below 18px use `LogoMark` alone. */
  size?: number;
  /** On a phone (640px and narrower) the mark alone, for a header that needs the room; its name stays the same. */
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** "LazyAgents" logo: mark + wordmark. Accessible name "LazyAgents". */
export function Logo({ variant = "main", mono, compact, size = 24, className, style }: LogoProps) {
  return (
    <span
      className={cx(
        "ac-logo",
        mono && "ac-logo--mono",
        variant === "expanded" && "ac-logo--expanded",
        compact && "ac-logo--compact",
        className,
      )}
      style={{ fontSize: size, ...style }}
      role="img"
      aria-label="LazyAgents"
    >
      <LogoMark />
      <span className="ac-logo__word" aria-hidden="true">
        <span>Lazy</span>
        <span className="ac-logo__agents">Agents</span>
      </span>
    </span>
  );
}
