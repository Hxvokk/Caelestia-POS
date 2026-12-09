import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { getApiErrorMessage } from "../../../shared/api/client";
import { getSalesHistory } from "../../../shared/api/salesApi";
import type { SaleHistoryItem } from "../../../shared/api/salesApi";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { AdminChoiceChips } from "../../inventory/components/AdminListFilters";
import { BrandHeader, HomeErrorState } from "../../inventory/components/HomeDashboardUI";
import { formatPrice } from "../utils/formatPrice";
import { paymentMethodLabel } from "../utils/paymentLabel";

type SortOrder = "recientes" | "antiguas" | "mayor" | "menor";
type DateRange = "todas" | "hoy" | "7dias" | "mes";

const SORT_OPTIONS = [
  { value: "recientes", label: "Más recientes" },
  { value: "antiguas", label: "Más antiguas" },
  { value: "mayor", label: "Mayor total" },
  { value: "menor", label: "Menor total" },
];
const DATE_OPTIONS = [
  { value: "todas", label: "Todas" },
  { value: "hoy", label: "Hoy" },
  { value: "7dias", label: "Últimos 7 días" },
  { value: "mes", label: "Este mes" },
];
const PAYMENT_OPTIONS = [
  { value: "todos", label: "Todos" },
  { value: "efectivo", label: "Efectivo" },
  { value: "debito", label: "Débito" },
  { value: "credito", label: "Crédito" },
];

function rangeStart(range: DateRange): Date | null {
  const now = new Date();
  if (range === "hoy") return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === "7dias") return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  if (range === "mes") return new Date(now.getFullYear(), now.getMonth(), 1);
  return null;
}

function formatDate(date: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}

