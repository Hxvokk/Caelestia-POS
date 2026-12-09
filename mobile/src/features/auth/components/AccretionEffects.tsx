import { useEffect, useState } from "react";
import { Animated, AppState, Easing, StyleSheet } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { useThemePreference } from "../../../shared/config/ThemeProvider";
import { useReducedMotion } from "../../../shared/hooks/useReducedMotion";

// Path of the bright front of the accretion disk, as fractions of the (square) illustration side.
// It follows the lower rim of the plasma disk and stays off the dark center of the black hole.
const PATH = [
  { x: 0.19, y: 0.56 },
  { x: 0.37, y: 0.5 },
  { x: 0.63, y: 0.42 },
  { x: 0.79, y: 0.34 },
  { x: 0.96, y: 0.2 },
];
const CYCLE_MS = 16000; // one pass along the disk
const PAUSE_MS = 3000; // rest between passes, so the restart is never visible
const GLOW = {
  dark: { core: "#60A5FA", edge: "#6366F1" },
  light: { core: "#93C5FD", edge: "#818CF8" },
};

/**
 * A faint traveling glow along the plasma disk. It only animates opacity and transform with the
 * native driver, pauses when the app is in the background and is static with reduced motion.
 */
export function AccretionEffects({ size, left, top }: { size: number; left: number; top: number }) {
  const { scheme } = useThemePreference();
  const reduceMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [appActive, setAppActive] = useState(AppState.currentState === "active");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setAppActive(state === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (reduceMotion || !appActive) return;
    progress.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, { toValue: 1, duration: CYCLE_MS, easing: Easing.linear, useNativeDriver: true }),
        Animated.delay(PAUSE_MS),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, appActive, progress]);

  if (reduceMotion) return null;

  const glowSize = size * 0.2;
  const inputRange = PATH.map((_, index) => index / (PATH.length - 1));
  const translateX = progress.interpolate({
    inputRange,
    outputRange: PATH.map((point) => left + point.x * size - glowSize / 2),
  });
  const translateY = progress.interpolate({
    inputRange,
    outputRange: PATH.map((point) => top + point.y * size - glowSize / 2),
  });
  // Fades in and out at both ends so the loop restarts without a visible jump.
  const opacity = progress.interpolate({
    inputRange: [0, 0.12, 0.5, 0.88, 1],
    outputRange: [0, 0.3, 0.4, 0.3, 0],
  });
  const colors = GLOW[scheme];

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.glow,
        { width: glowSize, height: glowSize, opacity, transform: [{ translateX }, { translateY }] },
      ]}
    >
      <Svg height={glowSize} width={glowSize}>
        <Defs>
          <RadialGradient cx="50%" cy="50%" id="traveling-glow" r="50%">
            <Stop offset="0" stopColor={colors.core} stopOpacity={0.9} />
            <Stop offset="0.5" stopColor={colors.edge} stopOpacity={0.35} />
            <Stop offset="1" stopColor={colors.edge} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={glowSize / 2} cy={glowSize / 2} fill="url(#traveling-glow)" r={glowSize / 2} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: { position: "absolute", left: 0, top: 0 },
});
