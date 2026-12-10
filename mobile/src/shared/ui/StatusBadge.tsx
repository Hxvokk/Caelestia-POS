import { StyleSheet, Text, View } from "react-native";
import { radius } from "../config/theme";
import { useThemedStyles, type ColorTokens } from "../config/ThemeProvider";

type Tone = "success" | "danger" | "info" | "neutral";

/** Small pill with a text label (never color alone) for states such as Disponible or Vendida. */
export function StatusBadge({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.badge, styles[`${tone}Box`]]}>
      <Text numberOfLines={1} style={[styles.text, styles[`${tone}Text`]]}>
        {label}
      </Text>
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    badge: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill },
    text: { fontSize: 11, fontWeight: "800" },
    successBox: { backgroundColor: colors.successBackground },
    successText: { color: colors.success },
    dangerBox: { backgroundColor: colors.dangerBackground },
    dangerText: { color: colors.danger },
    infoBox: { backgroundColor: colors.indigoBackground },
    infoText: { color: colors.indigo },
    neutralBox: { backgroundColor: colors.blueBackground },
    neutralText: { color: colors.accentText },
  });
