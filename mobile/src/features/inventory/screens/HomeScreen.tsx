import { router } from "expo-router";
import {
  HomeActionCard,
  HomeErrorState,
  HomeFrame,
  HomeSectionTitle,
  HomeSkeleton,
} from "../components/HomeDashboardUI";
import { DashboardScreen } from "./DashboardScreen";
import { useAdministratorAccess } from "../hooks/useAdministratorAccess";

export function HomeScreen() {
  const { error, isAdministrator, isChecking, retry } = useAdministratorAccess();

  if (isAdministrator) {
    return <DashboardScreen asHome />;
  }

  if (isChecking && !error) {
    return (
      <HomeFrame promoState="hidden">
        <HomeSkeleton>
          <HomeSectionTitle>Cargando tu cuenta…</HomeSectionTitle>
        </HomeSkeleton>
      </HomeFrame>
    );
  }

  return (
    <HomeFrame>
      {error ? (
        <HomeErrorState message={error} onRetry={() => void retry()} />
      ) : (
        <>
          <HomeSectionTitle>Acciones del día</HomeSectionTitle>
          <HomeActionCard
            icon="cart-outline"
            title="Nueva venta"
            description="Inicia una venta de laptops"
            onPress={() => router.push("/inventory")}
          />
        </>
      )}
    </HomeFrame>
  );
}
