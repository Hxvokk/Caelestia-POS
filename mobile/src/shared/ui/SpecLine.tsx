import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useColors, useThemedStyles, type ColorTokens } from "../config/ThemeProvider";

/** One technical spec with its icon, e.g. the processor, memory or storage of a model. */
export function SpecLine({
  icon,
  text,
  lines = 1,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  text: string;
  lines?: number;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.line}>
      <Ionicons name={icon} size={15} color={colors.muted} />
      <Text numberOfLines={lines} style={styles.text}>
        {text}
      </Text>
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    line: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
    text: { flex: 1, color: colors.muted, fontSize: 12, lineHeight: 16 },
  });
