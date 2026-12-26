import type { SkyPair } from "@agenteschat/ui/agent/engine";
import { MARK, MARK_COLORS } from "@agenteschat/ui/brand/lazyagents";
import { useId } from "react";
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

/**
 * The LazyAgents mark, as the web's (`packages/ui` `LogoMark`): a round sleepy face with an antenna and two "z"s on
 * a rounded tile. A workspace without a logo of its own wears it.
 */
export function LogoMark({
  size,
  part,
  sky,
  eyes = true,
  // `fill`: upstream's body-fills-the-box switch; this mark's tile fills its box already, so it changes nothing.
  fill: _fill = false,
}: {
  size: number;
  part?: "tile" | "face" | "dream";
  sky?: SkyPair;
  eyes?: boolean;
  fill?: boolean;
}) {
  const id = `logo-${useId().replace(/[^\w-]/g, "")}`;
  const a = MARK.antenna;
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={`${id}-tile`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky?.[0] ?? MARK_COLORS.tileTop} />
          <Stop offset="1" stopColor={sky?.[1] ?? MARK_COLORS.tileBottom} />
        </LinearGradient>
        <LinearGradient id={`${id}-head`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={MARK_COLORS.head} />
          <Stop offset="1" stopColor={MARK_COLORS.headLow} />
        </LinearGradient>
      </Defs>
      {!part || part === "tile" ? (
        <Rect width="1024" height="1024" rx={MARK.tileRadius} fill={`url(#${id}-tile)`} />
      ) : null}
      {!part || part === "face" ? (
        <G>
          <Path
            d={`M${a.x1} ${a.y1} L${a.x2} ${a.y2}`}
            stroke={MARK_COLORS.headLow}
            strokeWidth={a.width}
            strokeLinecap="round"
          />
          <Circle cx={a.ball.cx} cy={a.ball.cy} r={a.ball.r} fill={MARK_COLORS.headLow} />
          <Circle cx={MARK.head.cx} cy={MARK.head.cy} r={MARK.head.r} fill={`url(#${id}-head)`} />
          {eyes ? (
            <G fill="none" stroke={MARK_COLORS.eye} strokeWidth={MARK.eyeWidth} strokeLinecap="round">
              {MARK.eyes.map((d) => (
                <Path key={d} d={d} />
              ))}
            </G>
          ) : null}
        </G>
      ) : null}
      {!part || part === "dream" ? (
        <G fill="none" stroke={MARK_COLORS.z} strokeLinecap="round" strokeLinejoin="round">
          {MARK.zs.map((z) => (
            <Path key={z.d} d={z.d} strokeWidth={z.width} />
          ))}
        </G>
      ) : null}
    </Svg>
  );
}
