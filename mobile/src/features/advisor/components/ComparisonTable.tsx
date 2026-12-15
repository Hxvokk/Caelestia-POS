import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { RecommendedLaptop } from "../../../shared/api/advisorApi";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { formatAdvisorPrice } from "../utils/advisorText";

const LABEL_WIDTH = 92;
const MIN_COLUMN_WIDTH = 120;

function memoryOf(model: RecommendedLaptop): number | null {
  return model.ramGb ?? model.unifiedMemoryGb;
}

function bestIndexes(values: (number | null)[], prefer: "min" | "max"): Set<number> {
  const present = values.filter((value): value is number => value !== null);
  if (present.length < 2) return new Set();
  const target = prefer === "min" ? Math.min(...present) : Math.max(...present);
  if (present.every((value) => value === target)) return new Set();
  return new Set(values.flatMap((value, index) => (value === target ? [index] : [])));
}

/** Side-by-side table of 2 or 3 recommended models; the best value of each row is marked in green. */
export function ComparisonTable({ models }: { models: RecommendedLaptop[] }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [available, setAvailable] = useState(0);
  // Every column gets the same explicit width, so cells in different rows line up and long text wraps inside its own cell.
  const columnWidth = Math.max(MIN_COLUMN_WIDTH, available > 0 ? Math.floor((available - LABEL_WIDTH - 2) / models.length) : 0);
  const tableWidth = LABEL_WIDTH + columnWidth * models.length + 2;
  const cell = { width: columnWidth };

  const rows: { label: string; values: string[]; best?: Set<number> }[] = [
    {
      label: "Precio",
      values: models.map((model) => formatAdvisorPrice(model.price)),
      best: bestIndexes(models.map((model) => model.price), "min"),
    },
    { label: "Procesador", values: models.map((model) => model.processorOrChip) },
    {
      label: "Memoria",
      values: models.map((model) => {
        const memory = memoryOf(model);
        return memory === null ? "—" : `${memory} GB`;
      }),
      best: bestIndexes(models.map(memoryOf), "max"),
    },
    {
      label: "Almacenamiento",
      values: models.map((model) => `${model.storageGb} GB`),
      best: bestIndexes(models.map((model) => model.storageGb), "max"),
    },
    { label: "GPU", values: models.map((model) => model.gpu ?? "—") },
  ];

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="git-compare-outline" size={22} color={colors.primary} />
        <Text style={styles.title}>Comparación</Text>
        <View style={styles.countChip}>
          <Text style={styles.countText}>{models.length} modelos</Text>
        </View>
      </View>
      <View onLayout={(event) => setAvailable(event.nativeEvent.layout.width)}>
      <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
        <View style={[styles.table, { width: tableWidth }]}>
          <View style={styles.row}>
            <Text style={[styles.label, styles.headCell]} />
            {models.map((model) => (
              <Text key={model.modelId} style={[styles.cell, styles.headCell, cell]}>
                {model.brandName} {model.modelName}
              </Text>
            ))}
          </View>
          {rows.map((row) => (
            <View key={row.label} style={styles.row}>
              <Text style={styles.label}>{row.label}</Text>
              {row.values.map((value, index) => (
                <Text
                  key={`${row.label}-${models[index].modelId}`}
                  style={[styles.cell, cell, row.best?.has(index) && styles.bestCell]}
                >
                  {value}
                </Text>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
      </View>
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    card: {
      gap: spacing.sm,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 18,
      backgroundColor: colors.surface,
    },
    header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    title: { flex: 1, color: colors.text, fontSize: 18, fontWeight: "800" },
    countChip: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: 10, backgroundColor: colors.blueBackground },
    countText: { color: colors.accentText, fontSize: 12, fontWeight: "800" },
    table: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, overflow: "hidden" },
    row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.border },
    label: { width: LABEL_WIDTH, flexShrink: 0, padding: 10, color: colors.muted, fontSize: 12, fontWeight: "700", backgroundColor: colors.background },
    cell: { flexShrink: 0, padding: 10, color: colors.text, fontSize: 13, lineHeight: 18 },
    headCell: { fontWeight: "800", backgroundColor: colors.blueBackground },
    bestCell: { color: colors.success, fontWeight: "800" },
  });
