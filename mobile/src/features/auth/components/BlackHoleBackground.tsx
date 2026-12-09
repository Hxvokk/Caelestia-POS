import { useEffect, useState } from "react";
import { Animated, Easing, Image, StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import type { ComponentType } from "react";
import { AccretionEffects } from "./AccretionEffects";
import { useColors, useThemePreference } from "../../../shared/config/ThemeProvider";

const DARK_IMAGE = require("../../../../assets/login/fondo_oscuro.webp");
const LIGHT_IMAGE = require("../../../../assets/login/fondo_claro.webp");

// Skia is loaded defensively: an installed build without the native module, or a shader that does not
// compile, falls back to the simple glow instead of breaking the login.
type PlasmaFlowProps = { size: number; left: number; top: number; hole: { x: number; y: number } };
let PlasmaFlow: ComponentType<PlasmaFlowProps> | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const plasma = require("./PlasmaFlow");
  if (plasma.PLASMA_AVAILABLE) PlasmaFlow = plasma.PlasmaFlow;
} catch (error) {
  console.warn("[BlackHoleBackground] Skia no está disponible, se usa el brillo sencillo:", error);
  PlasmaFlow = null;
}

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

  // Proportional scaling (never stretched). The hole sits near the top right, like the approved mockup,
  // so the disk does not run behind the title and description on narrow screens.
  const size = Math.min(Math.max(width * 0.95, 380), 700);
  const left = width * 0.74 - HOLE.x * size;
  const holeY = Math.min(Math.max(height * 0.14, 90), 170);
  const top = holeY - HOLE.y * size;
  const containerHeight = Math.min(size * 0.82, height * 0.55);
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
      {PlasmaFlow ? (
        <PlasmaFlow hole={HOLE} left={left} size={size} top={top} />
      ) : (
        <AccretionEffects left={left} size={size} top={top} />
      )}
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
