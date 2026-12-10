import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { radius, spacing } from "../config/theme";
import { useColors, useGradients, useThemedStyles, type ColorTokens } from "../config/ThemeProvider";
import { GradientBackground } from "./GradientBackground";

/**
 * Main call-to-action button: gradient fill from the design system, optional icon, loading and disabled
 * states. Use `style` only for layout (margins, alignment, width).
 */
export function PrimaryButton({
  label,
  onPress,
  icon,
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const gradients = useGradients();
  const styles = useThemedStyles(createStyles);
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.button, disabled && styles.disabled, pressed && styles.pressed, style]}
    >
      {!disabled ? <GradientBackground colors={gradients.button} /> : null}
      {loading ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : icon ? (
        <Ionicons name={icon} size={21} color={disabled ? colors.disabled : colors.onPrimary} />
      ) : null}
      <Text style={[styles.label, disabled && styles.labelDisabled]}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    button: {
      minHeight: 52,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      overflow: "hidden",
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    disabled: { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border },
    pressed: { opacity: 0.85 },
    label: { color: colors.onPrimary, fontSize: 16, fontWeight: "700" },
    labelDisabled: { color: colors.disabled },
  });
