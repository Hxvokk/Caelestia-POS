import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { RecommendedLaptop } from "../../../shared/api/advisorApi";
import { radius, spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { ProductImage } from "../../../shared/ui/ProductImage";
import { SpecLine } from "../../../shared/ui/SpecLine";
import { formatAdvisorPrice } from "../utils/advisorText";

/** A recommended model inside the chat: tap opens its detail, long press selects it to compare. */
export function RecommendationCard({
  model,
  imageUri,
  selected,
  onOpen,
  onToggleSelect,
}: {
  model: RecommendedLaptop;
  imageUri?: string | null;
  selected: boolean;
  onOpen: () => void;
  onToggleSelect: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const name = `${model.brandName} ${model.modelName}`;
  const memory =
    model.ramGb !== null
      ? `RAM ${model.ramGb} GB`
      : model.unifiedMemoryGb !== null
        ? `Memoria ${model.unifiedMemoryGb} GB`
        : "Memoria no especificada";

  return (
    <Pressable
      accessibilityActions={[
        { name: "select", label: selected ? "Quitar de la comparación" : "Seleccionar para comparar" },
      ]}
      accessibilityHint="Mantén presionado para seleccionar este modelo y compararlo"
      accessibilityLabel={`${name}, ${formatAdvisorPrice(model.price)}${selected ? ", seleccionado" : ""}`}
      accessibilityRole="button"
      delayLongPress={350}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === "select") onToggleSelect();
      }}
      onLongPress={onToggleSelect}
      onPress={onOpen}
      style={({ pressed }) => [styles.card, selected && styles.cardSelected, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <ProductImage accessibilityLabel={`Imagen de ${name}`} size="card" uri={imageUri} />
        <View style={styles.info}>
          <View style={styles.brandBadge}>
            <Text numberOfLines={1} style={styles.brandText}>
              {model.brandName}
            </Text>
          </View>
          <Text numberOfLines={2} style={styles.name}>
            {model.modelName}
          </Text>
          <Text style={styles.price}>{formatAdvisorPrice(model.price)}</Text>
        </View>
        {selected ? (
          <View style={styles.check}>
            <Ionicons name="checkmark" size={16} color={colors.onPrimary} />
          </View>
        ) : null}
      </View>
      <SpecLine icon="hardware-chip-outline" text={model.processorOrChip} />
      <SpecLine icon="albums-outline" text={`${memory} · ${model.storageGb} GB de almacenamiento`} />
      <SpecLine icon="game-controller-outline" text={`GPU: ${model.gpu ?? "No especificada"}`} />
      <Text style={styles.summary}>{model.matchSummary}</Text>
      {model.limitations.map((limitation) => (
        <Text key={limitation} style={styles.limitation}>
          • {limitation}
        </Text>
      ))}
    </Pressable>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    card: {
      gap: 6,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    cardSelected: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.blueBackground },
    pressed: { opacity: 0.8 },
    top: { flexDirection: "row", gap: spacing.sm },
    info: { flex: 1, minWidth: 0, gap: 4 },
    brandBadge: { alignSelf: "flex-start", paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: 10, backgroundColor: colors.blueBackground },
    brandText: { color: colors.accentText, fontSize: 11, fontWeight: "800" },
    name: { color: colors.text, fontSize: 16, fontWeight: "800" },
    price: { color: colors.text, fontSize: 17, fontWeight: "800" },
    check: { position: "absolute", top: 0, right: 0, width: 26, height: 26, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: colors.primary },
    summary: { marginTop: 4, color: colors.text, fontSize: 13, lineHeight: 19 },
    limitation: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  });
