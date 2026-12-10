import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";

export function AdminSearchBox({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  accessibilityLabel: string;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.searchBox}>
      <Ionicons name="search-outline" size={21} color={colors.muted} />
      <TextInput
        accessibilityLabel={accessibilityLabel}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={styles.searchInput}
        value={value}
      />
      {value ? (
        <Pressable accessibilityLabel="Borrar búsqueda" hitSlop={8} onPress={() => onChangeText("")}>
          <Ionicons name="close" size={20} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Horizontal row of single-choice chips: "Todas" plus one chip per option. */
export function AdminBrandChips({
  options,
  selected,
  onSelect,
  allLabel = "Todas",
}: {
  options: string[];
  selected: string | null;
  onSelect: (value: string | null) => void;
  allLabel?: string;
}) {
  const styles = useThemedStyles(createStyles);
  const chip = (label: string, value: string | null) => {
    const isSelected = selected === value;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected: isSelected }}
        key={label}
        onPress={() => onSelect(value)}
        style={[styles.chip, isSelected && styles.chipSelected]}
      >
        <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <ScrollView
      horizontal
      contentContainerStyle={styles.chipRow}
      showsHorizontalScrollIndicator={false}
      style={styles.chipScroll}
    >
      {chip(allLabel, null)}
      {options.map((name) => chip(name, name))}
    </ScrollView>
  );
}

/** Single-choice chips for { value, label } options; wraps to several lines or scrolls horizontally. */
export function AdminChoiceChips({
  options,
  value,
  onChange,
  wrap = false,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  wrap?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const chips = options.map((option) => {
    const isSelected = option.value === value;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected: isSelected }}
        key={option.value}
        onPress={() => onChange(option.value)}
        style={[styles.chip, isSelected && styles.chipSelected]}
      >
        <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{option.label}</Text>
      </Pressable>
    );
  });
  if (wrap) return <View style={styles.chipWrap}>{chips}</View>;
  return (
    <ScrollView
      horizontal
      contentContainerStyle={styles.chipRow}
      showsHorizontalScrollIndicator={false}
      style={styles.chipScroll}
    >
      {chips}
    </ScrollView>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    searchBox: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: colors.surface,
    },
    searchInput: { flex: 1, paddingVertical: 10, color: colors.text, fontSize: 14 },
    chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    chipScroll: { flexGrow: 0, flexShrink: 0 },
    chipRow: { alignItems: "center", gap: spacing.sm, paddingVertical: 2 },
    chip: {
      minHeight: 36,
      justifyContent: "center",
      paddingHorizontal: spacing.md,
      borderRadius: 18,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { color: colors.text, fontSize: 13, fontWeight: "700" },
    chipTextSelected: { color: colors.onPrimary },
  });
