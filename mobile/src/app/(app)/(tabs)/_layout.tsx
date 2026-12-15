import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors, useThemePreference } from "../../../shared/config/ThemeProvider";

export default function MainTabsLayout() {
  const colors = useColors();
  const { scheme } = useThemePreference();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
        // Like the approved references: in the light theme a soft capsule sits behind the active item; in the
        // dark theme there is no background and only its icon and label are painted blue.
        tabBarActiveBackgroundColor: scheme === "light" ? colors.blueBackground : "transparent",
        // The active background is painted by an inner square view; clipping the rounded outer item makes it a capsule.
        tabBarItemStyle: { marginHorizontal: 4, marginVertical: 4, borderRadius: 16, overflow: "hidden" },
        tabBarStyle: {
          height: 68 + insets.bottom,
          backgroundColor: colors.tabBar,
          borderTopColor: colors.divider,
          borderTopWidth: 1,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Inicio",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={22}
              color={focused ? colors.accentText : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: "Catálogo",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "laptop" : "laptop-outline"}
              size={22}
              color={focused ? colors.accentText : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="sales"
        options={{
          title: "Ventas",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "receipt" : "receipt-outline"}
              size={22}
              color={focused ? colors.accentText : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="advisor"
        options={{
          title: "Asesor",
          tabBarHideOnKeyboard: true,
          // Reserve tab-bar space as soon as it returns, rather than sliding over the composer.
          tabBarVisibilityAnimationConfig: { show: { animation: "timing", config: { duration: 0 } } },
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "sparkles" : "sparkles-outline"}
              size={22}
              color={focused ? colors.accentText : colors.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              size={22}
              color={focused ? colors.accentText : colors.muted}
            />
          ),
        }}
      />
    </Tabs>
  );
}
