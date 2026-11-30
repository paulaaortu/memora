import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { CampoTexto } from "../components/campo-texto";
import { Redirect, useRouter } from "expo-router";
import { Image as ExpoImage } from "expo-image";
import { MaterialIcons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useResponsive } from "../hooks/use-responsive";

const LOGO_IMAGE = require("../../assets/images/logo.svg");
const ROOM_IMAGE = require("../../assets/images/habitacion.jpg");

const COLORS = {
  background: "#F5F3F0",
  text: "#4A2D28",
  accent: "#BA0071",
  card: "#FFFFFF",
  border: "#DDD5CE",
  mutedText: "#63504B",
  danger: "#C62828",
  rightPanel: "#3A2420", // marrón oscuro cálido
};

export default function LoginScreen() {
  const router = useRouter();
  const { session, isLoading, login, loginConCuenta } = useAuth();
  const { isPhone } = useResponsive();
  // 'reserva': número de reserva + correo · 'cuenta': correo + contraseña de su cuenta
  const [modo, setModo] = useState<"reserva" | "cuenta">("reserva");
  const [reservationNumber, setReservationNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { width } = useWindowDimensions();

  const isDesktop = Platform.OS === "web" && width >= 700;

  if (!isLoading && session) {
    return <Redirect href="/user" />;
  }

  const conCuenta = modo === "cuenta";

  const handleLogin = async () => {
    const cleanReserva = reservationNumber.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (conCuenta ? !cleanEmail || !password : !cleanReserva || !cleanEmail) {
      setError(
        conCuenta
          ? "Por favor, introduce tu correo electrónico y tu contraseña."
          : "Por favor, introduce tu número de reserva y tu correo electrónico.",
      );
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setError(
        "Introduce un formato de correo válido (ej: huesped@hotel.com).",
      );
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      if (conCuenta) {
        await loginConCuenta(cleanEmail, password);
      } else {
        await login(cleanReserva, cleanEmail);
      }
      router.replace("/user");
    } catch (err: any) {
      setError(
        err?.message || "No se pudo validar tu reserva. Inténtalo de nuevo.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnterSubmit = () => {
    if (!submitting) {
      handleLogin();
    }
  };

  const form = (
    <ScrollView
      style={s.leftScroll}
      contentContainerStyle={[
        s.leftContent,
        isDesktop && s.leftContentDesktop,
        isPhone && { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 20 },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Logo */}
      <View style={s.topBar}>
        <View style={s.logoRow}>
          <ExpoImage
            source={LOGO_IMAGE}
            style={s.logoImage}
            contentFit="contain"
            accessible={false}
          />
          <Text style={[s.logoText, isDesktop && s.logoTextDesktop]}>
            MEMORA
          </Text>
        </View>
      </View>

      {/* Contenido central */}
      <View style={s.centerContent}>
        {/* Cabecera */}
        <View style={s.headerArea}>
          <Text
            style={[s.heading, isDesktop && s.headingDesktop]}
            accessibilityRole="header"
          >
            {conCuenta
              ? "Inicia sesión\ncon tu cuenta"
              : "Accede a\ntu habitación"}
          </Text>
          <Text style={s.subheading}>
            {conCuenta
              ? "Introduce el correo y contraseña de tu cuenta para entrar en tu reserva."
              : "Introduce tu número de reserva y el correo asociado."}
          </Text>
        </View>

        {error ? (
          <View
            style={s.errorBox}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Text style={s.errorText}>{error}</Text>
          </View>
        ) : null}

        {conCuenta ? null : (
          <View style={s.fieldGroup}>
            <Text style={s.label}>Número de reserva *</Text>
            <CampoTexto
              style={s.input}
              value={reservationNumber}
              onChangeText={setReservationNumber}
              placeholder="Ej: R-2026-0040"
              placeholderTextColor={COLORS.mutedText}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={handleEnterSubmit}
              accessibilityLabel="Número de reserva"
            />
          </View>
        )}

        <View style={s.fieldGroup}>
          <Text style={s.label}>Correo electrónico *</Text>
          <CampoTexto
            style={s.input}
            value={email}
            onChangeText={setEmail}
            placeholder="ejemplo@hotel.com"
            placeholderTextColor={COLORS.mutedText}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={handleEnterSubmit}
            accessibilityLabel="Correo electrónico"
          />
        </View>

        {conCuenta ? (
          <View style={s.fieldGroup}>
            <Text style={s.label}>Contraseña *</Text>
            <CampoTexto
              style={s.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Tu contraseña"
              placeholderTextColor={COLORS.mutedText}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={handleEnterSubmit}
              accessibilityLabel="Contraseña"
            />
          </View>
        ) : null}

        <TouchableOpacity
          style={[s.button, submitting && s.buttonDisabled]}
          onPress={handleLogin}
          activeOpacity={0.88}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel={
            conCuenta
              ? "Iniciar sesión en tu cuenta"
              : "Acceder a tu habitación con tu número de reserva"
          }
          accessibilityState={{ disabled: submitting }}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Text style={s.buttonText}>
                {conCuenta ? "Iniciar sesión" : "Acceder a mi Habitación"}
              </Text>
              <MaterialIcons
                name="arrow-forward"
                size={18}
                color="#FFFFFF"
                accessible={false}
                importantForAccessibility="no"
              />
            </>
          )}
        </TouchableOpacity>

        <Pressable
          style={s.toggleModoBtn}
          onPress={() => {
            setModo(conCuenta ? "reserva" : "cuenta");
            setError("");
          }}
          accessibilityRole="button"
          accessibilityLabel={
            conCuenta
              ? "Cambiar para entrar con tu código de reserva"
              : "Cambiar para iniciar sesión con tu cuenta de correo y contraseña"
          }
        >
          <Text style={s.toggleModoText}>
            {conCuenta
              ? "Entrar con mi número de reserva"
              : "¿Ya tienes una cuenta? Inicia sesión"}
          </Text>
        </Pressable>
      </View>

      <View style={[s.footer, isDesktop && s.footerDesktop]}>
        <TouchableOpacity
          style={s.footerLinkRow}
          onPress={() => router.push("/admin/login")}
          accessibilityRole="button"
          accessibilityLabel={
            "Ir al panel de acceso para administradores y personal de limpieza"
          }
        >
          <Text style={s.linkText}>Acceso para administradores</Text>
          <MaterialIcons
            name="arrow-forward"
            size={16}
            color={COLORS.mutedText}
            accessible={false}
            importantForAccessibility="no"
          />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  /* ── Móvil ── */
  if (!isDesktop) {
    return <View style={s.rootMobile}>{form}</View>;
  }

  /* ── Desktop: split ── */
  return (
    <View style={s.rootDesktop}>
      <View style={s.leftPanel}>{form}</View>
      <View style={s.rightPanel}>
        <ExpoImage
          source={ROOM_IMAGE}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessible={false}
        />
        <View style={[StyleSheet.absoluteFill, s.rightOverlay]} />
        <View style={s.rightContent}>
          <Text style={s.rightHeading}>
            {"Tus cosas,\nsiempre en su sitio."}
          </Text>
          <Text style={s.rightSub}>
            {
              "Indica dónde prefieres guardar cada objeto durante tu estancia y consúltalo cuando lo necesites."
            }
          </Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  /* Raíz */
  rootMobile: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  rootDesktop: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: COLORS.background,
  },

  /* Panel izquierdo */
  leftPanel: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
  },
  leftScroll: { flex: 1 },
  leftContent: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 32,
    paddingBottom: 24,
  },
  leftContentDesktop: {
    paddingHorizontal: 52,
    paddingTop: 44,
    paddingBottom: 36,
  },

  /* Logo */
  topBar: { marginBottom: 20 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoImage: { width: 28, height: 28 },
  logoText: {
    fontFamily: "AtkinsonHyperlegible_700Bold",
    fontSize: 19,
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  logoTextDesktop: { fontSize: 22 },

  /* Link admin */
  linkRow: { marginBottom: 36 },
  footerLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  linkText: {
    fontFamily: "AtkinsonHyperlegible_700Bold",
    fontSize: 16,
    color: COLORS.mutedText,
  },

  /* Contenido central */
  centerContent: {
    flex: 1,
    justifyContent: "center",
    paddingVertical: 24,
  },

  /* Cabecera */
  headerArea: { marginBottom: 28 },
  heading: {
    fontFamily: "AtkinsonHyperlegible_700Bold",
    fontSize: 34,
    color: COLORS.text,
    lineHeight: 42,
    marginBottom: 8,
  },
  headingDesktop: { fontSize: 44, lineHeight: 54 },
  subheading: {
    fontFamily: "AtkinsonHyperlegible_400Regular",
    fontSize: 16,
    color: COLORS.mutedText,
    lineHeight: 24,
  },

  /* Error */
  errorBox: {
    backgroundColor: "#FFEBEE",
    borderLeftWidth: 3,
    borderLeftColor: COLORS.danger,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6,
    marginBottom: 18,
  },
  errorText: {
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.danger,
    fontSize: 16,
    lineHeight: 22,
  },

  /* Campos */
  fieldGroup: { marginBottom: 18 },
  label: {
    fontFamily: "AtkinsonHyperlegible_700Bold",
    fontSize: 17,
    color: COLORS.text,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
    backgroundColor: COLORS.card,
  },

  /* Botón */
  button: {
    backgroundColor: COLORS.accent,
    borderRadius: 6,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
  },
  buttonDisabled: { opacity: 0.65 },
  buttonText: {
    fontFamily: "AtkinsonHyperlegible_700Bold",
    fontSize: 16,
    color: "#fff",
  },
  buttonArrow: {
    fontFamily: "AtkinsonHyperlegible_400Regular",
    fontSize: 20,
    color: "#fff",
  },

  /* Cambio de modo */
  toggleModoBtn: {
    marginTop: 18,
    alignItems: "center",
    paddingVertical: 8,
  },
  toggleModoText: {
    color: COLORS.text,
    fontSize: 16,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    textDecorationLine: "underline",
  },

  /* Footer */
  footer: {
    marginTop: "auto",
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 4,
  },
  footerDesktop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 0,
  },
  footerText: {
    fontFamily: "AtkinsonHyperlegible_400Regular",
    fontSize: 16,
    color: COLORS.mutedText,
  },

  /* Panel derecho */
  rightPanel: {
    flex: 1,
    position: "relative",
    backgroundColor: COLORS.rightPanel,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  rightOverlay: Platform.select({
    web: {
      backgroundImage:
        "linear-gradient(to bottom, rgba(45, 26, 22, 0.12) 0%, rgba(45, 26, 22, 0.84) 100%)",
    } as any,
    default: {
      backgroundColor: "rgba(45, 26, 22, 0.55)",
    },
  }),
  rightContent: {
    padding: 48,
    paddingBottom: 56,
  },
  rightHeading: {
    fontFamily: "AtkinsonHyperlegible_700Bold",
    fontSize: 32,
    color: "#fff",
    lineHeight: 40,
    marginBottom: 12,
  },
  rightSub: {
    fontFamily: "AtkinsonHyperlegible_400Regular",
    fontSize: 16,
    color: "rgba(255,255,255,0.72)",
    lineHeight: 22,
  },
});
