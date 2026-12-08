import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getApiErrorMessage } from "../../../shared/api/client";
import {
  compareLaptops,
  type LaptopComparisonResponse,
  type RecommendedLaptop,
} from "../../../shared/api/advisorApi";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { formatPrice } from "../../sales/utils/formatPrice";

const QUESTION_LIMIT = 300;

const SINGLE_QUESTIONS = ["Cuéntame sus ventajas", "¿Sirve para mi uso?", "¿Vale lo que cuesta?"];
const MULTI_QUESTIONS = [
  "¿Cuál es mejor?",
  "Diferencias clave",
  "¿Cuál rinde más para mi uso?",
  "¿Mejor relación calidad-precio?",
];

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

export function ComparisonPanel({
  models,
  needs,
}: {
  models: RecommendedLaptop[];
  needs: string;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [question, setQuestion] = useState("");
  const [answered, setAnswered] = useState<{
    key: string;
    result: LaptopComparisonResponse;
  } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const selectionKey = models
    .map((model) => model.modelId)
    .sort((a, b) => a - b)
    .join(",");

  // An answer or error only applies to the selection it was asked for.
  const result = answered?.key === selectionKey ? answered.result : null;
  const error = failure?.key === selectionKey ? failure.message : null;

  const ask = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isAsking) return;
    const key = selectionKey;
    setIsAsking(true);
    setAnswered(null);
    setFailure(null);
    try {
      const response = await compareLaptops({
        modelIds: models.map((model) => model.modelId),
        question: trimmed,
        needs: needs.trim() || null,
      });
      setAnswered({ key, result: response });
    } catch (requestError) {
      setFailure({ key, message: getApiErrorMessage(requestError) });
    } finally {
      setIsAsking(false);
    }
  };

  const priceBest = bestIndexes(models.map((model) => model.price), "min");
  const memoryBest = bestIndexes(models.map(memoryOf), "max");
  const storageBest = bestIndexes(models.map((model) => model.storageGb), "max");

  const rows: { label: string; values: string[]; best?: Set<number> }[] = [
    { label: "Precio", values: models.map((model) => formatPrice(model.price)), best: priceBest },
    { label: "Procesador", values: models.map((model) => model.processorOrChip) },
    {
      label: "Memoria",
      values: models.map((model) => {
        const memory = memoryOf(model);
        return memory === null ? "—" : `${memory} GB`;
      }),
      best: memoryBest,
    },
    {
      label: "Almacenam.",
      values: models.map((model) => `${model.storageGb} GB`),
      best: storageBest,
    },
    { label: "GPU", values: models.map((model) => model.gpu ?? "—") },
  ];

  const quickQuestions = models.length === 1 ? SINGLE_QUESTIONS : MULTI_QUESTIONS;

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Ionicons name="git-compare-outline" size={24} color={colors.primary} />
        <Text style={styles.title}>Comparar y preguntar</Text>
        <View style={styles.countChip}>
          <Text style={styles.countText}>
            {models.length} {models.length === 1 ? "modelo" : "modelos"}
          </Text>
        </View>
      </View>

      {models.length >= 2 ? (
        <View style={styles.table}>
          <View style={styles.tableRow}>
            <Text style={[styles.cellLabel, styles.headCell]} />
            {models.map((model) => (
              <Text key={model.modelId} numberOfLines={3} style={[styles.cell, styles.headCell]}>
                {model.brandName} {model.modelName}
              </Text>
            ))}
          </View>
          {rows.map((row) => (
            <View key={row.label} style={styles.tableRow}>
              <Text style={styles.cellLabel}>{row.label}</Text>
              {row.values.map((value, index) => {
                const isBest = row.best?.has(index) ?? false;
                return (
                  <Text
                    key={`${row.label}-${models[index].modelId}`}
                    style={[styles.cell, isBest && styles.bestCell]}
                  >
                    {value}
                  </Text>
                );
              })}
            </View>
          ))}
          <Text style={styles.legend}>Lo mejor de cada fila va en verde.</Text>
        </View>
      ) : null}

      <View style={styles.chips}>
        {quickQuestions.map((text) => (
          <Pressable
            key={text}
            accessibilityRole="button"
            disabled={isAsking}
            onPress={() => {
              setQuestion(text);
              void ask(text);
            }}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
          >
            <Text style={styles.chipText}>{text}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel="Pregunta para el asesor"
          maxLength={QUESTION_LIMIT}
          onChangeText={setQuestion}
          onSubmitEditing={() => void ask(question)}
          placeholder="Escribe tu pregunta"
          placeholderTextColor={colors.muted}
          returnKeyType="send"
          style={styles.input}
          value={question}
        />
        <Pressable
          accessibilityLabel="Preguntar"
          accessibilityRole="button"
          accessibilityState={{ disabled: isAsking || !question.trim() }}
          disabled={isAsking || !question.trim()}
          onPress={() => void ask(question)}
          style={({ pressed }) => [
            styles.sendButton,
            (isAsking || !question.trim()) && styles.sendDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="send" size={20} color={colors.onPrimary} />
        </Pressable>
      </View>

      {isAsking ? (
        <View style={styles.thinking}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.thinkingText}>El asesor está analizando…</Text>
        </View>
      ) : null}

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}

      {result ? (
        <View style={styles.answer}>
          <View style={styles.answerHeader}>
            <Ionicons
              name={result.usedAi ? "sparkles" : "construct-outline"}
              size={18}
              color={colors.primary}
            />
            <Text style={styles.answerSource}>
              {result.usedAi ? "Respuesta del asesor IA" : "Respuesta con reglas locales"}
            </Text>
          </View>
          <Text style={styles.answerText}>{result.answer}</Text>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    panel: {
      gap: spacing.sm,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 16,
      backgroundColor: colors.surface,
    },
    header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    title: { flex: 1, color: colors.text, fontSize: 17, fontWeight: "800" },
    countChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderRadius: 10,
      backgroundColor: colors.blueBackground,
    },
    countText: { color: colors.primary, fontSize: 12, fontWeight: "800" },
    table: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: "hidden" },
    tableRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.border },
    cellLabel: {
      width: 74,
      padding: 6,
      color: colors.muted,
      fontSize: 11,
      fontWeight: "700",
      backgroundColor: colors.background,
    },
    cell: { flex: 1, padding: 6, color: colors.text, fontSize: 11, lineHeight: 15 },
    headCell: { fontWeight: "800", backgroundColor: colors.blueBackground },
    bestCell: { color: colors.success, fontWeight: "800" },
    legend: { padding: 6, color: colors.muted, fontSize: 11 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    chip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 8,
      borderRadius: 16,
      backgroundColor: colors.blueBackground,
    },
    chipText: { color: colors.primary, fontSize: 12, fontWeight: "700" },
    pressed: { opacity: 0.75 },
    inputRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    input: {
      flex: 1,
      minHeight: 46,
      paddingHorizontal: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      color: colors.text,
      fontSize: 14,
      backgroundColor: colors.background,
    },
    sendButton: {
      width: 46,
      height: 46,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
      backgroundColor: colors.primary,
    },
    sendDisabled: { opacity: 0.45 },
    thinking: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    thinkingText: { color: colors.muted, fontSize: 13 },
    error: { color: colors.danger, fontSize: 13, lineHeight: 18 },
    answer: {
      gap: 6,
      padding: spacing.md,
      borderRadius: 14,
      backgroundColor: colors.blueBackground,
    },
    answerHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
    answerSource: { color: colors.primary, fontSize: 12, fontWeight: "800" },
    answerText: { color: colors.text, fontSize: 14, lineHeight: 21 },
  });
