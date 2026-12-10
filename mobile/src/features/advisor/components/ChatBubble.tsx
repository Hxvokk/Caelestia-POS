import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { radius, spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";

/** One text message of the conversation; `source` tells whether an assistant answer came from the AI or local rules. */
export function ChatBubble({
  role,
  text,
  source,
}: {
  role: "assistant" | "user";
  text: string;
  source?: "ai" | "rules";
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const isUser = role === "user";
  return (
    <View style={[styles.row, isUser && styles.rowUser]}>
      {!isUser ? (
        <View style={styles.avatar}>
          <Ionicons name="sparkles" size={16} color={colors.primary} />
        </View>
      ) : null}
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
        <Text style={[styles.text, isUser && styles.textUser]}>{text}</Text>
        {!isUser && source ? (
          <Text style={styles.source}>{source === "ai" ? "Asesor IA" : "Reglas locales del catálogo"}</Text>
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    row: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm, maxWidth: "100%" },
    rowUser: { justifyContent: "flex-end" },
    avatar: { width: 30, height: 30, alignItems: "center", justifyContent: "center", borderRadius: 15, backgroundColor: colors.blueBackground },
    bubble: { maxWidth: "82%", paddingHorizontal: spacing.md, paddingVertical: 10, borderRadius: radius.lg },
    bubbleAssistant: { borderBottomLeftRadius: 6, backgroundColor: colors.surfaceElevated },
    bubbleUser: { borderBottomRightRadius: 6, backgroundColor: colors.primary },
    text: { color: colors.text, fontSize: 15, lineHeight: 22 },
    textUser: { color: colors.onPrimary },
    source: { marginTop: 4, color: colors.muted, fontSize: 11, fontWeight: "700" },
  });
