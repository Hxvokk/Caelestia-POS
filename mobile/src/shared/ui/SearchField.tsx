import { Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions, type StyleProp, type ViewStyle } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { radius, spacing } from "../config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../config/ThemeProvider";

/** Search box used by every list: magnifier, text input and a clear button while there is text. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel,
  keyboardType,
  style,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  accessibilityLabel: string;
  keyboardType?: KeyboardTypeOptions;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.box, style]}>
      <Ionicons name="search-outline" size={21} color={colors.muted} />
      <TextInput
        accessibilityLabel={accessibilityLabel}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        returnKeyType="search"
        style={styles.input}
        value={value}
      />
      {value ? (
        <Pressable accessibilityLabel="Borrar búsqueda" accessibilityRole="button" hitSlop={8} onPress={() => onChangeText("")}>
          <Ionicons name="close" size={20} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    box: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.field,
    },
    input: { flex: 1, paddingVertical: 10, color: colors.text, fontSize: 14 },
  });
