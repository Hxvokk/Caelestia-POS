import { useEffect, useState } from "react";
import { Animated, Easing, Image, StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { AccretionEffects } from "./AccretionEffects";
import { useColors, useThemePreference } from "../../../shared/config/ThemeProvider";

const DARK_IMAGE = require("../../../../assets/login/fondo_oscuro.webp");
const LIGHT_IMAGE = require("../../../../assets/login/fondo_claro.webp");

// Center of the black hole inside the square illustrations, as a fraction of their side.
const HOLE = { x: 0.61, y: 0.34 };

/**
 * Decorative login background: the approved black hole illustration anchored to the top right,
 * faded into the theme background. It ignores touches and is hidden from accessibility.
 */
export function BlackHoleBackground() {
  const { width, height } = useWindowDimensions();
  const { scheme } = useThemePreference();
  const colors = useColors();
  const [darkOpacity] = useState(() => new Animated.Value(scheme === "dark" ? 1 : 0));

  useEffect(() => {
    Animated.timing(darkOpacity, {
      toValue: scheme === "dark" ? 1 : 0,
      duration: 500,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }).start();
  }, [scheme, darkOpacity]);

  // Proportional scaling (never stretched); the hole sits at about 70% of the width, near the top.
  const size = Math.min(Math.max(width * 1.3, 480), 780);
  const left = width * 0.7 - HOLE.x * size;
  const holeY = Math.min(Math.max(height * 0.17, 110), 200);
  const top = holeY - HOLE.y * size;
  const containerHeight = Math.min(size * 0.82, height * 0.62);
  const edge = size * 0.2;

  const fade = (id: string, vertical: boolean, reverse: boolean) => (
    <LinearGradient
      id={id}
      x1="0"
      x2={vertical ? "0" : "1"}
      y1="0"
      y2={vertical ? "1" : "0"}
    >
      <Stop offset="0" stopColor={colors.background} stopOpacity={reverse ? 0 : 1} />
      <Stop offset="1" stopColor={colors.background} stopOpacity={reverse ? 1 : 0} />
    </LinearGradient>
  );

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.container, { height: containerHeight }]}
    >
      <Image resizeMode="cover" source={LIGHT_IMAGE} style={{ position: "absolute", left, top, width: size, height: size }} />
      <Animated.Image
        resizeMode="cover"
        source={DARK_IMAGE}
        style={{ position: "absolute", left, top, width: size, height: size, opacity: darkOpacity }}
      />
      <AccretionEffects left={left} size={size} top={top} />
      <Svg height={containerHeight} style={StyleSheet.absoluteFill} width={width}>
        <Defs>
          {fade("fadeBottom", true, true)}
          {fade("fadeLeft", false, false)}
          {fade("fadeRight", false, true)}
        </Defs>
        <Rect fill="url(#fadeLeft)" height={containerHeight} width={edge} x={left} y={0} />
        <Rect fill="url(#fadeRight)" height={containerHeight} width={edge} x={left + size - edge} y={0} />
        <Rect fill="url(#fadeBottom)" height={containerHeight * 0.5} width={width} x={0} y={containerHeight * 0.5} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" },
});
