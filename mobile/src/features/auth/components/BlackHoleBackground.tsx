import { useEffect, useState } from "react";
import { Animated, Easing, Image, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import type { ComponentType } from "react";
import { AccretionEffects } from "./AccretionEffects";
import { useColors, useThemePreference } from "../../../shared/config/ThemeProvider";
import { heroArtLayout, type HeroFrame } from "../utils/heroLayout";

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
 * Decorative login hero: the approved black hole illustration centered in the given frame,
 * faded into the theme background. It ignores touches and is hidden from accessibility.
 */
export function BlackHoleBackground({ frame }: { frame: HeroFrame }) {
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

  // The art is centered in the free space above the form and hides when that space is too small.
  const art = heroArtLayout(frame, HOLE);
  if (!art.visible) return null;
  const { size, left, top } = art;
  const containerHeight = frame.height;
  const canvasWidth = frame.width;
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
      {/* The overlay is 2 dp taller than the hero so the strip below always reaches the last pixel row. */}
      <Svg
        height={containerHeight + 2}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: containerHeight + 2 }}
        width={canvasWidth}
      >
        <Defs>
          {fade("fadeBottom", true, true)}
          {fade("fadeLeft", false, false)}
          {fade("fadeRight", false, true)}
        </Defs>
        <Rect fill="url(#fadeLeft)" height={containerHeight} width={edge} x={left} y={0} />
        <Rect fill="url(#fadeRight)" height={containerHeight} width={edge} x={left + size - edge} y={0} />
        <Rect fill="url(#fadeBottom)" height={containerHeight * 0.5} width={canvasWidth} x={0} y={containerHeight * 0.5} />
        {/* Solid strip over the last rows: the gradient alone leaves a 1 px line when the height is fractional. */}
        <Rect fill={colors.background} height={3} width={canvasWidth} x={0} y={containerHeight - 1} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" },
});
