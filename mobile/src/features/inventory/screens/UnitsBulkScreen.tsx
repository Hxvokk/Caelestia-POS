import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { getApiErrorMessage } from "../../../shared/api/client";
import { createLaptopUnitBatch } from "../../../shared/api/inventoryAdminApi";
import { getLaptopModels, getLaptopUnits } from "../../../shared/api/inventoryApi";
import type { LaptopModel, LaptopUnit } from "../../../shared/api/types";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import {
  AdminGuard,
  AdminLoading,
  AdminPage,
  AdminPrimaryButton,
  AdminSecondaryButton,
  AdminState,
} from "../components/AdminAccess";

const MAX_PER_MODEL = 200;

function alphanumeric(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "");
}

/** Serial prefix of a model: BRAND(3)-SKU, or BRAND(3)-M<id> when the model has no SKU. */
export function serialPrefix(model: LaptopModel): string {
  const brand = alphanumeric(model.brandName).slice(0, 3) || "MOD";
  const code = alphanumeric(model.sku ?? "") || `M${model.id}`;
  return `${brand}-${code}`;
}

/** Next unused serials for a prefix: continues the highest sequence and skips any serial already taken. */
export function nextSerials(prefix: string, used: Set<string>, count: number): string[] {
  const pattern = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(\\d+)$`);
  let highest = 0;
  for (const serial of used) {
    const match = pattern.exec(serial);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  const result: string[] = [];
  let sequence = highest;
  while (result.length < count) {
    sequence += 1;
    const serial = `${prefix}-${String(sequence).padStart(3, "0")}`;
    if (!used.has(serial)) result.push(serial);
  }
  return result;
}

function FilterChip({
  label,
  selected,
  onPress,
  compact = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  compact?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, compact && styles.chipCompact, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, compact && styles.chipTextCompact, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

function SpecLine({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.specLine}>
      <Ionicons name={icon} size={15} color={colors.muted} />
      <Text style={styles.specText}>{text}</Text>
    </View>
  );
}

export function UnitsBulkScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [models, setModels] = useState<LaptopModel[]>([]);
  const [units, setUnits] = useState<LaptopUnit[]>([]);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState<string | null>(null);
  const [stockFilter, setStockFilter] = useState<"all" | "empty" | "stocked" | "selected">("all");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<{ done: number; total: number } | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getLaptopModels(), getLaptopUnits()])
      .then(([nextModels, nextUnits]) => {
        if (!active) return;
        setModels(nextModels);
        setUnits(nextUnits);
        setLoadError(null);
      })
      .catch((requestError: unknown) => {
        if (active) setLoadError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload]);

  const stockByModel = useMemo(() => {
    const counts = new Map<number, number>();
    for (const unit of units) {
      if (unit.status === "disponible") counts.set(unit.modelId, (counts.get(unit.modelId) ?? 0) + 1);
    }
    return counts;
  }, [units]);

  const usedSerials = useMemo(() => new Set(units.map((unit) => unit.serialNumber)), [units]);

  const brandNames = useMemo(
    () => Array.from(new Set(models.map((model) => model.brandName))).sort((a, b) => a.localeCompare(b, "es-MX")),
    [models],
  );

  const visibleModels = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    return models.filter((model) => {
      if (brandFilter !== null && model.brandName !== brandFilter) return false;
      const stock = stockByModel.get(model.id) ?? 0;
      if (stockFilter === "empty" && stock > 0) return false;
      if (stockFilter === "stocked" && stock === 0) return false;
      if (stockFilter === "selected" && (quantities[model.id] ?? 0) === 0) return false;
      if (!query) return true;
      return [model.name, model.brandName, model.sku, model.processorOrChip].some((value) =>
        String(value ?? "").toLocaleLowerCase("es-MX").includes(query),
      );
    });
  }, [models, search, brandFilter, stockFilter, stockByModel, quantities]);

  const total = Object.values(quantities).reduce((sum, value) => sum + value, 0);

  const setQuantity = (modelId: number, value: number) => {
    setError(null);
    setQuantities((current) => ({ ...current, [modelId]: Math.min(Math.max(value, 0), MAX_PER_MODEL) }));
  };

  const generate = async () => {
    const items = models
      .map((model) => ({ modelId: model.id, quantity: quantities[model.id] ?? 0 }))
      .filter((item) => item.quantity > 0);
    const grandTotal = items.reduce((sum, item) => sum + item.quantity, 0);
    if (grandTotal === 0) return;

    setError(null);
    setRunning({ done: 0, total: grandTotal });
    try {
      // One request: the server generates unique serials and creates every unit or none.
      const { total: created } = await createLaptopUnitBatch(items);
      router.dismissTo({ pathname: "/admin/units", params: { created: String(created) } });
    } catch (runError) {
      setRunning(null);
      setError(`${getApiErrorMessage(runError)} No se registró ninguna unidad.`);
      setIsLoading(true);
      setReload((current) => current + 1);
      setQuantities({});
    }
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/admin/units"));

  const renderBody = () => {
    if (running) {
      return (
        <AdminLoading
          description={`Registrando ${running.total} ${running.total === 1 ? "unidad" : "unidades"}. Esto puede tardar unos segundos.`}
          title="Generando unidades…"
        />
      );
    }
    if (isLoading) {
      return <AdminLoading description="Espera un momento mientras obtenemos los modelos." title="Cargando modelos…" />;
    }
    if (loadError) {
      return (
        <AdminState badge="alert" description={`${loadError} Por favor, inténtalo de nuevo.`} title="Ocurrió un error" tone="error">
          <AdminPrimaryButton
            icon="refresh"
            label="Reintentar"
            onPress={() => {
              setIsLoading(true);
              setReload((current) => current + 1);
            }}
          />
        </AdminState>
      );
    }
    if (models.length === 0) {
      return (
        <AdminState
          badge="search"
          description="Registra un modelo antes de agregar unidades al inventario."
          title="No hay modelos"
        >
          <AdminPrimaryButton icon="add" label="Nuevo modelo" onPress={() => router.replace("/admin/models/new")} />
        </AdminState>
      );
    }
    return (
      <>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={21} color={colors.muted} />
          <TextInput
            accessibilityLabel="Buscar modelo"
            onChangeText={setSearch}
            placeholder="Buscar por modelo, marca o SKU"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            value={search}
          />
          {search ? (
            <Pressable accessibilityLabel="Borrar búsqueda" hitSlop={8} onPress={() => setSearch("")}>
              <Ionicons name="close" size={20} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        <ScrollView
          horizontal
          contentContainerStyle={styles.chipRow}
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
        >
          <FilterChip label="Todas" onPress={() => setBrandFilter(null)} selected={brandFilter === null} />
          {brandNames.map((name) => (
            <FilterChip key={name} label={name} onPress={() => setBrandFilter(name)} selected={brandFilter === name} />
          ))}
        </ScrollView>
        <ScrollView
          horizontal
          contentContainerStyle={styles.chipRowCompact}
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
        >
          <FilterChip compact label="Todos" onPress={() => setStockFilter("all")} selected={stockFilter === "all"} />
          <FilterChip compact label="Sin stock" onPress={() => setStockFilter("empty")} selected={stockFilter === "empty"} />
          <FilterChip compact label="Con stock" onPress={() => setStockFilter("stocked")} selected={stockFilter === "stocked"} />
          <FilterChip compact label="Seleccionados" onPress={() => setStockFilter("selected")} selected={stockFilter === "selected"} />
        </ScrollView>
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        {visibleModels.length === 0 ? (
          <Text style={styles.empty}>No hay modelos que coincidan con la búsqueda.</Text>
        ) : null}
        {visibleModels.map((model) => {
          const quantity = quantities[model.id] ?? 0;
          const [preview] = nextSerials(serialPrefix(model), usedSerials, 1);
          return (
            <View key={model.id} style={[styles.card, quantity > 0 && styles.cardActive]}>
              <View style={styles.cardTop}>
                <View style={styles.image}>
                  {model.imageUrl ? (
                    <Image resizeMode="contain" source={{ uri: model.imageUrl }} style={styles.fill} />
                  ) : (
                    <Ionicons name="laptop-outline" size={30} color={colors.muted} />
                  )}
                </View>
                <View style={styles.info}>
                  <View style={styles.brandBadge}>
                    <Text numberOfLines={1} style={styles.brandBadgeText}>
                      {model.brandName}
                    </Text>
                  </View>
                  <Text numberOfLines={2} style={styles.name}>
                    {model.name}
                  </Text>
                  <View style={styles.specList}>
                    <SpecLine icon="hardware-chip-outline" text={model.processorOrChip} />
                    <SpecLine
                      icon="albums-outline"
                      text={
                        model.ramGb !== null
                          ? `RAM: ${model.ramGb} GB`
                          : model.unifiedMemoryGb !== null
                            ? `Memoria: ${model.unifiedMemoryGb} GB`
                            : "Memoria no especificada"
                      }
                    />
                    <SpecLine icon="server-outline" text={`${model.storageGb} GB ${model.storageType}`} />
                  </View>
                </View>
              </View>
              <View style={styles.statsBox}>
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>Stock actual</Text>
                  <Text style={styles.statValue}>{stockByModel.get(model.id) ?? 0}</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={[styles.statCell, styles.statCellWide]}>
                  <Text style={styles.statLabel}>Próxima serie</Text>
                  <Text adjustsFontSizeToFit numberOfLines={1} style={styles.statValue}>
                    {preview}
                  </Text>
                </View>
              </View>
              <View style={styles.stepperRow}>
                <Text style={styles.stepperLabel}>Unidades a agregar</Text>
                <View style={styles.stepper}>
                  <Pressable
                    accessibilityLabel={`Quitar una unidad a ${model.name}`}
                    disabled={quantity === 0}
                    onPress={() => setQuantity(model.id, quantity - 1)}
                    style={styles.stepButton}
                  >
                    <Ionicons name="remove" size={22} color={quantity === 0 ? colors.border : colors.primary} />
                  </Pressable>
                  <TextInput
                    accessibilityLabel={`Cantidad para ${model.name}`}
                    keyboardType="number-pad"
                    maxLength={3}
                    onChangeText={(value) => setQuantity(model.id, Number(value.replace(/\D/g, "")) || 0)}
                    style={styles.quantityInput}
                    value={String(quantity)}
                  />
                  <Pressable
                    accessibilityLabel={`Agregar una unidad a ${model.name}`}
                    onPress={() => setQuantity(model.id, quantity + 1)}
                    style={styles.stepButton}
                  >
                    <Ionicons name="add" size={22} color={colors.primary} />
                  </Pressable>
                </View>
              </View>
            </View>
          );
        })}
      </>
    );
  };

  const canGenerate = total > 0 && !running && !isLoading && !loadError;
  const showList = !running && !isLoading && !loadError && models.length > 0;

  return (
    <AdminGuard>
      <AdminPage
        footer={
          running ? undefined : (
            <>
              <AdminPrimaryButton
                disabled={!canGenerate}
                icon="add-circle-outline"
                label={total > 0 ? `Generar ${total} ${total === 1 ? "unidad" : "unidades"}` : "Generar unidades"}
                onPress={() => void generate()}
              />
              <AdminSecondaryButton icon="arrow-back" label="Cancelar" onPress={goBack} />
            </>
          )
        }
        scroll={showList}
        title="Registrar unidades"
      >
        {renderBody()}
      </AdminPage>
    </AdminGuard>
  );
}

const createStyles = (colors: ColorTokens) => StyleSheet.create({
  fill: { width: "100%", height: "100%" },
  searchBox: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.background,
  },
  searchInput: { flex: 1, paddingVertical: 10, color: colors.text, fontSize: 14 },
  chipScroll: { flexGrow: 0, flexShrink: 0 },
  chipRow: { alignItems: "center", gap: spacing.sm, paddingVertical: 2 },
  chipRowCompact: { alignItems: "center", gap: 6, paddingVertical: 2 },
  chip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.background,
  },
  chipCompact: { minHeight: 34, paddingHorizontal: 10 },
  chipSelected: { backgroundColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13, fontWeight: "700" },
  chipTextCompact: { fontSize: 12 },
  chipTextSelected: { color: colors.onPrimary },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
  empty: { color: colors.muted, fontSize: 14, textAlign: "center", paddingVertical: spacing.lg },
  card: {
    gap: spacing.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  cardActive: { borderColor: colors.primary, backgroundColor: colors.blueBackground },
  cardTop: { flexDirection: "row", gap: spacing.sm },
  image: {
    width: 84,
    height: 104,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  info: { flex: 1, minWidth: 0, gap: 2 },
  brandBadge: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: colors.blueBackground,
  },
  brandBadgeText: { color: colors.primary, fontSize: 11, fontWeight: "800" },
  specList: { gap: 5, marginTop: spacing.xs },
  specLine: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  specText: { flex: 1, color: colors.muted, fontSize: 12, lineHeight: 16 },
  name: { color: colors.text, fontSize: 15, fontWeight: "800" },
  meta: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  statsBox: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  statCell: { alignItems: "center", gap: 2, minWidth: 72 },
  statCellWide: { flex: 1 },
  statDivider: { width: 1, alignSelf: "stretch", marginHorizontal: spacing.md, backgroundColor: colors.border },
  statLabel: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  statValue: { color: colors.text, fontSize: 15, fontWeight: "800" },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stepperLabel: { color: colors.text, fontSize: 14, fontWeight: "700" },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  stepButton: { width: 44, height: 42, alignItems: "center", justifyContent: "center" },
  quantityInput: { minWidth: 48, color: colors.text, fontSize: 17, fontWeight: "800", textAlign: "center" },
});
