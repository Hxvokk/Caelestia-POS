import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { radius, softShadow } from "../config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../config/ThemeProvider";

/** Standard card surface: `default` is flat with a border, `elevated` is lighter-on-dark with a soft shadow in light mode. */
export function SurfaceCard({
  children,
  variant = "default",
  style,
}: {
  children: ReactNode;
  variant?: "default" | "elevated";
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.card, variant === "elevated" && styles.elevated, variant === "elevated" && softShadow(colors), style]}>
      {children}
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    card: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    elevated: { backgroundColor: colors.surfaceElevated },
  });