export function SalesHistoryScreen({ showBack = true }: { showBack?: boolean } = {}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [sales, setSales] = useState<SaleHistoryItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("recientes");
  const [dateRange, setDateRange] = useState<DateRange>("todas");
  const [paymentFilter, setPaymentFilter] = useState("todos");
  const [sellerFilter, setSellerFilter] = useState("todos");

  const loadSales = useCallback(async () => {
    setIsLoading(true);
    try {
      setSales(await getSalesHistory());
      setError(null);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setIsLoading(false);
      setHasLoaded(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSales();
    }, [loadSales]),
  );

  const initialLoading = isLoading && !hasLoaded;

  // A seller only sees their own sales, so the seller filter matters only when there is more than one.
  const sellers = useMemo(() => {
    const byId = new Map(sales.map((sale) => [sale.userId ?? "", sale.sellerName ?? "Usuario"]));
    return [...byId].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "es"));
  }, [sales]);
  const visibleSales = useMemo(() => {
    const query = search.trim().replace(/^#/, "");
    const start = rangeStart(dateRange);
    const filtered = sales.filter((sale) => {
      if (query && !String(sale.id).includes(query)) return false;
      if (start && new Date(sale.date) < start) return false;
      if (paymentFilter !== "todos" && sale.paymentMethod !== paymentFilter) return false;
      if (sellerFilter !== "todos" && sale.userId !== sellerFilter) return false;
      return true;
    });
    const time = (sale: SaleHistoryItem) => new Date(sale.date).getTime();
    return filtered.sort((a, b) =>
      sortOrder === "antiguas" ? time(a) - time(b)
      : sortOrder === "mayor" ? b.total - a.total
      : sortOrder === "menor" ? a.total - b.total
      : time(b) - time(a),
    );
  }, [sales, search, dateRange, paymentFilter, sellerFilter, sortOrder]);
  // The badge counts only the filters hidden inside the panel; date and payment are always visible.
  const activeFilters = (sortOrder !== "recientes" ? 1 : 0) + (sellerFilter !== "todos" ? 1 : 0);
  const hasAnyFilter = activeFilters > 0 || dateRange !== "todas" || paymentFilter !== "todos";

  const renderState = () => {
    if (initialLoading) return <LoadingState />;
    if (error && sales.length === 0) {
      return (
        <HomeErrorState
          message={error}
          onRetry={() => void loadSales()}
          title="No se pudo cargar el historial"
        />
      );
    }
    return (
      <View style={styles.stateWrap}>
        <View style={styles.stateIcon}>
          <Ionicons name="document-text-outline" size={58} color={colors.muted} />
        </View>
        <Text style={styles.stateTitle}>Aún no hay ventas registradas</Text>
        <Text style={styles.stateDescription}>
          Las ventas que realices se mostrarán aquí.
        </Text>
      </View>
    );
  };

  const showList = !initialLoading && sales.length > 0;

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <BrandHeader
        action={null}
        onBack={showBack ? () => router.back() : undefined}
        title="Historial de ventas"
      />
      <View style={styles.body}>
        <ScrollView
          contentContainerStyle={[styles.content, !showList && styles.contentFill]}
          refreshControl={
            <RefreshControl
              colors={[colors.primary]}
              onRefresh={() => void loadSales()}
              refreshing={isLoading && !initialLoading}
              tintColor={colors.primary}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {error && showList ? (
            <Text accessibilityRole="alert" style={styles.inlineError}>
              {error}
            </Text>
          ) : null}
          {showList ? (
            <>
              <View style={styles.searchRow}>
                <View style={styles.searchBox}>
                  <Ionicons name="search-outline" size={20} color={colors.muted} />
                  <TextInput
                    accessibilityLabel="Buscar venta por número"
                    keyboardType="number-pad"
                    onChangeText={setSearch}
                    placeholder="Buscar por número de venta"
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
                <Pressable
                  accessibilityLabel="Filtros"
                  accessibilityState={{ expanded: showFilters }}
                  onPress={() => setShowFilters((open) => !open)}
                  style={[styles.filterButton, (showFilters || activeFilters > 0) && styles.filterButtonActive]}
                >
                  <Ionicons
                    name="options-outline"
                    size={22}
                    color={showFilters || activeFilters > 0 ? colors.onPrimary : colors.primary}
                  />
                  {activeFilters > 0 ? (
                    <View style={styles.filterBadge}>
                      <Text style={styles.filterBadgeText}>{activeFilters}</Text>
                    </View>
                  ) : null}
                </Pressable>
              </View>
              <AdminChoiceChips onChange={(value) => setDateRange(value as DateRange)} options={DATE_OPTIONS} value={dateRange} />
              <AdminChoiceChips onChange={setPaymentFilter} options={PAYMENT_OPTIONS} value={paymentFilter} />
              {showFilters ? (
                <View style={styles.filterPanel}>
                  <Text style={styles.filterTitle}>Ordenar por</Text>
                  <AdminChoiceChips onChange={(value) => setSortOrder(value as SortOrder)} options={SORT_OPTIONS} value={sortOrder} wrap />
                  {sellers.length > 1 ? (
                    <>
                      <Text style={styles.filterTitle}>Vendedor</Text>
                      <AdminChoiceChips
                        onChange={setSellerFilter}
                        options={[{ value: "todos", label: "Todos" }, ...sellers]}
                        value={sellerFilter}
                        wrap
                      />
                    </>
                  ) : null}
                </View>
              ) : null}
              {hasAnyFilter ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setSortOrder("recientes");
                    setDateRange("todas");
                    setPaymentFilter("todos");
                    setSellerFilter("todos");
                  }}
                >
                  <Text style={styles.clearFilters}>Limpiar filtros</Text>
                </Pressable>
              ) : null}
              <Text style={styles.resultCount}>
                {visibleSales.length} {visibleSales.length === 1 ? "venta" : "ventas"}
              </Text>
              {visibleSales.length === 0 ? (
                <Text style={styles.noResults}>No hay ventas que coincidan con los filtros.</Text>
              ) : null}
            </>
          ) : null}
          {showList
            ? visibleSales.map((sale) => (
                <Pressable
                  key={sale.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: "/sales/[id]", params: { id: String(sale.id) } })
                  }
                  style={({ pressed }) => [styles.saleCard, pressed && styles.pressed]}
                >
                  <View style={styles.saleIcon}>
                    <Ionicons name="receipt-outline" size={26} color={colors.primary} />
                  </View>
                  <View style={styles.saleInfo}>
                    <View style={styles.saleHeading}>
                      <Text style={styles.saleNumber}>Venta #{sale.id}</Text>
                      <View style={styles.methodChip}>
                        <Text numberOfLines={1} style={styles.methodText}>
                          {paymentMethodLabel(sale.paymentMethod)}
                        </Text>
                      </View>
                    </View>
                    {sellers.length > 1 ? (
                      <View style={styles.dateRow}>
                        <Ionicons name="person-outline" size={14} color={colors.muted} />
                        <Text style={styles.saleDate}>{sale.sellerName}</Text>
                      </View>
                    ) : null}
                    <View style={styles.dateRow}>
                      <Ionicons name="calendar-outline" size={14} color={colors.muted} />
                      <Text style={styles.saleDate}>{formatDate(sale.date)}</Text>
                    </View>
                    <Text style={styles.saleMeta}>
                      {sale.itemCount} {sale.itemCount === 1 ? "unidad" : "unidades"} · Total:{" "}
                      <Text style={styles.saleTotal}>{formatPrice(sale.total)}</Text>
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.muted} />
                </Pressable>
              ))
            : renderState()}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function LoadingState() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1400,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [progress]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-120, 260] });

  return (
    <View accessibilityLabel="Cargando historial" style={styles.stateWrap}>
      <View style={styles.stateIcon}>
        <Ionicons name="time-outline" size={64} color={colors.primary} />
      </View>
      <Text style={styles.stateTitle}>Cargando historial…</Text>
      <Text style={styles.stateDescription}>Estamos obteniendo las ventas registradas.</Text>
      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressBar, { transform: [{ translateX }] }]} />
      </View>
    </View>
  );
}

