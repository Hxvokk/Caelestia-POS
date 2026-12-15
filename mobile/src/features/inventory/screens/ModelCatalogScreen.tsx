import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { getCurrentUser } from "../../../shared/api/accountApi";
import { getApiErrorMessage } from "../../../shared/api/client";
import { getBrands, getLaptopModels, getLaptopUnits } from "../../../shared/api/inventoryApi";
import { MAX_CART_ITEMS, useCartStore } from "../../sales/store/cartStore";
import type {
  Brand,
  LaptopModel,
  LaptopModelFilters,
  LaptopUnit,
} from "../../../shared/api/types";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { useSessionStore } from "../../auth/store/sessionStore";
import { BrandHeader, HomeErrorState } from "../components/HomeDashboardUI";
import { formatModelSpecs } from "../utils/modelSpecs";
import { ProductImage } from "../../../shared/ui/ProductImage";
import { SpecLine } from "../../../shared/ui/SpecLine";
import { PrimaryButton } from "../../../shared/ui/PrimaryButton";
import { FilterChip } from "../../../shared/ui/FilterChip";
import { SortButton } from "../../../shared/ui/SortButton";
import { memoryOptions, nextSortOrder, priceOptions, sortByPrice, type SortOrder } from "../utils/catalogOptions";
import { SearchField } from "../../../shared/ui/SearchField";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const PROCESSOR_FAMILIES: { label: string; pattern: RegExp }[] = [
  { label: "Intel", pattern: /intel|core\s*(i\d|ultra)|celeron|pentium/i },
  { label: "AMD", pattern: /amd|ryzen|athlon/i },
  { label: "Apple", pattern: /apple|\bm[1-9]\b/i },
  { label: "Qualcomm", pattern: /qualcomm|snapdragon/i },
];

function formatPrice(price: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(price);
}

function formatModelMemory(model: LaptopModel): string {
  if (model.ramGb !== null) return `RAM: ${model.ramGb} GB`;
  if (model.unifiedMemoryGb !== null) return `Memoria: ${model.unifiedMemoryGb} GB`;
  return "Memoria no especificada";
}

