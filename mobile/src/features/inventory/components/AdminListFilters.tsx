import { ScrollView, StyleSheet, View } from "react-native";
import { spacing } from "../../../shared/config/theme";
import { FilterChip } from "../../../shared/ui/FilterChip";
import { SearchField } from "../../../shared/ui/SearchField";

export const AdminSearchBox = SearchField;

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
  return (
    <ScrollView
      horizontal
      contentContainerStyle={styles.chipRow}
      showsHorizontalScrollIndicator={false}
      style={styles.chipScroll}
    >
      <FilterChip label={allLabel} onPress={() => onSelect(null)} selected={selected === null} />
      {options.map((name) => (
        <FilterChip key={name} label={name} onPress={() => onSelect(name)} selected={selected === name} />
      ))}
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
  const chips = options.map((option) => (
    <FilterChip key={option.value} label={option.label} onPress={() => onChange(option.value)} selected={option.value === value} />
  ));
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

const styles = StyleSheet.create({
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chipScroll: { flexGrow: 0, flexShrink: 0 },
  chipRow: { alignItems: "center", gap: spacing.sm, paddingVertical: 2 },
});
