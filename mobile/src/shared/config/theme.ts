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
  screenBackground: string;
};

export const lightColors: ColorTokens = {
  background: "#F6F8FF",
  surface: "#FFFFFF",
  text: "#0F1A3A",
  muted: "#5A6B8F",
  primary: "#174BD8",
  primaryDark: "#101F59",
  onPrimary: "#FFFFFF",
  navy: "#101F59",
  navyMid: "#172B6A",
  navyHighlight: "#23428C",
  indigo: "#282579",
  indigoLight: "#37399A",
  accent: "#65B8FF",
  border: "#D6E2FA",
  blueBackground: "#E3EBFF",
  indigoBackground: "#ECEBFF",
  success: "#18794E",
  successBackground: "#EAF7EF",
  tealBackground: "#E7F7F6",
  warning: "#8A5A00",
  warningBackground: "#FFF5D8",
  danger: "#B42318",
  dangerBackground: "#FFF0EF",
  skeleton: "#E2E9F8",
  skeletonStrong: "#BFCBE8",
  surfaceElevated: "#F5F8FF",
  imageSurface: "#F4F6FA",
  focus: "#174BD8",
  headerBackground: "#EEF3FF",
  headerText: "#0F1A3A",
  headerMuted: "#4A5B80",
  headerButton: "#FFFFFFCC",
  headerArc: "#6B8DF2",
  headerGlow: "#A9C4FF",
  screenBackground: "#EEF3FF",
};

export const darkColors: ColorTokens = {
  background: "#050A1C",
  surface: "#0D1736",
  text: "#F3F6FF",
  muted: "#9FB0D6",
  primary: "#3F7DFF",
  primaryDark: "#8DB4FF",
  onPrimary: "#FFFFFF",
  navy: "#070D26",
  navyMid: "#0D1736",
  navyHighlight: "#12204A",
  indigo: "#B4B7FF",
  indigoLight: "#33336B",
  accent: "#7FB6FF",
  border: "#1E2F63",
  blueBackground: "#10204F",
  indigoBackground: "#1A2060",
  success: "#3DD68C",
  successBackground: "#0C2B2A",
  tealBackground: "#0F2B3A",
  warning: "#E6B34A",
  warningBackground: "#2A2110",
  danger: "#FF6B6B",
  dangerBackground: "#35151F",
  skeleton: "#13204A",
  skeletonStrong: "#1B2C5E",
  surfaceElevated: "#12204A",
  imageSurface: "#E9EDF4",
  focus: "#3F7DFF",
  headerBackground: "#070D26",
  headerText: "#FFFFFF",
  headerMuted: "#E7ECF7",
  headerButton: "#FFFFFF24",
  headerArc: "#60A5FA",
  headerGlow: "#2F5BD8",
  screenBackground: "#070D26",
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