export function ModelCatalogScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const currentUser = useSessionStore((state) => state.currentUser);
  const setCurrentUser = useSessionStore((state) => state.setCurrentUser);
  const cartItems = useCartStore((state) => state.items);
  const addItem = useCartStore((state) => state.addItem);
  const removeItem = useCartStore((state) => state.removeItem);
  const cartCount = cartItems.length;
  const cartIsFull = cartCount >= MAX_CART_ITEMS;
  const filtersRef = useRef<LaptopModelFilters>({});
  const listRef = useRef<FlatList<LaptopModel>>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [models, setModels] = useState<LaptopModel[]>([]);
  const [units, setUnits] = useState<LaptopUnit[]>([]);
  const [search, setSearch] = useState("");
  const [selectedBrandId, setSelectedBrandId] = useState<number | null>(null);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [processor, setProcessor] = useState("");
  const [appliedProcessor, setAppliedProcessor] = useState("");
  const [minMemoryGb, setMinMemoryGb] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [advancedApplied, setAdvancedApplied] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("none");
  // Price and RAM lists come from the unfiltered catalog, so they only offer values that exist.
  const [catalogStats, setCatalogStats] = useState<{ prices: number[]; memories: (number | null)[] }>({
    prices: [],
    memories: [],
  });
  const [showFilters, setShowFilters] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);

  const isAdministrator = currentUser?.role === "administrador";

  const loadCatalog = useCallback(async (filters?: LaptopModelFilters) => {
    const activeFilters = filters ?? filtersRef.current;
    filtersRef.current = activeFilters;
    setIsLoading(true);
    setError(null);
    try {
      const [nextModels, nextUnits, nextBrands] = await Promise.all([
        getLaptopModels(activeFilters),
        getLaptopUnits({ status: "disponible" }),
        getBrands(),
      ]);
      setModels(nextModels);
      if (Object.values(activeFilters).every((value) => value === undefined)) {
        setCatalogStats({
          prices: nextModels.map((model) => model.price),
          memories: nextModels.map((model) => model.ramGb ?? model.unifiedMemoryGb),
        });
      }
      setUnits(nextUnits);
      setBrands(nextBrands);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadCatalog();
      void getCurrentUser()
        .then(setCurrentUser)
        .catch(() => setCurrentUser(null));
    }, [loadCatalog, setCurrentUser]),
  );

  const priceChoices = useMemo(() => priceOptions(catalogStats.prices), [catalogStats.prices]);
  const ramChoices = useMemo(() => memoryOptions(catalogStats.memories), [catalogStats.memories]);
  const minPriceChoices = priceChoices.filter((option) => !maxPrice || Number(option.value) <= Number(maxPrice));
  const maxPriceChoices = priceChoices.filter((option) => !minPrice || Number(option.value) >= Number(minPrice));
  const changeMinPrice = (value: string) => {
    setMinPrice(value);
    if (value && maxPrice && Number(maxPrice) < Number(value)) setMaxPrice("");
  };
  const changeMaxPrice = (value: string) => {
    setMaxPrice(value);
    if (value && minPrice && Number(minPrice) > Number(value)) setMinPrice("");
  };

  const availableByModel = useMemo(() => {
    const counts = new Map<number, number>();
    for (const unit of units) {
      counts.set(unit.modelId, (counts.get(unit.modelId) ?? 0) + 1);
    }
    return counts;
  }, [units]);

  const removeModelFromCart = (model: LaptopModel) => {
    const inCart = cartItems.filter((cartItem) => cartItem.modelId === model.id);
    const last = inCart[inCart.length - 1];
    if (last) removeItem(last.unitId);
  };

  const addModelToCart = (model: LaptopModel) => {
    const unit = units.find(
      (candidate) =>
        candidate.modelId === model.id &&
        !cartItems.some((cartItem) => cartItem.unitId === candidate.id),
    );
    if (!unit || cartIsFull) return;
    addItem({
      unitId: unit.id,
      modelId: model.id,
      brandName: model.brandName,
      modelName: model.name,
      serialNumber: unit.serialNumber,
      unitPrice: model.price,
      imageUrl: model.imageUrl,
      specs: formatModelSpecs(model),
    });
  };

  const inCartByModel = useMemo(() => {
    const counts = new Map<number, number>();
    for (const cartItem of cartItems) counts.set(cartItem.modelId, (counts.get(cartItem.modelId) ?? 0) + 1);
    return counts;
  }, [cartItems]);

  // The cart handlers close over the latest cart and units; going through a ref keeps the callbacks given to the
  // memoized cards stable so they are not rebuilt on every render.
  const cartActions = useRef({ add: addModelToCart, remove: removeModelFromCart });
  useEffect(() => {
    cartActions.current = { add: addModelToCart, remove: removeModelFromCart };
  });
  const handleAdd = useCallback((model: LaptopModel) => cartActions.current.add(model), []);
  const handleRemove = useCallback((model: LaptopModel) => cartActions.current.remove(model), []);
  const openModel = useCallback(
    (modelId: number) => router.push({ pathname: "/models/[id]", params: { id: String(modelId) } }),
    [],
  );

  const renderModel = useCallback(
    ({ item }: { item: LaptopModel }) => {
      const stock = availableByModel.get(item.id) ?? 0;
      const inStock = stock > 0;
      const inCart = inCartByModel.get(item.id) ?? 0;
      const canAdd = inStock && inCart < stock && !cartIsFull;
      const addLabel = !inStock
        ? "Sin stock"
        : inCart >= stock
          ? "En el carrito"
          : cartIsFull
            ? "Límite del carrito"
            : "Agregar";
      return (
        <ModelCard
          addLabel={addLabel}
          canAdd={canAdd}
          inCart={inCart}
          item={item}
          onAdd={handleAdd}
          onOpen={openModel}
          onRemove={handleRemove}
        />
      );
    },
    [availableByModel, inCartByModel, cartIsFull, handleAdd, handleRemove, openModel],
  );

  const visibleModels = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    const family = PROCESSOR_FAMILIES.find((item) => item.label === appliedProcessor);
    return sortByPrice(models.filter(
      (model) =>
        (!family || family.pattern.test(String(model.processorOrChip ?? ""))) &&
        (!query ||
          [model.name, model.brandName, model.sku, model.processorOrChip].some((value) =>
            String(value ?? "").toLocaleLowerCase("es-MX").includes(query),
          )),
    ), sortOrder);
  }, [models, search, appliedProcessor, sortOrder]);

  const buildFilters = (brandId: number | null): LaptopModelFilters | null => {
    const min = minPrice.trim() ? Number(minPrice) : undefined;
    const max = maxPrice.trim() ? Number(maxPrice) : undefined;
    const memory = minMemoryGb.trim() ? Number(minMemoryGb) : undefined;
    if (
      (min !== undefined && (!Number.isFinite(min) || min <= 0)) ||
      (max !== undefined && (!Number.isFinite(max) || max <= 0)) ||
      (memory !== undefined && (!Number.isInteger(memory) || memory <= 0))
    ) {
      setFilterError("Revisa el precio y la memoria mínima indicados.");
      setShowFilters(true);
      return null;
    }
    if (min !== undefined && max !== undefined && min > max) {
      setFilterError("El precio mínimo no puede superar el máximo.");
      setShowFilters(true);
      return null;
    }

    setFilterError(null);
    return {
      brandId: brandId ?? undefined,
      minPrice: min,
      maxPrice: max,
      minMemoryGb: memory,
      availableOnly: availableOnly || undefined,
    };
  };

  const applyFilters = () => {
    const filters = buildFilters(selectedBrandId);
    if (!filters) return;
    setAdvancedApplied(
      filters.minPrice !== undefined ||
        filters.maxPrice !== undefined ||
        filters.minMemoryGb !== undefined ||
        filters.availableOnly !== undefined ||
        processor !== "",
    );
    setAppliedProcessor(processor);
    setShowFilters(false);
    void loadCatalog(filters);
  };

  const selectBrand = (brandId: number | null) => {
    setSelectedBrandId(brandId);
    const filters = buildFilters(brandId);
    if (filters) void loadCatalog(filters);
  };

  const clearFilters = () => {
    setSearch("");
    setSelectedBrandId(null);
    setMinPrice("");
    setMaxPrice("");
    setProcessor("");
    setAppliedProcessor("");
    setMinMemoryGb("");
    setAvailableOnly(false);
    setAdvancedApplied(false);
    setSortOrder("none");
    setFilterError(null);
    void loadCatalog({});
  };

  const sortLabel =
    sortOrder === "asc" ? "Precio: menor a mayor" : sortOrder === "desc" ? "Precio: mayor a menor" : null;
  const hasQuery = search.trim().length > 0;
  const hasActiveFilters = hasQuery || selectedBrandId !== null || advancedApplied;
  const initialLoading = isLoading && models.length === 0 && !error;

  const renderEmpty = () => {
    if (initialLoading) return <CatalogSkeleton />;
    if (error) {
      return (
        <HomeErrorState
          message={error}
          onRetry={() => void loadCatalog()}
          title="No se pudo cargar el catálogo"
        />
      );
    }
    if (hasActiveFilters) {
      return (
        <StatePanel
          badge="search"
          description={
            hasQuery
              ? `No hay resultados para “${search.trim()}”. Intenta con otros términos de búsqueda o ajusta los filtros.`
              : "No hay laptops con los filtros seleccionados. Intenta ajustarlos."
          }
          title="No se encontraron laptops"
        >
          {hasQuery ? (
            <StateButton
              icon="close-circle-outline"
              label="Limpiar búsqueda"
              onPress={() => setSearch("")}
            />
          ) : (
            <StateButton icon="refresh" label="Limpiar filtros" onPress={clearFilters} />
          )}
          <StateButton
            icon="options-outline"
            label="Ajustar filtros"
            onPress={() => setShowFilters(true)}
            secondary
          />
        </StatePanel>
      );
    }
    return (
      <StatePanel
        badge="cube-outline"
        description={
          isAdministrator
            ? "Aún no hay modelos registrados en el catálogo. Puedes agregar modelos desde administración."
            : "Aún no hay modelos registrados en el catálogo."
        }
        title="No hay laptops disponibles"
      >
        {isAdministrator ? (
          <StateButton
            icon="settings-outline"
            label="Ir a administración"
            onPress={() => router.push("/admin")}
            secondary
          />
        ) : null}
      </StatePanel>
    );
  };

  const cartAction = (
    <Pressable
      accessibilityLabel={`Carrito de venta, ${cartCount} unidades`}
      accessibilityRole="button"
      onPress={() => router.push("/cart")}
      style={styles.cartButton}
    >
      <Ionicons name="cart-outline" size={25} color={colors.headerText} />
      <View style={styles.cartBadge}>
        <Text style={styles.cartBadgeText}>{cartCount}</Text>
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <BrandHeader
        action={cartAction}
        soft={false}
        subtitle="Explora nuestra selección de laptops"
        title="Catálogo"
        variant="planet"
      />
      <View style={styles.body}>
        <FlatList
          ref={listRef}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={7}
          contentContainerStyle={styles.list}
          data={initialLoading ? [] : visibleModels}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(model) => String(model.id)}
          refreshControl={
            <RefreshControl
              colors={[colors.primary]}
              onRefresh={() => void loadCatalog()}
              refreshing={isLoading && !initialLoading}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={renderEmpty()}
          ListHeaderComponent={
            <View style={styles.controls}>
              <SearchField
                accessibilityLabel="Buscar modelo o marca"
                onChangeText={setSearch}
                placeholder="Buscar por nombre, marca, SKU o procesador"
                value={search}
              />

              <View style={styles.brandRow}>
                <ScrollView
                  horizontal
                  contentContainerStyle={styles.chipRow}
                  showsHorizontalScrollIndicator={false}
                  style={styles.chipScroll}
                >
                  <FilterChip
                    label="Todas"
                    selected={selectedBrandId === null}
                    onPress={() => selectBrand(null)}
                  />
                  {brands.map((brand) => (
                    <FilterChip
                      key={brand.id}
                      label={brand.name}
                      selected={selectedBrandId === brand.id}
                      onPress={() => selectBrand(brand.id)}
                    />
                  ))}
                </ScrollView>
                <SortButton
                  icon={sortOrder === "asc" ? "arrow-up" : sortOrder === "desc" ? "arrow-down" : "swap-vertical"}
                  label={
                    sortOrder === "asc"
                      ? "Orden: menor precio primero"
                      : sortOrder === "desc"
                        ? "Orden: mayor precio primero"
                        : "Ordenar por precio"
                  }
                  onPress={() => {
                    setSortOrder((current) => nextSortOrder(current));
                    listRef.current?.scrollToOffset({ offset: 0, animated: false });
                  }}
                />
                <Pressable
                  accessibilityLabel="Más filtros"
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showFilters }}
                  onPress={() => setShowFilters((value) => !value)}
                  style={[styles.filterButton, showFilters && styles.filterButtonActive]}
                >
                  <Ionicons
                    name="options-outline"
                    size={22}
                    color={showFilters ? colors.onPrimary : colors.primary}
                  />
                  {advancedApplied ? <View style={styles.filterDot} /> : null}
                </Pressable>
              </View>

              {showFilters ? (
                <View style={styles.filterPanel}>
                  <View style={styles.filterRow}>
                    <View style={styles.filterCell}>
                      <SelectField
                        anyLabel="Sin mínimo"
                        label="Precio mínimo"
                        onChange={changeMinPrice}
                        options={minPriceChoices}
                        value={minPrice}
                      />
                    </View>
                    <View style={styles.filterCell}>
                      <SelectField
                        anyLabel="Sin máximo"
                        label="Precio máximo"
                        onChange={changeMaxPrice}
                        options={maxPriceChoices}
                        value={maxPrice}
                      />
                    </View>
                  </View>
                  <SelectField
                    anyLabel="Cualquiera"
                    label="RAM mínima"
                    onChange={setMinMemoryGb}
                    options={ramChoices}
                    value={minMemoryGb}
                  />
                  <SelectField
                    anyLabel="Todos"
                    label="Procesador o chip"
                    onChange={setProcessor}
                    options={PROCESSOR_FAMILIES.map((item) => ({
                      value: item.label,
                      label: item.label,
                    }))}
                    value={processor}
                  />
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: availableOnly }}
                    onPress={() => setAvailableOnly((value) => !value)}
                    style={styles.checkRow}
                  >
                    <Ionicons
                      name={availableOnly ? "checkbox" : "square-outline"}
                      size={22}
                      color={colors.primary}
                    />
                    <Text style={styles.checkText}>Solo disponibles</Text>
                  </Pressable>
                  {filterError ? (
                    <Text accessibilityRole="alert" style={styles.filterError}>
                      {filterError}
                    </Text>
                  ) : null}
                  <View style={styles.filterActions}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={clearFilters}
                      style={styles.clearButton}
                    >
                      <Text style={styles.clearText}>Limpiar filtros</Text>
                    </Pressable>
                    <PrimaryButton label="Aplicar filtros" onPress={applyFilters} style={styles.applyButton} />
                  </View>
                </View>
              ) : null}

              {!initialLoading && !error && visibleModels.length > 0 ? (
                <Text style={styles.resultsLabel}>
                  {visibleModels.length} {visibleModels.length === 1 ? "modelo" : "modelos"}
                  {sortLabel ? ` · ${sortLabel}` : ""}
                </Text>
              ) : null}
            </View>
          }
          renderItem={renderModel}
        />
      </View>
    </SafeAreaView>
  );
}

