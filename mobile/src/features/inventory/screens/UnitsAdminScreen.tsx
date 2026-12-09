import { useCallback, useState } from "react";
import { Text } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { getApiErrorMessage } from "../../../shared/api/client";
import { getLaptopModels, getLaptopUnits } from "../../../shared/api/inventoryApi";
import type { LaptopUnit } from "../../../shared/api/types";
import { useColors } from "../../../shared/config/ThemeProvider";
import {
  AdminChip,
  AdminGuard,
  AdminListHeader,
  AdminListRow,
  AdminLoading,
  AdminPage,
  AdminPrimaryButton,
  AdminSecondaryButton,
  AdminState,
} from "../components/AdminAccess";
import { formatModelSpecs } from "../utils/modelSpecs";

export function UnitsAdminScreen() {
  const colors = useColors();
  const { status, created } = useLocalSearchParams<{ status?: string; created?: string }>();
  const unitStatus = status === "vendida" || status === "disponible" ? status : undefined;
  const [units, setUnits] = useState<LaptopUnit[]>([]);
  const [specsByModel, setSpecsByModel] = useState<Map<number, string>>(new Map());
  const [imageByModel, setImageByModel] = useState<Map<number, string | null>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);

  const loadUnits = useCallback(async () => {
    setIsLoading(true);
    try {
      const [nextUnits, models] = await Promise.all([
        getLaptopUnits({ status: unitStatus }),
        getLaptopModels(),
      ]);
      setUnits(nextUnits);
      setSpecsByModel(new Map(models.map((model) => [model.id, formatModelSpecs(model)])));
      setImageByModel(new Map(models.map((model) => [model.id, model.imageUrl])));
      setError(null);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setIsLoading(false);
      setHasLoaded(true);
    }
  }, [unitStatus]);

  useFocusEffect(
    useCallback(() => {
      void loadUnits();
    }, [loadUnits]),
  );

  const openNew = () => router.push("/admin/units/new");
  const canCreate = unitStatus !== "vendida";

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
          description={
            unitStatus
              ? "No hay unidades con este estado."
              : "Aún no hay unidades registradas. Puedes crear una nueva para comenzar."
          }
          title="No hay unidades"
        >
          {canCreate ? <AdminPrimaryButton icon="add" label="Nueva unidad" onPress={openNew} /> : null}
          {unitStatus ? (
            <AdminSecondaryButton label="Ver todas las unidades" onPress={() => router.replace("/admin/units")} />
          ) : null}
        </AdminState>
      );
    }
    return (
      <>
        <AdminListHeader
          actionLabel={canCreate ? "Nueva unidad" : undefined}
          onAction={canCreate ? openNew : undefined}
          title={`${unitStatus ? (unitStatus === "vendida" ? "Vendidas" : "Disponibles") : "Unidades"} (${units.length})`}
        />
        {unitStatus ? (
          <AdminSecondaryButton label="Ver todas las unidades" onPress={() => router.replace("/admin/units")} />
        ) : null}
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
        {units.map((unit) => (
          <AdminListRow
            key={unit.id}
            badge={
              <AdminChip
                label={unit.status === "disponible" ? "Disponible" : "Vendida"}
                tone={unit.status === "disponible" ? "success" : "danger"}
              />
            }
            icon="cube-outline"
            imageUrl={imageByModel.get(unit.modelId)}
            onPress={
              unit.status === "disponible"
                ? () =>
                    router.push({ pathname: "/admin/units/[id]/edit", params: { id: String(unit.id) } })
                : undefined
            }
            subtitle={`Modelo: ${unit.brandName} ${unit.modelName}${specsByModel.get(unit.modelId) ? `\n${specsByModel.get(unit.modelId)}` : ""}`}
            title={unit.serialNumber}
          />
        ))}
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
