import { StyleSheet } from "react-native";
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useColors } from "../config/ThemeProvider";

/**
 * Static decoration of the screen header: a soft glow in the top right corner and a few thin orbital
 * curves of low opacity inspired by the logo. It never receives touches and is hidden from accessibility.
 */
export function HeaderArtwork() {
  const colors = useColors();
  return (
    <Svg
      accessibilityElementsHidden
      height="100%"
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      preserveAspectRatio="xMaxYMin slice"
      style={StyleSheet.absoluteFill}
      viewBox="0 0 400 200"
      width="100%"
    >
      <Defs>
        <RadialGradient cx="90%" cy="8%" id="header-glow" r="60%">
          <Stop offset="0" stopColor={colors.headerGlow} stopOpacity={0.55} />
          <Stop offset="1" stopColor={colors.headerGlow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect fill="url(#header-glow)" height={200} width={400} x={0} y={0} />
      <Path d="M 110 215 C 220 95 330 60 430 18" fill="none" opacity={0.38} stroke={colors.headerArc} strokeWidth={1} />
      <Path d="M 170 218 C 270 125 350 100 430 58" fill="none" opacity={0.28} stroke={colors.headerArc} strokeWidth={1.4} />
      <Path d="M 250 -10 C 295 60 375 92 430 88" fill="none" opacity={0.3} stroke={colors.headerArc} strokeWidth={1} />
    </Svg>
  );
}
