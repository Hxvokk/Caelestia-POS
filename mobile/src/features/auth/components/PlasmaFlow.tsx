import { useEffect, useState } from "react";
import { Animated, AppState, StyleSheet } from "react-native";
import { Canvas, Fill, ImageShader, Shader, Skia, useImage } from "@shopify/react-native-skia";
import { useDerivedValue, useFrameCallback, useSharedValue } from "react-native-reanimated";
import { useThemePreference } from "../../../shared/config/ThemeProvider";
import { useReducedMotion } from "../../../shared/hooks/useReducedMotion";

const DARK_IMAGE = require("../../../../assets/login/fondo_oscuro.webp");
const LIGHT_IMAGE = require("../../../../assets/login/fondo_claro.webp");

// Horizon radius of the black hole as a fraction of the illustration side.
const HORIZON_RADIUS = 0.13;
const TINT = {
  dark: [0.376, 0.647, 0.98], // #60A5FA
  light: [0.388, 0.4, 0.945], // #6366F1
};

// The illustration itself is the mask: the flow only acts where the plasma is bright and far from the
// horizon, so the dark center and the event horizon never move.
const SOURCE = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform float2 hole;
uniform float holeRadius;
uniform float time;
uniform half3 tint;

half4 main(float2 xy) {
  float2 rel = xy - hole;
  float dist = length(rel) / holeRadius;
  float away = smoothstep(1.25, 1.8, dist);
  half4 base = image.eval(xy);
  float luma = dot(base.rgb, half3(0.299, 0.587, 0.114));
  float mask = smoothstep(0.18, 0.55, luma) * away;
  float2 flow = normalize(float2(-rel.y, rel.x) + float2(0.0001));
  float angle = atan(rel.y, rel.x);
  float wave = sin(dist * 22.0 - time * 1.3 + angle * 2.0);
  half4 c = image.eval(xy + flow * wave * 1.6 * mask);
  float texture = 0.5 + 0.5 * sin(dist * 14.0 - time * 0.9 - angle * 3.0);
  float pass = 0.5 + 0.5 * sin(angle - time * 0.35);
  c.rgb += tint * texture * pass * mask * 0.16;
  return c;
}
`);
if (!SOURCE) console.warn("[PlasmaFlow] el shader no compila (Skia devolvió null).");

/** False when the runtime shader could not be compiled; the caller then uses the simpler effect. */
export const PLASMA_AVAILABLE = SOURCE !== null;

type Props = { size: number; left: number; top: number; hole: { x: number; y: number } };

/** Draws the approved illustration through a small shader that makes the plasma flow. */
export function PlasmaFlow({ size, left, top, hole }: Props) {
  const { scheme } = useThemePreference();
  const reduceMotion = useReducedMotion();
  const image = useImage(scheme === "dark" ? DARK_IMAGE : LIGHT_IMAGE);
  const time = useSharedValue(0);
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const [fade] = useState(() => new Animated.Value(0));

  const frame = useFrameCallback((info) => {
    time.value += (info.timeSincePreviousFrame ?? 0) / 1000;
  }, false);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setAppActive(state === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    frame.setActive(appActive && !reduceMotion);
    return () => frame.setActive(false);
  }, [frame, appActive, reduceMotion]);

  // Fades in over the static illustration, also when the theme (and so the image) changes.
  useEffect(() => {
    fade.setValue(0);
    const animation = Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [scheme, fade]);

  const uniforms = useDerivedValue(() => ({
    hole: [hole.x * size, hole.y * size],
    holeRadius: HORIZON_RADIUS * size,
    time: time.value,
    tint: TINT[scheme],
  }));

  useEffect(() => {
    console.log(
      `[PlasmaFlow] shader=${SOURCE ? "ok" : "no"} imagen=${image ? "cargada" : "pendiente"} movimientoReducido=${reduceMotion} tema=${scheme}`,
    );
  }, [image, reduceMotion, scheme]);

  if (reduceMotion || !SOURCE || !image) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.layer, { left, top, width: size, height: size, opacity: fade }]}
    >
      <Canvas style={{ width: size, height: size }}>
        <Fill>
          <Shader source={SOURCE} uniforms={uniforms}>
            <ImageShader fit="cover" image={image} rect={{ x: 0, y: 0, width: size, height: size }} />
          </Shader>
        </Fill>
      </Canvas>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute" },
});
