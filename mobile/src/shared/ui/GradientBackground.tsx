import { useId } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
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
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
    >
      <Svg height="100%" width="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0%" x2={horizontal ? "100%" : "0%"} y1="0%" y2={horizontal ? "0%" : "100%"}>
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="0.5" stopColor={colors[1]} />
            <Stop offset="1" stopColor={colors[2]} />
          </LinearGradient>
        </Defs>
        <Rect fill={`url(#${id})`} height="100%" width="100%" />
      </Svg>
    </View>
  );
}
