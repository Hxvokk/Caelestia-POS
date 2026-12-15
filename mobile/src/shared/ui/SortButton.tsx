import { Pressable, StyleSheet } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useColors, useThemedStyles, type ColorTokens } from "../config/ThemeProvider";

/** Square icon button used to flip the order of a list (sales history, catalog). */
export function SortButton({
  icon,
  label,
  onPress,
}: {
  icon: "arrow-up" | "arrow-down" | "swap-vertical";
  label: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.button}
    >
      <Ionicons name={icon} size={22} color={colors.primary} />
    </Pressable>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    button: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 13,
      backgroundColor: colors.blueBackground,
    },
  });
