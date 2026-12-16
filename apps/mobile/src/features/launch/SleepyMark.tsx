import { useEffect } from "react";
import { AppState, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { LogoMark } from "@/ui/LogoMark";
import { sleepMotion } from "./logic";

/** The existing brand mark, breathing gently while its dream letters drift above it. */
export function SleepyMark({ size, still }: { size: number; still: boolean }) {
  const phase = useSharedValue(0);
  useEffect(() => {
    const update = (active: boolean) => {
      cancelAnimation(phase);
      phase.value = 0;
      if (!still && active) {
        phase.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true);
      }
    };
    update(AppState.currentState === "active");
    const sub = AppState.addEventListener("change", (state) => update(state === "active"));
    return () => {
      sub.remove();
      cancelAnimation(phase);
    };
  }, [phase, still]);
  const breath = useAnimatedStyle(() => {
    const motion = sleepMotion(phase.value);
    return {
      transform: [
        { translateY: size * motion.faceY },
        { scaleX: motion.scaleX },
        { scaleY: motion.scaleY },
        { rotate: `${motion.rotate}deg` },
      ],
    };
  });
  const dream = useAnimatedStyle(() => {
    const motion = sleepMotion(phase.value);
    return { opacity: motion.dreamOpacity, transform: [{ translateY: size * motion.dreamY }] };
  });
  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LogoMark size={size} part="tile" />
      <Animated.View style={[StyleSheet.absoluteFill, breath]}>
        <LogoMark size={size} part="face" />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, dream]}>
        <LogoMark size={size} part="dream" />
      </Animated.View>
    </View>
  );
}
