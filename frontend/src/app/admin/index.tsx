import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Image as ExpoImage } from "expo-image";
import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "../../services/supabase";
import { useAdminSession } from "../../hooks/use-admin-session";
import { useResponsive } from "../../hooks/use-responsive";
import { BUTTON_PADDING_VERTICAL, COLORS, base } from "../../constants/memora-styles";

const LOGO_IMAGE = require("../../../assets/images/logo.svg");

interface ReservaRow {
  id: string;
  numero: string;
  estado: string;
  entrada: string;
  salida: string;
  habitaciones:
    | { id: string; numero: string }
    | { id: string; numero: string }[]
    | null;
  preferencias: { estado: string; aviso_admin: boolean }[];
  acceso_libre: boolean | null;
}

interface HabitacionConPreferencias {
  reservaId: string;
  reservaNumero: string;
  estado: string;
  entrada: string;
  salida: string;
  habitacionNumero: string;
  totalPreferencias: number;
  sinVerificar: number;
  fueraDeSitio: number;
  avisosHuesped: number;
  accesoLibre: boolean;
}

// Cada cuánto se vuelve a consultar el listado para ver nuevos avisos del huésped
const REFRESCO_MS = 30000;

function estadoReservaLabel(estado: string): string {
  if (estado === "en_curso") return "Ocupada";
  if (estado === "confirmada") return "Próxima llegada";
  return estado.replace(/_/g, " ");
}

