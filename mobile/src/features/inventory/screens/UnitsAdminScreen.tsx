import { useCallback, useMemo, useState } from "react";
import { Text } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { getApiErrorMessage } from "../../../shared/api/client";
import { getLaptopModels, getLaptopUnits } from "../../../shared/api/inventoryApi";
import type { LaptopModel, LaptopUnit } from "../../../shared/api/types";
import { useColors } from "../../../shared/config/ThemeProvider";
import {
  AdminChip,
  AdminGuard,
  AdminListHeader,
  AdminListRow,
  AdminLoading,
  AdminPage,
  AdminPrimaryButton,
  AdminState,
} from "../components/AdminAccess";
import { AdminBrandChips, AdminSearchBox } from "../components/AdminListFilters";

type StatusFilter = "disponible" | "vendida" | "todas";

const STATUS_LABELS: Record<StatusFilter, string> = {
  disponible: "Disponibles",
  vendida: "Vendidas",
  todas: "Todas",
};
const STATUS_BY_LABEL = new Map(Object.entries(STATUS_LABELS).map(([value, label]) => [label, value as StatusFilter]));

function memoryText(model: LaptopModel): string {
  if (model.ramGb !== null) return `RAM: ${model.ramGb} GB`;
  if (model.unifiedMemoryGb !== null) return `Memoria: ${model.unifiedMemoryGb} GB`;
  return "Memoria no especificada";
}

export function UnitsAdminScreen() {
  const colors = useColors();
  const { status, created } = useLocalSearchParams<{ status?: string; created?: string }>();
  // Available units are what an administrator manages, so that is the default; the dashboard can open "vendida".
  const initialStatus: StatusFilter = status === "vendida" ? "vendida" : "disponible";
  const [statusChoice, setStatusChoice] = useState<StatusFilter | null>(null);
  const statusFilter = statusChoice ?? initialStatus;
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState<string | null>(null);
  const [units, setUnits] = useState<LaptopUnit[]>([]);
  const [modelsById, setModelsById] = useState<Map<number, LaptopModel>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);

  const loadUnits = useCallback(async () => {
    setIsLoading(true);
    try {
      const [nextUnits, models] = await Promise.all([getLaptopUnits(), getLaptopModels()]);
      setUnits(nextUnits);
      setModelsById(new Map(models.map((model) => [model.id, model])));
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
      void loadUnits();
    }, [loadUnits]),
  );

  const brandNames = useMemo(
    () => [...new Set(units.map((unit) => unit.brandName))].sort((a, b) => a.localeCompare(b, "es")),
    [units],
  );
  const visibleUnits = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    return units.filter((unit) => {
      if (statusFilter !== "todas" && unit.status !== statusFilter) return false;
      if (brandFilter !== null && unit.brandName !== brandFilter) return false;
      if (!query) return true;
      return `${unit.serialNumber} ${unit.brandName} ${unit.modelName}`.toLocaleLowerCase("es-MX").includes(query);
    });
  }, [units, statusFilter, brandFilter, search]);

  const openNew = () => router.push("/admin/units/new");

  const renderBody = () => {
    if (isLoading && !hasLoaded) {
      return (
        <AdminLoading description="Espera un momento mientras obtenemos la información." title="Cargando unidades…" />
      );
    }
    if (error && units.length === 0) {
      return (
        <AdminState
          badge="alert"
          description={`${error} Por favor, inténtalo de nuevo.`}
          title="Ocurrió un error"
          tone="error"
        >
          <AdminPrimaryButton icon="refresh" label="Reintentar" onPress={() => void loadUnits()} />
        </AdminState>
      );
    }
    if (units.length === 0) {
      return (
        <AdminState
          badge="search"
          description="Aún no hay unidades registradas. Puedes crear una nueva para comenzar."
          title="No hay unidades"
        >
          <AdminPrimaryButton icon="add" label="Nueva unidad" onPress={openNew} />
        </AdminState>
      );
    }
    return (
      <>
        <AdminListHeader actionLabel="Nueva unidad" onAction={openNew} title={`Unidades (${visibleUnits.length})`} />
        <AdminSearchBox
          accessibilityLabel="Buscar unidad"
          onChangeText={setSearch}
          placeholder="Buscar por serie, modelo o marca"
          value={search}
        />
        <AdminBrandChips
          allLabel={STATUS_LABELS.todas}
          onSelect={(label) => setStatusChoice((label && STATUS_BY_LABEL.get(label)) || "todas")}
          options={[STATUS_LABELS.disponible, STATUS_LABELS.vendida]}
          selected={STATUS_LABELS[statusFilter] === STATUS_LABELS.todas ? null : STATUS_LABELS[statusFilter]}
        />
        <AdminBrandChips allLabel="Todas las marcas" onSelect={setBrandFilter} options={brandNames} selected={brandFilter} />
        {created && Number(created) > 0 ? (
          <Text accessibilityLiveRegion="polite" style={{ color: colors.success, fontSize: 13, lineHeight: 19 }}>
            Se registraron {created} {Number(created) === 1 ? "unidad" : "unidades"}.
          </Text>
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {error}
          </Text>
        ) : null}
        {visibleUnits.length === 0 ? (
          <Text style={{ color: colors.muted, textAlign: "center" }}>
            No hay unidades que coincidan con la búsqueda.
          </Text>
        ) : null}
        {visibleUnits.map((unit) => {
          const model = modelsById.get(unit.modelId);
          return (
            <AdminListRow
              key={unit.id}
              badge={
                <AdminChip
                  label={unit.status === "disponible" ? "Disponible" : "Vendida"}
                  tone={unit.status === "disponible" ? "success" : "danger"}
                />
              }
              eyebrow={unit.brandName}
              icon="cube-outline"
              imageUrl={model?.imageUrl}
              monospaceTitle
              largeImage
              onPress={
                unit.status === "disponible"
                  ? () =>
                      router.push({ pathname: "/admin/units/[id]/edit", params: { id: String(unit.id) } })
                  : undefined
              }
              specs={
                model
                  ? [
                      { icon: "hardware-chip-outline", text: model.processorOrChip },
                      { icon: "albums-outline", text: memoryText(model) },
                      { icon: "server-outline", text: `${model.storageGb} GB ${model.storageType}` },
                    ]
                  : undefined
              }
              subtitle={`Modelo: ${unit.modelName}`}
              title={unit.serialNumber}
            />
          );
        })}
      </>
    );
  };

  const showList = hasLoaded && units.length > 0;

  return (
    <AdminGuard>
      <AdminPage scroll={showList} title="Unidades">
        {renderBody()}
      </AdminPage>
    </AdminGuard>
  );
}
