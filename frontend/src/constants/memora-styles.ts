import { Platform, StyleSheet } from "react-native";

export const BUTTON_PADDING_VERTICAL = 16;

// Misma paleta y estilos base que la pantalla del huésped (src/app/user/index.tsx)
export const COLORS = {
  background: "#F8F8F8",
  text: "#4A2D28",
  accent: "#BA0071",
  accentSoft: "#FDF2F8",
  card: "#FFFFFF",
  border: "#E8DED8",
  mutedText: "#5E433E",
  lightGray: "#F0ECE9",
  danger: "#C62828",
  dangerSoft: "#FFEBEE",
  success: "#2E7D32",
  successSoft: "#E8F5E9",
  warning: "#8A4F00",
  warningSoft: "#FFF8E1",
};

export const base = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  pressed: {
    opacity: 0.78,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  center: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.mutedText,
    fontSize: 14,
    fontFamily: "AtkinsonHyperlegible_400Regular",
  },

  // Barra superior
  topBar: {
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  topBarInner: {
    width: "100%",
    maxWidth: 1280,
    alignSelf: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    rowGap: 8,
  },
  // Botones de la barra superior: pasan a otra línea si no caben (móvil)
  topBarActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  // En móvil, los botones de acción ocupan todo el ancho para pulsarlos mejor
  phoneFullWidth: {
    flexGrow: 1,
    flexBasis: "100%",
  },
  brand: {
    fontSize: 20,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.accent,
    letterSpacing: 3,
  },
  roomBadge: {
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: COLORS.lightGray,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: BUTTON_PADDING_VERTICAL,
    borderRadius: 8,
  },
  logoutText: {
    color: COLORS.text,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    fontSize: 13,
  },

  // Página
  scrollContent: {
    paddingHorizontal: 10,
    paddingVertical: 14,
  },
  pageContainer: {
    width: "100%",
    maxWidth: 1280,
    alignSelf: "center",
  },
  introSection: {
    marginBottom: 12,
  },
  pageTitle: {
    fontSize: 22,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
    marginBottom: 4,
  },
  pageSubtitle: {
    fontSize: 14,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
    marginBottom: 8,
  },

  // Distribución en dos columnas en portátil (como la pantalla del huésped)
  desktopLayout: {
    width: "100%",
    gap: 20,
  },
  desktopLayoutWide: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 32,
  },
  desktopLeftCol: {
    flex: 1.5,
  },
  desktopRightCol: {
    flex: 1,
  },

  // Banners
  errorBanner: {
    backgroundColor: COLORS.dangerSoft,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.danger,
    borderRadius: 10,
    padding: 14,
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  errorBannerText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_400Regular",
  },
  retryBtn: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 12,
    paddingVertical: BUTTON_PADDING_VERTICAL,
    borderRadius: 6,
  },
  retryText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: "AtkinsonHyperlegible_700Bold",
  },
  successBanner: {
    backgroundColor: COLORS.successSoft,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.success,
    borderRadius: 10,
    padding: 14,
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  successBannerText: {
    flex: 1,
    color: COLORS.success,
    fontSize: 14,
    fontFamily: "AtkinsonHyperlegible_700Bold",
  },

  // Estados vacíos y de carga
  loadingCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 40,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
    textAlign: "center",
    lineHeight: 19,
  },

  // Tarjetas (mismo estilo que las tarjetas de objeto del huésped)
  grid: {
    gap: 10,
  },
  gridWide: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
    gap: 8,
  },
  cardGrid: {
    width: "49%",
    marginBottom: 0,
  },
  cardDivider: {
    height: 1,
    backgroundColor: COLORS.lightGray,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  cardTitleWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  cardTitle: {
    fontSize: 17,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoTextWrap: {
    flex: 1,
    gap: 2,
  },
  infoLabel: {
    fontSize: 11,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.mutedText,
    letterSpacing: 0.5,
  },
  infoName: {
    fontSize: 17,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  infoDesc: {
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
  },
  motivoText: {
    fontSize: 14,
    fontFamily: "AtkinsonHyperlegible_400Regular_Italic",
    color: COLORS.mutedText,
  },
  tag: {
    backgroundColor: COLORS.lightGray,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 12,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.mutedText,
  },

  // Insignias de estado (en sitio / fuera de sitio / sin verificar)
  estadoBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    flexShrink: 0,
    backgroundColor: COLORS.lightGray,
    paddingHorizontal: 11,
    paddingVertical: 1,
    borderRadius: 999,
  },
  estadoBadgeSuccess: {
    backgroundColor: COLORS.successSoft,
  },
  estadoBadgeDanger: {
    backgroundColor: COLORS.dangerSoft,
  },
  estadoBadgeText: {
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  estadoBadgeTextSuccess: {
    color: COLORS.success,
  },
  estadoBadgeTextDanger: {
    color: COLORS.danger,
  },

  // Botones
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  darkBtn: {
    flex: 1,
    backgroundColor: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  darkBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
  },
  accentBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 15,
    paddingVertical: 4,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 40,
  },
  accentBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "AtkinsonHyperlegible_700Bold",
  },
  lightBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.lightGray,
  },
  lightBtnText: {
    fontSize: 12,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },

  // Chips (filtros / motivos)
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.text,
    borderColor: COLORS.text,
  },
  chipText: {
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  chipTextActive: {
    color: "#FFFFFF",
  },

  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "web" ? 10 : 8,
    fontSize: 14,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
    backgroundColor: "#FAFAFA",
  },

  // Modal (igual que el selector de localización del huésped)
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    width: "100%",
    maxWidth: 520,
    maxHeight: "88%",
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  modalSubtitle: {
    fontSize: 14,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.mutedText,
    marginTop: 2,
  },
  modalCloseBtn: {
    backgroundColor: COLORS.lightGray,
    paddingHorizontal: 12,
    paddingVertical: BUTTON_PADDING_VERTICAL,
    borderRadius: 8,
  },
  modalCloseText: {
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  modalLocItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    backgroundColor: "#FAFAFA",
  },
  modalLocItemSelected: {
    borderColor: COLORS.text,
    backgroundColor: COLORS.lightGray,
  },
  modalLocName: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  modalLocDesc: {
    fontSize: 12,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
  },
  selectedCheck: {
    fontSize: 12,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.accent,
  },
  selectArrow: {
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
});
