import { useCallback, useEffect, useState } from "react";
import { Animated, AppState, Easing, StyleSheet, View } from "react-native";
import { useFocusEffect } from "expo-router";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";
import { useReducedMotion } from "../../../shared/hooks/useReducedMotion";
import { useThemePreference } from "../../../shared/config/ThemeProvider";

export type OrbState = "idle" | "thinking" | "done" | "error";

// Breathing speed per request state: slow while waiting, faster while the advisor is working.
const BREATH_MS: Record<OrbState, number> = { idle: 4200, thinking: 1500, done: 5200, error: 6000 };
const SPIN_MS = 14000;

// Sphere palette from the design system document; it is shared by both themes.
const PALETTE = {
  core: "#061647",
  inner: "#0D36A5",
  energy: "#176BFF",
  glow: "#50C8FF",
  spark: "#D8F5FF",
};

/**
 * Decorative energy sphere that mirrors the state of a text request. It is not a control and does not
 * react to sound. The animation is native-driven, stops when the screen is not focused or the app is in the
 * background, and is static with "reduce motion".
 */
export function AIOrb({ state = "idle", size = 120 }: { state?: OrbState; size?: number }) {
  const { scheme } = useThemePreference();
  const reduceMotion = useReducedMotion();
  const [breath] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  const [focused, setFocused] = useState(true);
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const colors = PALETTE;
  const radius = size / 2;
  const animate = focused && appActive && !reduceMotion;

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => setAppActive(next === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!animate) return;
    const duration = BREATH_MS[state];
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animate, state, breath]);

  useEffect(() => {
    if (!animate || state === "error") return;
    spin.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: state === "thinking" ? SPIN_MS / 3 : SPIN_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [animate, state, spin]);

  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, state === "thinking" ? 1.07 : 1.035] });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const opacity = state === "error" ? 0.45 : 1;
  const ring = (inset: number) => {
    const r = radius * inset;
    return `M ${radius - r} ${radius} A ${r} ${r} 0 0 1 ${radius + r} ${radius}`;
  };

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ width: size, height: size }}
    >
      <Animated.View style={{ width: size, height: size, opacity, transform: [{ scale }] }}>
        <Svg height={size} width={size}>
          <Defs>
            <RadialGradient cx="50%" cy="50%" id="orb-halo" r="50%">
              <Stop offset="0.7" stopColor={colors.glow} stopOpacity={scheme === "dark" ? 0.45 : 0.3} />
              <Stop offset="1" stopColor={colors.glow} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient cx="38%" cy="32%" fx="38%" fy="32%" id="orb-body" r="75%">
              <Stop offset="0" stopColor={colors.spark} stopOpacity={0.95} />
              <Stop offset="0.22" stopColor={colors.energy} stopOpacity={1} />
              <Stop offset="0.62" stopColor={colors.inner} stopOpacity={1} />
              <Stop offset="1" stopColor={colors.core} stopOpacity={1} />
            </RadialGradient>
          </Defs>
          <Circle cx={radius} cy={radius} fill="url(#orb-halo)" r={radius} />
          <Circle cx={radius} cy={radius} fill="url(#orb-body)" r={radius * 0.72} />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
          <Svg height={size} width={size}>
            <Path d={ring(0.62)} fill="none" opacity={0.6} stroke={colors.spark} strokeLinecap="round" strokeWidth={1.4} />
            <Path d={ring(0.5)} fill="none" opacity={0.5} stroke={colors.glow} strokeLinecap="round" strokeWidth={1.2} transform={`rotate(70 ${radius} ${radius})`} />
            <Path d={ring(0.42)} fill="none" opacity={0.45} stroke={colors.spark} strokeLinecap="round" strokeWidth={1} transform={`rotate(145 ${radius} ${radius})`} />
            <Path d={ring(0.34)} fill="none" opacity={0.45} stroke={colors.glow} strokeLinecap="round" strokeWidth={1} transform={`rotate(215 ${radius} ${radius})`} />
            <Path d={ring(0.26)} fill="none" opacity={0.4} stroke={colors.spark} strokeLinecap="round" strokeWidth={0.9} transform={`rotate(290 ${radius} ${radius})`} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