const createStyles = (colors: ColorTokens) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  body: {
    flex: 1,
    overflow: "hidden",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.surface,
  },
  content: { gap: spacing.sm, padding: spacing.md, paddingBottom: spacing.xl },
  contentFill: { flexGrow: 1 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  searchBox: {
    flex: 1,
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
  filterButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: colors.blueBackground,
  },
  filterButtonActive: { backgroundColor: colors.primary },
  filterBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: colors.danger,
  },
  filterBadgeText: { color: colors.onPrimary, fontSize: 11, fontWeight: "800" },
  filterPanel: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 14,
    backgroundColor: colors.blueBackground,
  },
  filterTitle: { color: colors.text, fontSize: 14, fontWeight: "800" },
  clearFilters: { color: colors.primary, fontSize: 14, fontWeight: "800", textAlign: "center" },
  resultCount: { color: colors.muted, fontSize: 13, fontWeight: "700" },
  noResults: { color: colors.muted, textAlign: "center", paddingVertical: spacing.lg },
  inlineError: { color: colors.danger, fontSize: 13 },
  saleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
    shadowColor: colors.navy,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  pressed: { opacity: 0.75 },
  saleIcon: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: colors.blueBackground,
  },
  saleInfo: { flex: 1, minWidth: 0, gap: 3 },
  saleHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  saleNumber: { color: colors.text, fontSize: 16, fontWeight: "800" },
  methodChip: {
    flexShrink: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: colors.indigoBackground,
  },
  methodText: { color: colors.indigo, fontSize: 11, fontWeight: "800" },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  saleDate: { color: colors.muted, fontSize: 12 },
  saleMeta: { color: colors.muted, fontSize: 12 },
  saleTotal: { color: colors.text, fontSize: 13, fontWeight: "800" },
  stateWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.lg,
  },
  stateIcon: {
    width: 150,
    height: 120,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 60,
    backgroundColor: colors.indigoBackground,
  },
  stateTitle: { color: colors.text, fontSize: 21, fontWeight: "800", textAlign: "center" },
  stateDescription: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: "center" },
  progressTrack: {
    width: "80%",
    height: 8,
    overflow: "hidden",
    borderRadius: 4,
    backgroundColor: colors.indigoBackground,
  },
  progressBar: { width: 120, height: 8, borderRadius: 4, backgroundColor: colors.indigoLight },
});