/** One catalog card. It is memoized so reordering or filtering only moves cards instead of rebuilding them. */
const ModelCard = memo(function ModelCard({
  item,
  inCart,
  canAdd,
  addLabel,
  onOpen,
  onAdd,
  onRemove,
}: {
  item: LaptopModel;
  inCart: number;
  canAdd: boolean;
  addLabel: string;
  onOpen: (modelId: number) => void;
  onAdd: (model: LaptopModel) => void;
  onRemove: (model: LaptopModel) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(item.id)}
      style={({ pressed }) => [styles.modelCard, pressed && styles.cardPressed]}
    >
      <View style={styles.cardTop}>
        <View style={styles.imageBox}>
          <ProductImage size="fill" uri={item.imageUrl}
      accessibilityLabel={`Imagen de ${item.brandName} ${item.name}`} />
        </View>
        <View style={styles.modelInfo}>
          <View style={styles.brandBadge}>
            <Text numberOfLines={1} style={styles.brandBadgeText}>
              {item.brandName}
            </Text>
          </View>
          <Text numberOfLines={2} style={styles.modelName}>
            {item.name}
          </Text>
          <View style={styles.specList}>
            <SpecLine icon="hardware-chip-outline" lines={3} text={item.processorOrChip} />
            <SpecLine icon="albums-outline" lines={2} text={formatModelMemory(item)} />
            <SpecLine
              icon="server-outline"
              lines={3}
              text={`${item.storageGb} GB ${item.storageType}`}
            />
          </View>
          <View style={styles.cardBottom}>
        <View style={styles.priceBlock}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={styles.price}>
            {formatPrice(item.price)}
          </Text>
        </View>
        {inCart > 0 ? (
          <View style={styles.cartStepper}>
            <Pressable
              accessibilityLabel={`Quitar una unidad de ${item.brandName} ${item.name} del carrito`}
              accessibilityRole="button"
              onPress={() => onRemove(item)}
              style={styles.cartStepButton}
            >
              <Ionicons
                name={inCart === 1 ? "trash-outline" : "remove"}
                size={20}
                color={colors.onPrimary}
              />
            </Pressable>
            <Text style={styles.cartStepValue}>{inCart}</Text>
            <Pressable
              accessibilityLabel={`Agregar otra unidad de ${item.brandName} ${item.name} al carrito`}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canAdd }}
              disabled={!canAdd}
              onPress={() => onAdd(item)}
              style={[styles.cartStepButton, !canAdd && styles.cartStepDisabled]}
            >
              <Ionicons name="add" size={20} color={colors.onPrimary} />
            </Pressable>
          </View>
        ) : (
          <PrimaryButton
            accessibilityLabel={`Agregar ${item.brandName} ${item.name} al carrito`}
            disabled={!canAdd}
            icon="cart-outline"
            label={addLabel}
            onPress={() => onAdd(item)}
            style={styles.addButton}
          />
        )}
          </View>
        </View>
      </View>
    </Pressable>
  );
});

