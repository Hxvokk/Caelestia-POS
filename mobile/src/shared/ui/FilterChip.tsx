import { Pressable, StyleSheet, Text } from "react-native";
import { radius, spacing } from "../config/theme";
import { useThemedStyles, type ColorTokens } from "../config/ThemeProvider";

/** Single-choice filter pill. The selected one is filled with the primary blue. */
export function FilterChip({
  label,
  selected,
  onPress,
  compact = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  compact?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, compact && styles.compact, selected && styles.selected]}
    >
      <Text style={[styles.text, compact && styles.textCompact, selected && styles.textSelected]}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    chip: {
      minHeight: 36,
      justifyContent: "center",
      paddingHorizontal: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.pill,
      backgroundColor: colors.surface,
    },
    compact: { minHeight: 34, paddingHorizontal: 10 },
    selected: { backgroundColor: colors.primary, borderColor: colors.primary },
    text: { color: colors.text, fontSize: 13, fontWeight: "700" },
    textCompact: { fontSize: 12 },
    textSelected: { color: colors.onPrimary },
  });
