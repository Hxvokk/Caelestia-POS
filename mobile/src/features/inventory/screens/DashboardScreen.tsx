import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { getApiErrorMessage } from "../../../shared/api/client";
import { getDashboardMetrics } from "../../../shared/api/inventoryApi";
import type { DashboardMetrics } from "../../../shared/api/inventoryApi";
import { spacing } from "../../../shared/config/theme";
import { useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import {
  HomeActionCard,
  HomeErrorState,
  HomeFrame,
  HomeCompactMetric,
  HomeHeroMetric,
  HomeRowMetric,
  HomeSectionTitle,
  HomeSkeleton,
} from "../components/HomeDashboardUI";
import {
  AdminGuard,
  AdminHelperText,
  AdminPage,
  AdminSecondaryButton,
} from "../components/AdminAccess";
import { formatPrice } from "../../sales/utils/formatPrice";
import { SurfaceCard } from "../../../shared/ui/SurfaceCard";

type MetricCardProps = {
  title: string;
  value: string;
  description: string;
  actionLabel?: string;
  onPress?: () => void;
};

function MetricCard({
  title,
  value,
  description,
  actionLabel,
  onPress,
}: MetricCardProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricTitle}>{title}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricDescription}>{description}</Text>
      {actionLabel && onPress ? (
        <Pressable accessibilityRole="button" onPress={onPress} style={styles.metricAction}>
          <Text style={styles.metricActionText}>{actionLabel} ›</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function DashboardScreen({ asHome = false }: { asHome?: boolean } = {}) {
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadMetrics = useCallback(async () => {
    setIsLoading(true);
    try {
      setMetrics(await getDashboardMetrics());
      setError(null);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadMetrics();
    }, [loadMetrics]),
  );

  if (asHome) {
    return (
      <AdminGuard>
        <HomeFrame promoState="hidden" scrollEnabled={false}>
          {metrics ? (
            <>
              <SurfaceCard style={styles.summaryCard}>
                <HomeSectionTitle icon="stats-chart">Resumen del negocio</HomeSectionTitle>
                <HomeHeroMetric
                  description="Ventas completadas"
                  format={(current) => formatPrice(current)}
                  icon="cart-outline"
                  onPress={() => router.push("/sales")}
                  title="Ventas acumuladas"
                  value={metrics.completedSalesTotal}
                />
              </SurfaceCard>
              <View style={styles.metricRow}>
                <HomeCompactMetric
                  icon="bag-check-outline"
                  label="Vendidos"
                  onPress={() => router.push({ pathname: "/admin/units", params: { status: "vendida" } })}
                  tone="info"
                  value={metrics.soldUnits}
                />
                <HomeCompactMetric
                  icon="laptop-outline"
                  label="Disponibles"
                  onPress={() => router.push({ pathname: "/admin/units", params: { status: "disponible" } })}
                  tone="success"
                  value={metrics.availableUnits}
                />
              </View>
              <HomeRowMetric
                icon="layers-outline"
                label="Modelos registrados"
                onPress={() => router.push("/admin/models")}
                value={metrics.registeredModels}
              />
              <HomeActionCard
                icon="settings-outline"
                title="Administración"
                description="Gestiona marcas, modelos, unidades y vendedores"
                onPress={() => router.push("/admin")}
                style={width < 600 ? undefined : styles.adminAction}
              />
            </>
          ) : isLoading ? (
            <HomeSkeleton>
              <HomeSectionTitle>Resumen del negocio</HomeSectionTitle>
            </HomeSkeleton>
          ) : (
            <HomeErrorState
              message={error ?? "Ocurrió un error al obtener el resumen del negocio."}
              onRetry={() => void loadMetrics()}
            />
          )}
        </HomeFrame>
      </AdminGuard>
    );
  }

  return (
    <AdminGuard>
      <AdminPage title="Dashboard">
        <AdminHelperText>
          Resumen de ventas completadas e inventario actual.
        </AdminHelperText>
        {error ? (
          <View style={styles.errorCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
            <AdminSecondaryButton label="Reintentar" onPress={() => void loadMetrics()} />
          </View>
        ) : null}
        {isLoading && !metrics ? <AdminHelperText>Cargando métricas…</AdminHelperText> : null}
        {metrics ? (
          <View style={styles.metrics}>
            <MetricCard
              title="Ventas acumuladas"
              value={formatPrice(metrics.completedSalesTotal)}
              description="Suma de ventas completadas"
              actionLabel="Ver historial"
              onPress={() => router.push("/sales")}
            />
            <MetricCard
              title="Unidades vendidas"
              value={String(metrics.soldUnits)}
              description="Equipos con estado vendido"
              actionLabel="Ver unidades vendidas"
              onPress={() =>
                router.push({ pathname: "/admin/units", params: { status: "vendida" } })
              }
            />
            <MetricCard
              title="Unidades disponibles"
              value={String(metrics.availableUnits)}
              description="Equipos disponibles para venta"
              actionLabel="Ver unidades disponibles"
              onPress={() =>
                router.push({ pathname: "/admin/units", params: { status: "disponible" } })
              }
            />
            <MetricCard
              title="Modelos registrados"
              value={String(metrics.registeredModels)}
              description="Configuraciones en el catálogo"
              actionLabel="Ver modelos"
              onPress={() => router.push("/admin/models")}
            />
          </View>
        ) : null}
      </AdminPage>
    </AdminGuard>
  );
}

const createStyles = (colors: ColorTokens) => StyleSheet.create({
  metrics: { gap: spacing.md },
  metricRow: { flexDirection: "row", gap: spacing.md },
  summaryCard: { gap: spacing.md, padding: spacing.md },
  adminAction: { marginTop: spacing.sm },
  metricCard: {
    gap: spacing.xs,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  metricTitle: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  metricValue: { color: colors.text, fontSize: 23, fontWeight: "800" },
  metricDescription: { color: colors.muted, fontSize: 12 },
  metricAction: { alignSelf: "flex-start", paddingVertical: spacing.sm },
  metricActionText: { color: colors.accentText, fontSize: 13, fontWeight: "700" },
  errorCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 10,
    backgroundColor: colors.dangerBackground,
  },
  errorText: { color: colors.danger, fontSize: 13 },
});
