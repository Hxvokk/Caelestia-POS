import { useCallback, useMemo, useState } from "react";
import { Text } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { getApiErrorMessage } from "../../../shared/api/client";
import { getLaptopModels, getLaptopUnits } from "../../../shared/api/inventoryApi";
import type { LaptopModel } from "../../../shared/api/types";
import { useColors } from "../../../shared/config/ThemeProvider";
import { AdminBrandChips, AdminSearchBox } from "../components/AdminListFilters";
import {
  AdminGuard,
  AdminListHeader,
  AdminListRow,
  AdminLoading,
  AdminPage,
  AdminPrimaryButton,
  AdminState,
  AdminStatsBox,
} from "../components/AdminAccess";

export function ModelsAdminScreen() {
  const colors = useColors();
  const [models, setModels] = useState<LaptopModel[]>([]);
  const [unitCounts, setUnitCounts] = useState<Map<number, { available: number; sold: number }>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState<string | null>(null);

  const brandNames = useMemo(
    () => [...new Set(models.map((model) => model.brandName))].sort((a, b) => a.localeCompare(b, "es")),
    [models],
  );
  const visibleModels = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    return models.filter((model) => {
      if (brandFilter !== null && model.brandName !== brandFilter) return false;
      if (!query) return true;
      return `${model.brandName} ${model.name} ${model.sku ?? ""} ${model.processorOrChip}`
        .toLocaleLowerCase("es-MX")
        .includes(query);
    });
  }, [models, search, brandFilter]);

  const loadModels = useCallback(async () => {
    setIsLoading(true);
    try {
      const [nextModels, units] = await Promise.all([getLaptopModels(), getLaptopUnits()]);
      const counts = new Map<number, { available: number; sold: number }>();
      for (const unit of units) {
        const current = counts.get(unit.modelId) ?? { available: 0, sold: 0 };
        if (unit.status === "disponible") current.available += 1;
        else current.sold += 1;
        counts.set(unit.modelId, current);
      }
      setModels(nextModels);
      setUnitCounts(counts);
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
      void loadModels();
    }, [loadModels]),
  );

  const openNew = () => router.push("/admin/models/new");

  const renderBody = () => {
    if (isLoading && !hasLoaded) {
      return (
        <AdminLoading description="Espera un momento mientras obtenemos la información." title="Cargando modelos…" />
      );
    }
    if (error && models.length === 0) {
      return (
        <AdminState
          badge="alert"
          description={`${error} Por favor, inténtalo de nuevo.`}
          title="Ocurrió un error"
          tone="error"
        >
          <AdminPrimaryButton icon="refresh" label="Reintentar" onPress={() => void loadModels()} />
        </AdminState>
      );
    }
    if (models.length === 0) {
      return (
        <AdminState
          badge="search"
          description="Aún no hay modelos registrados. Puedes crear uno nuevo para comenzar."
          title="No hay modelos"
        >
          <AdminPrimaryButton icon="add" label="Nuevo modelo" onPress={openNew} />
        </AdminState>
      );
    }
    return (
      <>
        <AdminListHeader actionLabel="Nuevo modelo" onAction={openNew} title={`Modelos (${visibleModels.length})`} />
        <AdminSearchBox
          accessibilityLabel="Buscar modelo"
          onChangeText={setSearch}
          placeholder="Buscar por modelo, marca o SKU"
          value={search}
        />
        <AdminBrandChips onSelect={setBrandFilter} options={brandNames} selected={brandFilter} />
        {error ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {error}
          </Text>
        ) : null}
        {visibleModels.length === 0 ? (
          <Text style={{ color: colors.muted, textAlign: "center" }}>
            No hay modelos que coincidan con la búsqueda.
          </Text>
        ) : null}
        {visibleModels.map((model) => (
          <AdminListRow
            key={model.id}
            badge={
              <AdminStatsBox
                stats={[
                  { label: "Stock actual", value: String(unitCounts.get(model.id)?.available ?? 0) },
                  { label: "Vendidas", value: String(unitCounts.get(model.id)?.sold ?? 0) },
                ]}
              />
            }
            eyebrow={model.brandName}
            icon="laptop-outline"
            imageUrl={model.imageUrl}
            largeImage
            onPress={() =>
              router.push({ pathname: "/admin/models/[id]/edit", params: { id: String(model.id) } })
            }
            specs={[
              { icon: "hardware-chip-outline", text: model.processorOrChip },
              {
                icon: "albums-outline",
                text:
                  model.ramGb !== null
                    ? `RAM: ${model.ramGb} GB`
                    : model.unifiedMemoryGb !== null
                      ? `Memoria: ${model.unifiedMemoryGb} GB`
                      : "Memoria no especificada",
              },
              { icon: "server-outline", text: `${model.storageGb} GB ${model.storageType}` },
            ]}
            title={model.name}
          />
        ))}
      </>
    );
  };

  const showList = hasLoaded && models.length > 0;

  return (
    <AdminGuard>
      <AdminPage scroll={showList} title="Modelos">
        {renderBody()}
      </AdminPage>
    </AdminGuard>
  );
}
