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
  /** Text fields and wells inside cards. */
  field: string;
  /** Thin separators between rows. */
  divider: string;
  disabled: string;
  /** Background of the bottom navigation bar. */
  tabBar: string;
  /** Bright accent for key figures and icons that need to glow. */
  luminous: string;
  /** Accent for text over cards (links, prices, chip labels): luminous in dark, the primary blue in light. */
  accentText: string;
  info: string;
};

export const lightColors: ColorTokens = {
  background: "#F0F4FF",
  surface: "#E5ECFA",
  surfaceElevated: "#FFFFFF",
  field: "#E8EEFC",
  border: "#C5D5F3",
  divider: "#D2DDF0",
  text: "#080F20",
  muted: "#52627E",
  disabled: "#8996AD",
  primary: "#0055F5",
  primaryDark: "#0049E8",
  onPrimary: "#FFFFFF",
  luminous: "#1677FF",
  accentText: "#0055F5",
  accent: "#0055F5",
  focus: "#0055F5",
  navy: "#101F59",
  navyMid: "#172B6A",
  navyHighlight: "#23428C",
  indigo: "#4F46E5",
  indigoLight: "#37399A",
  blueBackground: "#D8E5FF",
  indigoBackground: "#E6E8FF",
  success: "#147839",
  successBackground: "#DFF3E6",
  tealBackground: "#DDF1F6",
  warning: "#A94E08",
  warningBackground: "#FCEFD4",
  danger: "#CA2323",
  dangerBackground: "#FBE4E5",
  info: "#1D4ED8",
  skeleton: "#DCE5F7",
  skeletonStrong: "#C5D5F3",
  imageSurface: "#F4F6FA",
  headerBackground: "#E1E9FC",
  headerText: "#080F20",
  headerMuted: "#3F4F6B",
  headerButton: "#FFFFFFCC",
  headerArc: "#6B8DF2",
  headerGlow: "#A5C4FF",
  screenBackground: "#F0F4FF",
  tabBar: "#EAF0FC",
};

export const darkColors: ColorTokens = {
  background: "#050A14",
  surface: "#0C1424",
  surfaceElevated: "#111D32",
  field: "#0B1220",
  border: "#243653",
  divider: "#1B2940",
  text: "#F5F7FF",
  muted: "#A4B3CB",
  disabled: "#64748B",
  primary: "#1464F4",
  primaryDark: "#0755E9",
  onPrimary: "#FFFFFF",
  luminous: "#00A8FF",
  accentText: "#00A8FF",
  accent: "#00A8FF",
  focus: "#1464F4",
  navy: "#070D1B",
  navyMid: "#0C1424",
  navyHighlight: "#111D32",
  indigo: "#818CF8",
  indigoLight: "#33336B",
  blueBackground: "#142748",
  indigoBackground: "#1A1F4D",
  success: "#22C55E",
  successBackground: "#0E2A22",
  tealBackground: "#0C2A33",
  warning: "#FBBF24",
  warningBackground: "#2B2210",
  danger: "#FF525F",
  dangerBackground: "#2D1420",
  info: "#38BDF8",
  skeleton: "#0F1A30",
  skeletonStrong: "#1B2940",
  imageSurface: "#E9EDF4",
  headerBackground: "#070D1B",
  headerText: "#F5F7FF",
  headerMuted: "#E3EAF8",
  headerButton: "#FFFFFF1F",
  headerArc: "#2F7BFF",
  headerGlow: "#2563EB",
  screenBackground: "#050A14",
  tabBar: "#090F1D",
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

/** Gradients from the design system document, three stops each, to draw with SVG (see GradientBackground). */
export type Gradients = {
  header: [string, string, string];
  button: [string, string, string];
  featuredCard: [string, string, string];
};

export const lightGradients: Gradients = {
  header: ["#F0F4FF", "#DFE9FF", "#B7CEFA"],
  button: ["#0049E8", "#0055F5", "#246BFD"],
  featuredCard: ["#EDF3FF", "#DCE7FD", "#C3D6FC"],
};

export const darkGradients: Gradients = {
  header: ["#050A14", "#0A1B3D", "#1648A8"],
  button: ["#0755E9", "#1464F4", "#1685FF"],
  featuredCard: ["#0C1424", "#10234A", "#12366C"],
};