function SelectField({
  label,
  value,
  options,
  anyLabel,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  anyLabel: string;
  onChange: (value: string) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <View style={styles.selectGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        style={styles.selectButton}
      >
        <Text style={styles.selectValue}>{selected?.label ?? anyLabel}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.muted} />
      </Pressable>
      {open ? (
        <ScrollView nestedScrollEnabled style={styles.selectList}>
          {[{ value: "", label: anyLabel }, ...options].map((option) => (
            <Pressable
              accessibilityRole="menuitem"
              key={option.value || "any"}
              onPress={() => choose(option.value)}
              style={styles.selectOption}
            >
              <Text
                style={[styles.selectOptionText, option.value === value && styles.selectedText]}
              >
                {option.label}
              </Text>
              {option.value === value ? (
                <Ionicons name="checkmark" size={18} color={colors.primary} />
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

function StatePanel({
  badge,
  title,
  description,
  children,
}: {
  badge: IconName;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.statePanel}>
      <View style={styles.stateIcon}>
        <Ionicons name="laptop-outline" size={58} color={colors.muted} />
        <View style={styles.stateBadge}>
          <Ionicons name={badge} size={16} color={colors.onPrimary} />
        </View>
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateDescription}>{description}</Text>
      {children}
    </View>
  );
}

function StateButton({
  icon,
  label,
  onPress,
  secondary = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  secondary?: boolean;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (!secondary) return <PrimaryButton icon={icon} label={label} onPress={onPress} style={styles.stateButton} />;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.stateButton, styles.stateButtonSecondary, pressed && styles.cardPressed]}
    >
      <Ionicons name={icon} size={19} color={colors.accentText} />
      <Text style={[styles.stateButtonText, styles.stateButtonSecondaryText]}>{label}</Text>
    </Pressable>
  );
}

function CatalogSkeleton() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View accessibilityLabel="Cargando catálogo" style={styles.skeletonList}>
      {[0, 1, 2].map((key) => (
        <View key={key} style={styles.skeletonCard}>
          <View style={styles.skeletonImage}>
            <Ionicons name="laptop-outline" size={34} color={colors.skeletonStrong} />
          </View>
          <View style={styles.skeletonCopy}>
            <View style={styles.skeletonLineMedium} />
            <View style={styles.skeletonLineWide} />
            <View style={styles.skeletonLineShort} />
          </View>
        </View>
      ))}
      <View style={styles.loadingRow}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.loadingText}>Cargando catálogo…</Text>
      </View>
    </View>
  );
}

const createStyles = (colors: ColorTokens) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.headerBackground },
  body: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.screenBackground,
  },
  list: { flexGrow: 1, gap: spacing.md, padding: spacing.md, paddingBottom: spacing.xl },
  controls: { gap: spacing.sm },
  cartButton: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: colors.headerButton,
  },
  cartBadge: {
    position: "absolute",
    top: -7,
    right: -7,
    minWidth: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    borderRadius: 11,
    backgroundColor: colors.primary,
  },
  cartBadgeText: { color: colors.onPrimary, fontSize: 12, fontWeight: "800" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  chipScroll: { flex: 1 },
  chipRow: { gap: spacing.sm, paddingVertical: 2 },
  filterButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.blueBackground,
  },
  filterButtonActive: { backgroundColor: colors.primary },
  filterDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.danger,
  },
  filterPanel: {
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.background,
  },
  filterRow: { flexDirection: "row", gap: spacing.sm },
  filterCell: { flex: 1, minWidth: 0 },
  fieldLabel: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  selectGroup: { gap: 4 },
  selectButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  selectValue: { color: colors.text, fontSize: 14 },
  selectList: {
    maxHeight: 240,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  selectOption: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.sm,
  },
  selectOptionText: { color: colors.text, fontSize: 14 },
  selectedText: { color: colors.accentText, fontWeight: "800" },
  checkRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 36 },
  checkText: { color: colors.text, fontSize: 14, fontWeight: "700" },
  filterError: { color: colors.danger, fontSize: 13 },
  filterActions: { flexDirection: "row", gap: spacing.sm },
  clearButton: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: colors.blueBackground,
  },
  clearText: { color: colors.accentText, fontSize: 14, fontWeight: "800" },
  applyButton: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  resultsLabel: { color: colors.muted, fontSize: 13, fontWeight: "700" },
  modelCard: {
    gap: spacing.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
    shadowColor: colors.navy,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  cardPressed: { opacity: 0.75 },
  cardTop: { flexDirection: "row", gap: spacing.sm },
  imageBox: {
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
  modelInfo: { flex: 1, minWidth: 0, gap: 4 },
  brandBadge: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: colors.blueBackground,
  },
  brandBadgeText: { color: colors.accentText, fontSize: 11, fontWeight: "800" },
  modelName: { color: colors.text, fontSize: 16, fontWeight: "800" },
  specList: { gap: 5, marginTop: spacing.xs },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  priceBlock: { flex: 1, minWidth: 0 },
  price: { color: colors.text, fontSize: 18, fontWeight: "800" },
  addButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    borderRadius: 11,
  },
  cartStepper: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 11,
    backgroundColor: colors.primary,
  },
  cartStepButton: { width: 42, height: 44, alignItems: "center", justifyContent: "center" },
  cartStepDisabled: { opacity: 0.4 },
  cartStepValue: {
    minWidth: 32,
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  statePanel: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.sm,
  },
  stateIcon: { position: "relative", padding: spacing.md },
  stateBadge: {
    position: "absolute",
    right: 9,
    top: 9,
    width: 25,
    height: 25,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.primaryDark,
  },
  stateTitle: { color: colors.text, fontSize: 19, fontWeight: "800", textAlign: "center" },
  stateDescription: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: "center" },
  stateButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    alignSelf: "stretch",
    borderRadius: 11,
  },
  stateButtonSecondary: { backgroundColor: colors.blueBackground },
  stateButtonText: { color: colors.onPrimary, fontSize: 15, fontWeight: "800" },
  stateButtonSecondaryText: { color: colors.accentText },
  skeletonList: { gap: spacing.md },
  skeletonCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  skeletonImage: {
    width: 78,
    height: 96,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.skeleton,
  },
  skeletonCopy: { flex: 1, gap: spacing.sm },
  skeletonLineMedium: { width: "70%", height: 14, borderRadius: 7, backgroundColor: colors.skeletonStrong },
  skeletonLineWide: { width: "90%", height: 14, borderRadius: 7, backgroundColor: colors.skeletonStrong },
  skeletonLineShort: { width: "45%", height: 14, borderRadius: 7, backgroundColor: colors.skeletonStrong },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  loadingText: { color: colors.muted, fontSize: 14 },
});
