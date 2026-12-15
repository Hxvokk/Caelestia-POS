import { StyleSheet, Text, View } from "react-native";
import Svg, { Defs, G, LinearGradient, Path, Stop } from "react-native-svg";
import { spacing } from "../config/theme";
import { useThemedStyles, type ColorTokens } from "../config/ThemeProvider";

/** Logo + wordmark. `textColor` and `accentColor` let screens without the navy header (like the login) set their own colors. */
export function CaelestiaBrand({
  textColor,
  accentColor,
  scale = 1,
  inline = false,
}: { textColor?: string; accentColor?: string; scale?: number; inline?: boolean } = {}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View accessibilityLabel="Caelestia POS" accessible style={[styles.brandLockup, inline && styles.inline]}>
      <Svg height={38 * scale} viewBox="0 0 48 40" width={46 * scale}>
        <Defs>
          <LinearGradient id="caelestiaC" x1="0" x2="1" y1="0" y2="1">
            <Stop offset="0" stopColor="#8FD8FF" />
            <Stop offset="1" stopColor="#2F7BEA" />
          </LinearGradient>
          <LinearGradient id="caelestiaRing" x1="0" x2="1" y1="1" y2="0">
            <Stop offset="0" stopColor="#4FA3F7" />
            <Stop offset="1" stopColor="#7CC8FF" />
          </LinearGradient>
        </Defs>
        <G transform="rotate(-26 24 20)">
          <Path
            d="M3 20A21 7 0 0 1 45 20"
            fill="none"
            stroke="#3B83E6"
            strokeLinecap="round"
            strokeWidth={2.6}
          />
        </G>
        <Path
          d="M30.4 13.6A9 9 0 1 0 30.4 26.4"
          fill="none"
          stroke="url(#caelestiaC)"
          strokeLinecap="round"
          strokeWidth={5}
        />
        <G transform="rotate(-26 24 20)">
          <Path
            d="M3 20A21 7 0 0 0 45 20"
            fill="none"
            stroke="url(#caelestiaRing)"
            strokeLinecap="round"
            strokeWidth={3.6}
          />
        </G>
      </Svg>
      <Text numberOfLines={1} style={[styles.brand, scale !== 1 && { fontSize: 19 * scale }, textColor ? { color: textColor } : null]}>
        Caelestia <Text style={[styles.brandAccent, accentColor ? { color: accentColor } : null]}>POS</Text>
      </Text>
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    brandLockup: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    inline: { flex: 0, flexShrink: 1 },
    brand: { flexShrink: 1, color: colors.headerText, fontSize: 19, fontWeight: "800" },
    brandAccent: { color: colors.accent },
  });