export default function AdminDashboardScreen() {
  const router = useRouter();
  const { user, checking } = useAdminSession();
  const { isWide } = useResponsive();

  const [rows, setRows] = useState<HabitacionConPreferencias[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setErrorMsg(null);
    try {
      // Prototipo con un único administrador: se muestran todas las habitaciones
      // con una reserva en curso o próxima.
      const { data, error } = await supabase
        .from("reservas")
        .select(
          `id, numero, estado, entrada, salida, acceso_libre,
           habitaciones ( id, numero ),
           preferencias ( estado, aviso_admin )`,
        )
        .in("estado", ["en_curso", "confirmada"])
        .order("entrada", { ascending: true });

      if (error) throw error;

      // Una entrada por habitación: prioriza la reserva en curso sobre la próxima
      const porHabitacion = new Map<string, HabitacionConPreferencias>();
      for (const r of (data as ReservaRow[]) || []) {
        const hab = Array.isArray(r.habitaciones)
          ? r.habitaciones[0]
          : r.habitaciones;
        // Se muestran las habitaciones con objetos colocados o que piden zonas de paso libres
        if (!hab || (r.preferencias.length === 0 && !r.acceso_libre)) continue;

        const actual = porHabitacion.get(hab.id);
        if (actual && actual.estado === "en_curso") continue;

        porHabitacion.set(hab.id, {
          reservaId: r.id,
          reservaNumero: r.numero,
          estado: r.estado,
          entrada: r.entrada,
          salida: r.salida,
          habitacionNumero: hab.numero,
          totalPreferencias: r.preferencias.length,
          sinVerificar: r.preferencias.filter(
            (p) => p.estado === "sin_verificar",
          ).length,
          fueraDeSitio: r.preferencias.filter(
            (p) => p.estado === "fuera_de_sitio",
          ).length,
          avisosHuesped: r.preferencias.filter((p) => p.aviso_admin).length,
          accesoLibre: Boolean(r.acceso_libre),
        });
      }

      // Primero las habitaciones con avisos del huésped, luego por número
      setRows(
        [...porHabitacion.values()].sort(
          (a, b) =>
            Number(b.avisosHuesped > 0) - Number(a.avisosHuesped > 0) ||
            a.habitacionNumero.localeCompare(b.habitacionNumero, "es", {
              numeric: true,
            }),
        ),
      );
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudieron cargar las habitaciones.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    fetchData();
    const timer = setInterval(fetchData, REFRESCO_MS);
    return () => clearInterval(timer);
  }, [user, fetchData]);

  if (checking) {
    return (
      <View style={base.center}>
        <ActivityIndicator size="large" color={COLORS.accent} />
        <Text style={base.loadingText}>Comprobando acceso...</Text>
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/admin/login" />;
  }

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/admin/login");
  };

  return (
    <View style={base.root}>
      {/* Barra superior */}
      <View style={base.topBar}>
        <View style={base.topBarInner}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <ExpoImage
              source={LOGO_IMAGE}
              style={{ width: 40, height: 40 }}
              contentFit="contain"
              accessible={false}
            />
            <View>
              <Text style={base.brand}>MEMORA</Text>
              <Text style={base.roomBadge}>
                Panel de Administración · Limpieza
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              base.logoutBtn,
              { flexDirection: "row", alignItems: "center", gap: 6 },
              pressed && base.pressed,
            ]}
            onPress={handleLogout}
            accessibilityRole="button"
            accessibilityLabel={"Cerrar sesión de administrador"}
          >
            <MaterialIcons
              name="logout"
              size={20}
              color={COLORS.text}
              accessible={false}
              importantForAccessibility="no"
            />
            <Text style={base.logoutText}>Cerrar sesión</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={base.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchData();
            }}
            tintColor={COLORS.accent}
          />
        }
      >
        <View style={base.pageContainer}>
          {/* Encabezado */}
          <View style={base.introSection}>
            <Text style={base.pageTitle} accessibilityRole="header">
              Habitaciones con preferencias
            </Text>
            <Text style={base.pageSubtitle}>
              Huéspedes que han indicado dónde necesitan encontrar sus objetos.
              Entra en cada habitación antes de limpiar para dejarlo todo en su
              sitio.
            </Text>
          </View>

          {errorMsg ? (
            <View
              style={base.errorBanner}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              <Text style={base.errorBannerText}>{errorMsg}</Text>
              <Pressable
                onPress={fetchData}
                style={({ pressed }) => [
                  base.retryBtn,
                  pressed && base.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Reintentar carga de datos"
              >
                <Text style={base.retryText}>Reintentar</Text>
              </Pressable>
            </View>
          ) : null}

          {loading ? (
            <View style={base.loadingCard}>
              <ActivityIndicator size="large" color={COLORS.accent} />
              <Text style={base.loadingText}>Cargando habitaciones...</Text>
            </View>
          ) : rows.length === 0 && !errorMsg ? (
            <View style={base.emptyCard}>
              <Text style={base.emptyTitle}>
                No hay habitaciones con preferencias
              </Text>
              <Text style={base.emptySubtitle}>
                Cuando un huésped marque dónde quiere sus objetos, su habitación
                aparecerá aquí.
              </Text>
            </View>
          ) : (
            <>
              <Text style={base.sectionTitle} accessibilityRole="header">
                Habitaciones ({rows.length})
              </Text>
              <View style={[base.grid, isWide && base.gridWide]}>
                {rows.map((r) => {
                  const revisada = r.sinVerificar === 0;
                  return (
                    <Pressable
                      key={r.reservaId}
                      onPress={() =>
                        router.push({
                          pathname: "/admin/habitacion/[reservaId]",
                          params: { reservaId: r.reservaId },
                        })
                      }
                      style={({ pressed }) => [
                        base.card,
                        isWide && base.cardGrid,
                        r.avisosHuesped > 0 && styles.cardGuest,
                        pressed && base.pressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Habitación ${r.habitacionNumero}, ${estadoReservaLabel(
                        r.estado,
                      )}. ${r.totalPreferencias} objetos con preferencias.${
                        r.sinVerificar > 0
                          ? ` ${r.sinVerificar} por revisar.`
                          : ""
                      }${
                        r.fueraDeSitio > 0
                          ? ` ${r.fueraDeSitio} fuera de sitio.`
                          : ""
                      }${
                        r.avisosHuesped > 0
                          ? ` ${r.avisosHuesped} avisos del huésped.`
                          : ""
                      }${
                        r.accesoLibre
                          ? " Mantener las zonas de paso libres."
                          : ""
                      } Ver detalle.`}
                    >
                      <View style={base.cardTopRow}>
                        <View style={base.cardTitleWrap}>
                          <Text style={base.cardTitle}>
                            Habitación {r.habitacionNumero}
                          </Text>
                          <View style={base.tag}>
                            <Text style={base.tagText}>
                              {estadoReservaLabel(r.estado)}
                            </Text>
                          </View>
                        </View>
                        <View
                          style={[
                            base.estadoBadge,
                            revisada &&
                              r.fueraDeSitio === 0 &&
                              base.estadoBadgeSuccess,
                            r.fueraDeSitio > 0 && base.estadoBadgeDanger,
                          ]}
                        >
                          {revisada && r.fueraDeSitio === 0 ? (
                            <MaterialIcons
                              name="check-circle"
                              size={14}
                              color={COLORS.success}
                            />
                          ) : r.fueraDeSitio > 0 ? (
                            <MaterialIcons
                              name="error-outline"
                              size={14}
                              color={COLORS.danger}
                            />
                          ) : null}
                          <Text
                            style={[
                              base.estadoBadgeText,
                              revisada &&
                                r.fueraDeSitio === 0 &&
                                base.estadoBadgeTextSuccess,
                              r.fueraDeSitio > 0 && base.estadoBadgeTextDanger,
                            ]}
                          >
                            {r.fueraDeSitio > 0
                              ? `${r.fueraDeSitio} fuera de sitio`
                              : revisada
                                ? "Verificada"
                                : `${r.sinVerificar} por revisar`}
                          </Text>
                        </View>
                      </View>

                      <View style={base.cardDivider} />

                      <View style={base.infoRow}>
                        <MaterialIcons
                          name="event"
                          size={18}
                          color={COLORS.mutedText}
                        />
                        <View style={base.infoTextWrap}>
                          <Text style={styles.infoMain}>
                            {new Date(r.entrada).toLocaleDateString("es-ES")} —{" "}
                            {new Date(r.salida).toLocaleDateString("es-ES")}
                          </Text>
                          <Text style={base.infoDesc}>
                            Reserva {r.reservaNumero}
                          </Text>
                        </View>
                      </View>

                      <View style={base.infoRow}>
                        <MaterialIcons
                          name="inventory-2"
                          size={18}
                          color={COLORS.mutedText}
                        />
                        <Text style={styles.infoMain}>
                          {r.totalPreferencias}{" "}
                          {r.totalPreferencias === 1 ? "objeto" : "objetos"} con
                          sitio acordado
                        </Text>
                      </View>

                      {r.accesoLibre ? (
                        <View style={base.infoRow}>
                          <MaterialIcons
                            name="accessible"
                            size={18}
                            color={COLORS.accent}
                          />
                          <Text style={[styles.infoMain, styles.guestText]}>
                            Mantener las zonas de paso libres
                          </Text>
                        </View>
                      ) : null}

                      {r.avisosHuesped > 0 ? (
                        <View style={base.infoRow}>
                          <MaterialIcons
                            name="campaign"
                            size={18}
                            color={COLORS.accent}
                          />
                          <Text style={[styles.infoMain, styles.guestText]}>
                            {r.avisosHuesped}{" "}
                            {r.avisosHuesped === 1
                              ? "aviso del huésped"
                              : "avisos del huésped"}
                          </Text>
                        </View>
                      ) : null}

                      <View style={base.cardDivider} />

                      <View style={[base.darkBtn, styles.openBtn]}>
                        <Text style={base.darkBtnText}>Revisar habitación</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  cardGuest: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.accent,
  },
  infoMain: {
    flex: 1,
    fontSize: 16,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
  },
  guestText: {
    color: COLORS.accent,
  },
  openBtn: {
    flex: 0,
    fontSize: 20,
    paddingVertical: BUTTON_PADDING_VERTICAL,
    paddingHorizontal: 20,
  },
});
