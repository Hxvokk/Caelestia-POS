import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { radius, spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";

/** Text box of the advisor. It is text only: there is no microphone, dictation or attachment. */
export function ChatComposer({
  value,
  onChangeText,
  onSend,
  busy,
  maxLength,
  chips,
}: {
  value: string;
  onChangeText: (value: string) => void;
  onSend: () => void;
  busy: boolean;
  maxLength: number;
  chips: { label: string; onPress: () => void }[];
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const canSend = !busy && value.trim().length > 0;
  return (
    <View style={styles.wrap}>
      {chips.length > 0 ? (
        <ScrollView
          horizontal
          contentContainerStyle={styles.chipRow}
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
        >
          {chips.map((chip) => (
            <Pressable
              key={chip.label}
              accessibilityRole="button"
              disabled={busy}
              onPress={chip.onPress}
              style={({ pressed }) => [styles.chip, busy && styles.disabled, pressed && styles.pressed]}
            >
              <Text style={styles.chipText}>{chip.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel="Escribe tu consulta"
          maxLength={maxLength}
          multiline
          onChangeText={onChangeText}
          placeholder="Escribe tu consulta…"
          placeholderTextColor={colors.muted}
          style={styles.input}
          value={value}
        />
        <Pressable
          accessibilityLabel="Enviar"
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={onSend}
          style={({ pressed }) => [styles.send, !canSend && styles.disabled, pressed && styles.pressed]}
        >
          <Ionicons name="send" size={20} color={colors.onPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    wrap: { gap: spacing.sm },
    chipRow: { gap: spacing.sm, paddingVertical: 2 },
    chip: { minHeight: 36, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.blueBackground },
    chipText: { color: colors.accentText, fontSize: 13, fontWeight: "700" },
    inputRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
    input: {
      flex: 1,
      minHeight: 48,
      maxHeight: 120,
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 24,
      backgroundColor: colors.surface,
      color: colors.text,
      fontSize: 15,
    },
    send: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 24, backgroundColor: colors.primary },
    disabled: { opacity: 0.45 },
    pressed: { opacity: 0.8 },
  });
