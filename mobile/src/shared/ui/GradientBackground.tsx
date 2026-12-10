import { useId } from "react";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

/**
 * Fills its parent with a three-stop gradient drawn in SVG (no extra native module). Place it as the first
 * child of a container with `overflow: "hidden"` and its own border radius. Colors come from `useGradients()`.
 */
export function GradientBackground({
  colors,
  horizontal = true,
  style,
}: {
  colors: readonly [string, string, string];
  horizontal?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <Svg
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      height="100%"
      pointerEvents="none"
      preserveAspectRatio="none"
      style={[StyleSheet.absoluteFill, style]}
      width="100%"
    >
      <Defs>
        <LinearGradient id={id} x1="0" x2={horizontal ? "1" : "0"} y1="0" y2={horizontal ? "0" : "1"}>
          <Stop offset="0" stopColor={colors[0]} />
          <Stop offset="0.5" stopColor={colors[1]} />
          <Stop offset="1" stopColor={colors[2]} />
        </LinearGradient>
      </Defs>
      <Rect fill={`url(#${id})`} height="100%" width="100%" x={0} y={0} />
    </Svg>
  );
}
