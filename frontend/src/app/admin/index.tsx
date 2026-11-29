import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Redirect, useRouter } from "expo-router";
import { supabase } from "../../services/supabase";
import { useAdminSession } from "../../hooks/use-admin-session";
import { COLORS, base } from "../../constants/memora-styles";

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
}

interface HabitacionConPreferencias {
  reservaId: string;
  reservaNumero: string;
  estado: string;
  entrada: string;
  salida: string;
  habitacionNumero: string;
  totalPreferencias: number;
  fueraDeSitio: number;
  avisosHuesped: number;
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
          `id, numero, estado, entrada, salida,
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
        if (!hab || r.preferencias.length === 0) continue;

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
          fueraDeSitio: r.preferencias.filter(
            (p) => p.estado === "fuera_de_sitio",
          ).length,
          avisosHuesped: r.preferencias.filter((p) => p.aviso_admin).length,
        });
      }

      // Primero las habitaciones con avisos del huésped, luego por número
      setRows(
        [...porHabitacion.values()].sort(
          (a, b) =>
            Number(b.avisosHuesped > 0) - Number(a.avisosHuesped > 0) ||
            a.habitacionNumero.localeCompare(b.habitacionNumero, undefined, {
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
          <View>
            <Text style={base.brand}>MÉMORA</Text>
            <Text style={base.roomBadge}>
              Panel de Administración · Limpieza
            </Text>
          </View>

          <TouchableOpacity
            style={base.logoutBtn}
            onPress={handleLogout}
            activeOpacity={0.85}
          >
            <Text style={base.logoutText}>Cerrar Sesión</Text>
          </TouchableOpacity>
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
              Estas habitaciones tienen huéspedes que han indicado dónde
              necesitan encontrar sus objetos. Entra en cada una antes de
              limpiar para dejarlo todo en su sitio.
            </Text>
          </View>

          {errorMsg ? (
            <View style={base.errorBanner} accessibilityRole="alert">
              <Text style={base.errorBannerText}>{errorMsg}</Text>
              <TouchableOpacity onPress={fetchData} style={base.retryBtn}>
                <Text style={base.retryText}>Reintentar</Text>
              </TouchableOpacity>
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
              <Text style={base.sectionTitle}>
                Habitaciones ({rows.length})
              </Text>
              <View style={styles.grid}>
                {rows.map((r) => (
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
                      styles.roomCard,
                      pressed && styles.roomCardPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Habitación ${r.habitacionNumero}, ${estadoReservaLabel(
                      r.estado,
                    )}, ${r.totalPreferencias} objetos con preferencias.${
                      r.avisosHuesped > 0
                        ? ` ${r.avisosHuesped} avisos del huésped.`
                        : ""
                    } Ver detalle.`}
                  >
                    <View style={styles.roomTopRow}>
                      <Text style={styles.roomTitle}>
                        Habitación {r.habitacionNumero}
                      </Text>
                      <View style={base.pill}>
                        <Text style={base.pillText}>
                          {estadoReservaLabel(r.estado)}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.roomMeta}>
                      Reserva {r.reservaNumero} · {r.entrada} — {r.salida}
                    </Text>

                    <View style={styles.roomFooter}>
                      <Text style={styles.roomPrefs}>
                        {r.totalPreferencias}{" "}
                        {r.totalPreferencias === 1 ? "objeto" : "objetos"}{" "}
                        ubicados
                      </Text>
                      {r.avisosHuesped > 0 ? (
                        <View style={styles.guestTag}>
                          <Text style={styles.guestTagText}>
                            {r.avisosHuesped}{" "}
                            {r.avisosHuesped === 1
                              ? "aviso del huésped"
                              : "avisos del huésped"}
                          </Text>
                        </View>
                      ) : null}
                      {r.fueraDeSitio > 0 ? (
                        <View style={styles.warningTag}>
                          <Text style={styles.warningTagText}>
                            {r.fueraDeSitio} fuera de sitio
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <Text style={styles.roomLink}>Ver preferencias →</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  roomCard: {
    flexGrow: 1,
    flexBasis: 320,
    marginBottom: 0,
    borderWidth: 2,
  },
  roomCardPressed: {
    borderColor: COLORS.accent,
  },
  roomTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  roomTitle: {
    fontSize: 18,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  roomMeta: {
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
    marginBottom: 12,
  },
  roomFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  roomPrefs: {
    fontSize: 14,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  guestTag: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  guestTagText: {
    fontSize: 12,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: "#FFFFFF",
  },
  warningTag: {
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  warningTagText: {
    fontSize: 12,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.warning,
  },
  roomLink: {
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.accent,
  },
});
