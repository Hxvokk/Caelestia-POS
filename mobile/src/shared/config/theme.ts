export type ColorTokens = {
  background: string;
  surface: string;
  text: string;
  muted: string;
  primary: string;
  primaryDark: string;
  onPrimary: string;
  navy: string;
  navyMid: string;
  navyHighlight: string;
  indigo: string;
  indigoLight: string;
  accent: string;
  border: string;
  blueBackground: string;
  indigoBackground: string;
  success: string;
  successBackground: string;
  tealBackground: string;
  warning: string;
  warningBackground: string;
  danger: string;
  dangerBackground: string;
  skeleton: string;
  skeletonStrong: string;
  surfaceElevated: string;
  imageSurface: string;
  focus: string;
  headerBackground: string;
  headerText: string;
  headerMuted: string;
  headerButton: string;
  headerArc: string;
  headerGlow: string;
};

export const lightColors: ColorTokens = {
  background: "#F1F4F9",
  surface: "#FFFFFF",
  text: "#111827",
  muted: "#61738B",
  primary: "#174BD8",
  primaryDark: "#101F59",
  onPrimary: "#FFFFFF",
  navy: "#101F59",
  navyMid: "#172B6A",
  navyHighlight: "#23428C",
  indigo: "#282579",
  indigoLight: "#37399A",
  accent: "#65B8FF",
  border: "#D9E2EC",
  blueBackground: "#EAF3FF",
  indigoBackground: "#F0EEFF",
  success: "#18794E",
  successBackground: "#EAF7EF",
  tealBackground: "#E7F7F6",
  warning: "#8A5A00",
  warningBackground: "#FFF5D8",
  danger: "#B42318",
  dangerBackground: "#FFF0EF",
  skeleton: "#E5EBF4",
  skeletonStrong: "#BECBE0",
  surfaceElevated: "#F5F7FB",
  imageSurface: "#F4F6FA",
  focus: "#174BD8",
  headerBackground: "#EAF0FF",
  headerText: "#111827",
  headerMuted: "#475569",
  headerButton: "#FFFFFFCC",
  headerArc: "#6B8DF2",
  headerGlow: "#A9C4FF",
};

export const darkColors: ColorTokens = {
  background: "#0A0A0C",
  surface: "#141417",
  text: "#F3F4F6",
  muted: "#9A9BA6",
  primary: "#3D7BF2",
  primaryDark: "#8DB4FF",
  onPrimary: "#FFFFFF",
  navy: "#0B0B0F",
  navyMid: "#13131A",
  navyHighlight: "#1C1C26",
  indigo: "#B4B7FF",
  indigoLight: "#33336B",
  accent: "#7FB6FF",
  border: "#26262D",
  blueBackground: "#181B26",
  indigoBackground: "#1A1826",
  success: "#3DD68C",
  successBackground: "#102418",
  tealBackground: "#10211F",
  warning: "#E6B34A",
  warningBackground: "#2A2110",
  danger: "#FF6B6B",
  dangerBackground: "#2D1617",
  skeleton: "#1B1B21",
  skeletonStrong: "#2A2A33",
  surfaceElevated: "#191E29",
  imageSurface: "#E9EDF4",
  focus: "#3D7BF2",
  headerBackground: "#0B0B0F",
  headerText: "#FFFFFF",
  headerMuted: "#E7ECF7",
  headerButton: "#FFFFFF24",
  headerArc: "#60A5FA",
  headerGlow: "#2F5BD8",
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

/** Soft elevation for cards: a faint blue shadow in light mode, none in dark mode (borders carry the depth). */
export function softShadow(colors: ColorTokens) {
  if (colors.background !== lightColors.background) return {};
  return {
    shadowColor: "#174BD8",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  };
}
