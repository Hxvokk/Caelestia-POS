import { Stack } from "expo-router";
import { useColors } from "../../shared/config/ThemeProvider";

export default function AuthenticatedLayout() {
  const colors = useColors();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}
