import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CampoTexto } from '../../../components/campo-texto';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../../services/supabase';
import { useAdminSession } from '../../../hooks/use-admin-session';
import { useResponsive } from '../../../hooks/use-responsive';
import { BUTTON_PADDING_VERTICAL, COLORS, base } from '../../../constants/memora-styles';

const LOGO_IMAGE = require('../../../../assets/images/logo.svg');

type Rel<T> = T | T[] | null;
const one = <T,>(rel: Rel<T>): T | null => (Array.isArray(rel) ? rel[0] ?? null : rel);

interface Localizacion {
  id: string;
  nombre: string;
  descripcion_voz: string | null;
}

interface Objeto {
  id: string;
  nombre: string;
}

interface PreferenciaRow {
  id: string;
  objeto_id: string;
  localizacion_id: string;
  localizacion_actual_id: string | null;
  estado: string;
  motivo: string | null;
  actualizado_en: string;
  cambiado_por: 'huesped' | 'personal' | null;
  aviso_admin: boolean;
}

type Borrador = Pick<PreferenciaRow, 'estado' | 'localizacion_actual_id' | 'motivo'>;

interface ReservaDetalle {
  numero: string;
  estado: string;
  entrada: string;
  salida: string;
  habitacion_id: string;
  acceso_libre: boolean | null;
  habitaciones: Rel<{ numero: string; mapa_voz: string | null }>;
}

const PREF_COLUMNS =
  'id, objeto_id, localizacion_id, localizacion_actual_id, estado, motivo, actualizado_en, cambiado_por, aviso_admin';

const ESTADO_LABEL: Record<string, string> = {
  en_sitio: 'En su sitio',
  fuera_de_sitio: 'Fuera de sitio',
  sin_verificar: 'Sin verificar',
};

const MOTIVOS_RAPIDOS = ['Limpieza', 'Mantenimiento', 'Reparación', 'Reposición'];

const SIN_PERMISO =
  'No se ha guardado: tu usuario no tiene permiso para actualizar preferencias en Supabase.';

function formatRevision(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} · ${dd}/${mo}`;
}

// Insignia de estado con el mismo aspecto que en la pantalla del huésped
function EstadoBadge({ estado }: { estado: string }) {
  const enSitio = estado === 'en_sitio';
  const fuera = estado === 'fuera_de_sitio';
  return (
    <View
      style={[
        base.estadoBadge,
        enSitio && base.estadoBadgeSuccess,
        fuera && base.estadoBadgeDanger,
      ]}
    >
      {enSitio ? (
        <MaterialIcons name="check-circle" size={14} color={COLORS.success} />
      ) : fuera ? (
        <MaterialIcons name="error-outline" size={14} color={COLORS.danger} />
      ) : null}
      <Text
        style={[
          base.estadoBadgeText,
          enSitio && base.estadoBadgeTextSuccess,
          fuera && base.estadoBadgeTextDanger,
        ]}
      >
        {ESTADO_LABEL[estado] ?? estado.replace(/_/g, ' ')}
      </Text>
    </View>
  );
}

export default function AdminHabitacionDetalleScreen() {
  const router = useRouter();
  const { reservaId } = useLocalSearchParams<{ reservaId: string }>();
  const { user, checking } = useAdminSession();
  const { isPhone, isWide, isDesktop } = useResponsive();

  const [reserva, setReserva] = useState<ReservaDetalle | null>(null);
  const [preferencias, setPreferencias] = useState<PreferenciaRow[]>([]);
  const [localizaciones, setLocalizaciones] = useState<Localizacion[]>([]);
  const [objetos, setObjetos] = useState<Objeto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [savingAll, setSavingAll] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Cambios de la revisión que aún no se han enviado, por id de preferencia
  const [borrador, setBorrador] = useState<Record<string, Borrador>>({});

  // Modal "Cambiar de sitio"
  const [movePref, setMovePref] = useState<PreferenciaRow | null>(null);
  const [moveLocId, setMoveLocId] = useState<string | null>(null);
  const [moveMotivo, setMoveMotivo] = useState('');

  const fetchData = useCallback(async () => {
    if (!user || !reservaId) return;
    setErrorMsg(null);
    try {
      const [resRes, prefRes] = await Promise.all([
        supabase
          .from('reservas')
          .select(
            'numero, estado, entrada, salida, habitacion_id, acceso_libre, habitaciones ( numero, mapa_voz )'
          )
          .eq('id', reservaId)
          .maybeSingle(),
        supabase.from('preferencias').select(PREF_COLUMNS).eq('reserva_id', reservaId),
      ]);

      if (resRes.error) throw new Error(`Reserva: ${resRes.error.message}`);
      if (prefRes.error) throw new Error(`Preferencias: ${prefRes.error.message}`);
      if (!resRes.data) throw new Error('No se encontró la reserva.');

      const prefs = (prefRes.data as PreferenciaRow[]) || [];
      const objetoIds = [...new Set(prefs.map((p) => p.objeto_id))];

      const [locRes, objRes] = await Promise.all([
        supabase
          .from('localizaciones')
          .select('id, nombre, descripcion_voz')
          .eq('habitacion_id', resRes.data.habitacion_id)
          .order('nombre', { ascending: true }),
        objetoIds.length
          ? supabase.from('objetos').select('id, nombre').in('id', objetoIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (locRes.error) throw new Error(`Localizaciones: ${locRes.error.message}`);
      if (objRes.error) throw new Error(`Objetos: ${objRes.error.message}`);

      setReserva(resRes.data as ReservaDetalle);
      setPreferencias(prefs);
      setLocalizaciones((locRes.data as Localizacion[]) || []);
      setObjetos((objRes.data as Objeto[]) || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudieron cargar las preferencias.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, reservaId]);

  useEffect(() => {
    if (user) fetchData();
  }, [user, fetchData]);

  const locMap = useMemo(() => new Map(localizaciones.map((l) => [l.id, l])), [localizaciones]);
  const objMap = useMemo(() => new Map(objetos.map((o) => [o.id, o])), [objetos]);

  // Preferencias tal y como se verán al guardar (datos de Supabase + borrador local)
  const vista = useMemo(
    () => preferencias.map((p) => (borrador[p.id] ? { ...p, ...borrador[p.id] } : p)),
    [preferencias, borrador]
  );

  // Listado por objeto, ordenado alfabéticamente
  const lista = useMemo(
    () =>
      [...vista].sort((a, b) =>
        (objMap.get(a.objeto_id)?.nombre ?? '').localeCompare(objMap.get(b.objeto_id)?.nombre ?? '', 'es')
      ),
    [vista, objMap]
  );

  const pendientes = vista.filter((p) => p.estado === 'sin_verificar').length;
  const avisados = vista.filter((p) => p.estado === 'fuera_de_sitio').length;

  // Solo cuenta como cambio lo que realmente difiere de lo guardado
  const cambios = preferencias.filter((p) => {
    const b = borrador[p.id];
    return (
      b &&
      (b.estado !== p.estado ||
        b.localizacion_actual_id !== p.localizacion_actual_id ||
        b.motivo !== p.motivo)
    );
  });
  const nuevosAvisos = cambios.filter((p) => borrador[p.id]?.estado === 'fuera_de_sitio').length;

  // Cambios hechos por el huésped que el personal aún no ha confirmado
  const avisosHuesped = preferencias.filter((p) => p.aviso_admin);
  const idsCambios = new Set(cambios.map((p) => p.id));
  // Lo que se enviará al guardar: los cambios del borrador + confirmar los avisos del huésped
  const aEnviar = [
    ...cambios,
    ...avisosHuesped.filter((p) => !idsCambios.has(p.id)),
  ];
  const puedeGuardar = aEnviar.length > 0 && pendientes === 0 && !savingAll;

  const setDraft = (id: string, cambio: Borrador) =>
    setBorrador((prev) => ({ ...prev, [id]: cambio }));

  const handleMarkEnSitio = (pref: PreferenciaRow) => {
    setSuccessMsg(null);
    setDraft(pref.id, { estado: 'en_sitio', localizacion_actual_id: null, motivo: null });
  };

  // Marca en el borrador como "en su sitio" todo lo que aún no se ha revisado
  const handleMarkAllEnSitio = () => {
    setSuccessMsg(null);
    setBorrador((prev) => {
      const next = { ...prev };
      for (const p of vista) {
        if (p.estado === 'sin_verificar') {
          next[p.id] = { estado: 'en_sitio', localizacion_actual_id: null, motivo: null };
        }
      }
      return next;
    });
  };

  const handleDescartar = () => {
    setBorrador({});
    setSuccessMsg(null);
  };

  // Envía toda la revisión de la habitación de una vez
  const handleGuardarRevision = async () => {
    if (!puedeGuardar) return;
    setSavingAll(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    const ahora = new Date().toISOString();

    try {
      const confirmados = aEnviar.filter((p) => p.aviso_admin).length;

      const resultados = await Promise.all(
        aEnviar.map((p) =>
          supabase
            .from('preferencias')
            .update({
              ...(idsCambios.has(p.id) ? borrador[p.id] : {}),
              // Marca como visto el aviso del huésped
              aviso_admin: false,
              actualizado_en: ahora,
            })
            .eq('id', p.id)
            .select(PREF_COLUMNS)
        )
      );

      const guardadas: PreferenciaRow[] = [];
      const fallidas: string[] = [];
      resultados.forEach((res, i) => {
        if (res.error || !res.data || res.data.length === 0) {
          fallidas.push(aEnviar[i].id);
        } else {
          guardadas.push(...(res.data as PreferenciaRow[]));
        }
      });

      // Actualiza lo guardado y deja en el borrador solo lo que ha fallado
      const byId = new Map(guardadas.map((r) => [r.id, r]));
      setPreferencias((prev) => prev.map((p) => byId.get(p.id) ?? p));
      setBorrador((prev) => {
        const next: Record<string, Borrador> = {};
        for (const id of fallidas) if (prev[id]) next[id] = prev[id];
        return next;
      });

      if (fallidas.length > 0) {
        const primerError = resultados.find((r) => r.error)?.error?.message;
        throw new Error(
          `${fallidas.length} cambios no se han guardado. ${primerError ?? SIN_PERMISO}`
        );
      }

      const partes = ['Revisión guardada.'];
      if (nuevosAvisos > 0) {
        partes.push(
          `Se ha avisado al huésped de ${nuevosAvisos} ${nuevosAvisos === 1 ? 'objeto que no está' : 'objetos que no están'
          } en su sitio.`
        );
      } else if (avisados === 0) {
        partes.push('Todos los objetos están en su sitio.');
      }
      if (confirmados > 0) {
        partes.push(
          `${confirmados} ${confirmados === 1 ? 'aviso del huésped marcado' : 'avisos del huésped marcados'
          } como visto${confirmados === 1 ? '' : 's'}.`
        );
      }
      setSuccessMsg(partes.join(' '));
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo guardar la revisión.');
    } finally {
      setSavingAll(false);
    }
  };

  const openMoveModal = (pref: PreferenciaRow) => {
    setMovePref(pref);
    setMoveLocId(pref.localizacion_actual_id);
    setMoveMotivo(pref.motivo ?? '');
  };

  const closeMoveModal = () => {
    setMovePref(null);
    setMoveLocId(null);
    setMoveMotivo('');
  };

  const handleSaveMoved = () => {
    if (!movePref || !moveMotivo.trim()) return;
    setSuccessMsg(null);
    setDraft(movePref.id, {
      estado: 'fuera_de_sitio',
      localizacion_actual_id: moveLocId,
      motivo: moveMotivo.trim(),
    });
    closeMoveModal();
  };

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

  const habitacion = reserva ? one(reserva.habitaciones) : null;
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/admin'));
  const goBack = () => {
    if (cambios.length === 0) return salir();
    const mensaje = 'Tienes cambios sin guardar. Si sales ahora, no se enviarán al huésped.';
    if (Platform.OS === 'web') {
      if (window.confirm(`${mensaje}\n\n¿Salir sin guardar?`)) salir();
      return;
    }
    Alert.alert('Cambios sin guardar', mensaje, [
      { text: 'Seguir revisando', style: 'cancel' },
      { text: 'Salir sin guardar', style: 'destructive', onPress: salir },
    ]);
  };
  const moveObjName = movePref ? objMap.get(movePref.objeto_id)?.nombre ?? 'Objeto' : '';
  const moveOptions = movePref
    ? localizaciones.filter((l) => l.id !== movePref.localizacion_id)
    : [];
  const motivoVacio = !moveMotivo.trim();

  return (
    <View style={base.root}>
      {/* Barra superior */}
      <View style={base.topBar}>
        <View style={base.topBarInner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <ExpoImage
                source={LOGO_IMAGE}
                style={{ width: 40, height: 40 }}
                contentFit="contain"
                accessible={false}
              />
              <View>
                <Text style={base.brand}>MEMORA</Text>
                <Text style={base.roomBadge}>
                  {reserva
                    ? `Habitación ${habitacion?.numero ?? '---'} · Reserva ${reserva.numero}`
                    : 'Panel de Administración · Limpieza'}
                </Text>
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [
              base.logoutBtn,
              { flexDirection: 'row', alignItems: 'center', gap: 6 },
              pressed && base.pressed,
            ]}
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel={'Volver al listado de habitaciones'}
            >
              <MaterialIcons
              name="arrow-back"
              size={18}
              color={COLORS.text}
              accessible={false}
              importantForAccessibility="no"
            />
            <Text style={base.logoutText}>Habitaciones</Text>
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
            {errorMsg ? (
              <View
                style={base.errorBanner}
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
              >
                <Text style={base.errorBannerText}>{errorMsg}</Text>
                <Pressable
                  onPress={fetchData}
                  style={({ pressed }) => [base.retryBtn, pressed && base.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Reintentar carga de datos"
                >
                  <Text style={base.retryText}>Reintentar</Text>
                </Pressable>
              </View>
            ) : null}

            {successMsg ? (
              <View
                style={base.successBanner}
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
              >
                <MaterialIcons name="check-circle" size={20} color={COLORS.success} />
                <Text style={base.successBannerText}>{successMsg}</Text>
              </View>
            ) : null}

            {loading ? (
              <View style={base.loadingCard}>
                <ActivityIndicator size="large" color={COLORS.accent} />
                <Text style={base.loadingText}>Cargando preferencias...</Text>
              </View>
            ) : (
              <View style={[base.desktopLayout, isWide && base.desktopLayoutWide]}>
                {/* Columna lateral: avisos, resumen y distribución (derecha en portátil) */}
                <View style={isWide ? base.desktopRightCol : undefined}>
                  {/* El huésped necesita las zonas de paso despejadas */}
                  {reserva?.acceso_libre ? (
                    <View
                      style={[base.card, styles.guestCard]}
                      accessible
                      accessibilityLabel="Importante: este huésped necesita las zonas de paso libres. No dejes objetos, maletas ni muebles en el paso."
                    >
                      <View style={base.infoRow}>
                        <MaterialIcons name="accessible" size={22} color={COLORS.accent} />
                        <Text style={styles.sideTitle} accessibilityRole="header">
                          Mantener las zonas de paso libres
                        </Text>
                      </View>
                      <Text style={styles.sideText}>
                        Este huésped necesita moverse con seguridad. No dejes objetos, maletas
                        ni muebles en el paso al limpiar.
                      </Text>
                    </View>
                  ) : null}

                  {/* Avisos del huésped */}
                  {avisosHuesped.length > 0 ? (
                    <View
                      style={[base.card, styles.guestCard]}
                      accessibilityRole="alert"
                      accessibilityLiveRegion="polite"
                    >
                      <View style={base.infoRow}>
                        <MaterialIcons name="campaign" size={20} color={COLORS.accent} />
                        <Text style={styles.sideTitle} accessibilityRole="header">
                          {avisosHuesped.length === 1
                            ? 'El huésped ha avisado de 1 cambio'
                            : `El huésped ha avisado de ${avisosHuesped.length} cambios`}
                        </Text>
                      </View>
                      <Text style={styles.sideText}>
                        Tenlo en cuenta al revisar. Se marcarán como vistos al guardar la revisión.
                      </Text>
                      {avisosHuesped.map((p) => {
                        const nombre = objMap.get(p.objeto_id)?.nombre ?? 'Objeto';
                        const sitio = locMap.get(p.localizacion_id)?.nombre ?? 'sin indicar';
                        const actual = p.localizacion_actual_id
                          ? locMap.get(p.localizacion_actual_id)?.nombre
                          : undefined;
                        const texto =
                          p.estado === 'fuera_de_sitio'
                            ? `Lo ha movido ${actual ? `a ${actual}` : 'fuera de la habitación'}`
                            : `Su sitio ahora es: ${sitio}`;
                        return (
                          <View
                            key={p.id}
                            style={styles.guestItem}
                            accessible
                            accessibilityLabel={`${nombre}. ${texto}.${p.motivo ? ` Motivo: ${p.motivo}.` : ''
                              }`}
                          >
                            <Text style={styles.guestItemName}>{nombre}</Text>
                            <Text style={styles.guestItemText}>{texto}</Text>
                            {p.motivo ? (
                              <Text style={base.motivoText}>Motivo: {p.motivo}</Text>
                            ) : null}
                            <Text style={styles.smallMuted}>{formatRevision(p.actualizado_en)}</Text>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  {/* Resumen de verificación */}
                  {preferencias.length > 0 ? (
                    <View
                      style={[
                        base.card,
                        pendientes === 0 &&
                        cambios.length === 0 &&
                        (avisados === 0 ? styles.summaryDone : styles.summaryNotified),
                      ]}
                      accessibilityLiveRegion="polite"
                    >
                      <View style={base.infoRow}>
                        <MaterialIcons
                          name={
                            pendientes > 0
                              ? 'checklist'
                              : avisados === 0 && cambios.length === 0
                                ? 'check-circle'
                                : 'info-outline'
                          }
                          size={20}
                          color={
                            pendientes === 0 && avisados === 0 && cambios.length === 0
                              ? COLORS.success
                              : COLORS.text
                          }
                        />
                        <Text style={styles.sideTitle} accessibilityRole="header">
                          {pendientes > 0
                            ? `${pendientes} de ${preferencias.length} objetos por revisar`
                            : cambios.length > 0
                              ? 'Revisión lista para guardar'
                              : avisados === 0
                                ? 'Habitación verificada'
                                : 'Habitación revisada'}
                        </Text>
                      </View>
                      <Text style={styles.sideText}>
                        {pendientes > 0
                          ? 'Revisa cada objeto. No se enviará nada hasta que pulses «Guardar revisión».'
                          : cambios.length > 0
                            ? `Pulsa «Guardar revisión» para enviar los cambios${nuevosAvisos > 0
                              ? ` y avisar al huésped de ${nuevosAvisos} ${nuevosAvisos === 1 ? 'objeto' : 'objetos'
                              }`
                              : ''
                            }.`
                            : avisados === 0
                              ? 'Todos los objetos están en el lugar acordado con el huésped.'
                              : `${avisados} ${avisados === 1 ? 'objeto no está' : 'objetos no están'
                              } en su sitio. El huésped ha sido avisado de dónde ${avisados === 1 ? 'está' : 'están'
                              }.`}
                      </Text>
                      {pendientes > 0 ? (
                        <Pressable
                          style={({ pressed }) => [
                            base.lightBtn,
                            styles.okBtn,
                            pressed && base.pressed,
                          ]}
                          onPress={handleMarkAllEnSitio}
                          accessibilityRole="button"
                          accessibilityLabel={'Marcar todos los objetos pendientes como en su sitio'}
                        >
                          <MaterialIcons name="done-all" size={17} color={COLORS.success} />
                          <Text style={[base.lightBtnText, styles.okBtnText]}>
                            {avisados > 0 ? 'El resto en su sitio' : 'Todo en su sitio'}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  {/* Distribución de la habitación */}
                  {habitacion?.mapa_voz ? (
                    <View style={base.card}>
                      <View style={base.infoRow}>
                        <MaterialIcons name="map" size={20} color={COLORS.mutedText} />
                        <Text style={styles.sideTitle} accessibilityRole="header">
                          Distribución
                        </Text>
                      </View>
                      <Text style={styles.sideText}>{habitacion.mapa_voz}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Columna principal: objetos (izquierda en portátil) */}
                <View style={isWide ? base.desktopLeftCol : undefined}>
                  <View style={base.introSection}>
                    <Text style={base.pageTitle} accessibilityRole="header">
                      Habitación {habitacion?.numero ?? ''}
                    </Text>
                    <Text style={base.pageSubtitle}>
                      {reserva
                        ? `Estancia: ${new Date(reserva.entrada).toLocaleDateString('es-ES')} — ${new Date(
                          reserva.salida
                        ).toLocaleDateString('es-ES')}. `
                        : ''}
                      Comprueba cada objeto al terminar. Si alguno no puede volver a su sitio,
                      cámbialo e indica el motivo.
                    </Text>
                  </View>

                  <Text style={base.sectionTitle} accessibilityRole="header">
                    Objetos del huésped ({lista.length})
                  </Text>

                  {lista.length === 0 ? (
                    <View style={base.emptyCard}>
                      <Text style={base.emptyTitle}>Sin preferencias</Text>
                      <Text style={base.emptySubtitle}>
                        El huésped no ha marcado ubicaciones en esta habitación.
                      </Text>
                    </View>
                  ) : (
                    <View style={[base.grid, isDesktop && base.gridWide]}>
                      {lista.map((p) => {
                        const nombre = objMap.get(p.objeto_id)?.nombre ?? 'Objeto';
                        const loc = locMap.get(p.localizacion_id);
                        const actual = p.localizacion_actual_id
                          ? locMap.get(p.localizacion_actual_id)?.nombre
                          : undefined;
                        const enSitio = p.estado === 'en_sitio';
                        const fuera = p.estado === 'fuera_de_sitio';
                        const sinGuardar = idsCambios.has(p.id);

                        return (
                          <View key={p.id} style={[base.card, isDesktop && base.cardGrid]}>
                            <View style={styles.cardBody}>
                              <View
                                style={base.cardTopRow}
                                accessible
                                accessibilityLabel={`${nombre}. ${ESTADO_LABEL[p.estado] ?? p.estado
                                  }.${p.aviso_admin ? ' Cambiado por el huésped.' : ''}${sinGuardar ? ' Cambio sin guardar.' : ''
                                  }`}
                              >
                                <View style={base.cardTitleWrap}>
                                  <Text style={base.cardTitle}>{nombre}</Text>
                                  {p.aviso_admin ? (
                                    <View style={styles.guestTag}>
                                      <Text style={styles.guestTagText}>Cambiado por el huésped</Text>
                                    </View>
                                  ) : null}
                                  {sinGuardar ? (
                                    <View style={base.tag}>
                                      <Text style={base.tagText}>Sin guardar</Text>
                                    </View>
                                  ) : null}
                                </View>
                                <EstadoBadge estado={p.estado} />
                              </View>

                              <View style={base.cardDivider} />

                              <View style={styles.cardCenter}>
                                <View
                                  style={base.infoRow}
                                  accessible
                                  accessibilityLabel={`Su sitio: ${loc?.nombre ?? 'sin indicar'}${loc?.descripcion_voz ? `, ${loc.descripcion_voz}` : ''
                                    }`}
                                >
                                  <MaterialIcons
                                    name="location-on"
                                    size={18}
                                    color={COLORS.mutedText}
                                  />
                                  <View style={base.infoTextWrap}>
                                    <Text style={base.infoName}>
                                      {loc?.nombre ?? 'Sin sitio indicado'}
                                    </Text>
                                    {loc?.descripcion_voz ? (
                                      <Text style={base.infoDesc}>{loc.descripcion_voz}</Text>
                                    ) : null}
                                  </View>
                                </View>

                                {fuera ? (
                                  <View
                                    style={base.infoRow}
                                    accessible
                                    accessibilityLabel={`Ahora está en ${actual ?? 'fuera de la habitación'
                                      }.${p.motivo ? ` Motivo: ${p.motivo}.` : ''}`}
                                  >
                                    <MaterialIcons
                                      name="swap-horiz"
                                      size={18}
                                      color={COLORS.danger}
                                    />
                                    <View style={base.infoTextWrap}>
                                      <Text style={base.infoLabel}>AHORA ESTÁ EN</Text>
                                      <Text style={base.infoName}>
                                        {actual ?? 'Fuera de la habitación'}
                                      </Text>
                                      {p.motivo ? (
                                        <Text style={base.motivoText}>Motivo: {p.motivo}</Text>
                                      ) : null}
                                    </View>
                                  </View>
                                ) : null}

                                {!sinGuardar && p.estado !== 'sin_verificar' ? (
                                  <Text style={styles.smallMuted}>
                                    Última revisión: {formatRevision(p.actualizado_en)}
                                  </Text>
                                ) : null}
                              </View>
                            </View>

                            <View style={base.cardDivider} />

                            {/* Acciones */}
                            <View style={base.actionsRow}>
                              <Pressable
                                style={({ pressed }) => [
                                  base.lightBtn,
                                  styles.okBtn,
                                  enSitio && base.btnDisabled,
                                  pressed && base.pressed,
                                ]}
                                onPress={() => handleMarkEnSitio(p)}
                                disabled={enSitio}
                                accessibilityRole="button"
                                accessibilityLabel={`Confirmar que ${nombre} está en su sitio`}
                                aria-pressed={enSitio}
                                accessibilityState={{ disabled: enSitio, selected: enSitio }}
                              >
                                <MaterialIcons name="check" size={17} color={COLORS.success} />
                                <Text style={[base.lightBtnText, styles.okBtnText]}>
                                   En su sitio
                                </Text>
                              </Pressable>

                              <Pressable
                                style={({ pressed }) => [base.darkBtn, pressed && base.pressed]}
                                onPress={() => openMoveModal(p)}
                                accessibilityRole="button"
                                accessibilityLabel={fuera ? `Editar ubicación o motivo de ${nombre}` : `Indicar cambio de ubicación de ${nombre}`}
                              >
                                <Text style={base.darkBtnText}>
                                  {fuera ? 'Editar cambio' : 'Cambiar de sitio'}
                                </Text>
                              </Pressable>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              </View>
            )}
          </View>
        </ScrollView>

        {/* Barra inferior: guardar la revisión completa */}
        {!loading && preferencias.length > 0 ? (
          <View style={styles.saveBar}>
            <View style={styles.saveBarInner}>
              <View style={isPhone ? base.phoneFullWidth : { flex: 1 }}>
                <Text style={styles.saveBarTitle}>
                  {cambios.length === 0
                    ? avisosHuesped.length > 0
                      ? 'Avisos del huésped por confirmar'
                      : 'Sin cambios pendientes'
                    : `${cambios.length} ${cambios.length === 1 ? 'cambio' : 'cambios'} sin guardar`}
                </Text>
                {pendientes > 0 ? (
                  <Text style={styles.saveBarHint}>
                    Revisa los {pendientes} objetos que faltan para poder guardar.
                  </Text>
                ) : avisosHuesped.length > 0 ? (
                  <Text style={styles.saveBarHint}>
                    Al guardar se marcarán como vistos {avisosHuesped.length}{' '}
                    {avisosHuesped.length === 1 ? 'aviso' : 'avisos'} del huésped.
                  </Text>
                ) : null}
              </View>

              {cambios.length > 0 ? (
                <Pressable
                  style={({ pressed }) => [
                    base.lightBtn,
                    isPhone && styles.phoneBtn,
                    pressed && base.pressed,
                  ]}
                  onPress={handleDescartar}
                  disabled={savingAll}
                  accessibilityRole="button"
                  accessibilityLabel={'Descartar todos los cambios realizados en esta sesión'}
                >
                  <MaterialIcons name="undo" size={17} color={COLORS.text} />
                  <Text style={base.lightBtnText}>Descartar</Text>
                </Pressable>
              ) : null}

              <Pressable
                style={({ pressed }) => [
                  base.accentBtn,
                  isPhone && styles.phoneBtn,
                  !puedeGuardar && base.btnDisabled,
                  pressed && base.pressed,
                ]}
                onPress={handleGuardarRevision}
                disabled={!puedeGuardar}
                accessibilityRole="button"
                accessibilityState={{ disabled: !puedeGuardar }}
                accessibilityLabel={puedeGuardar ? (nuevosAvisos > 0 ? 'Guardar la revisión y notificar al huésped' : 'Guardar la revisión de la habitación') : `Revisa los ${pendientes} objetos restantes para guardar`}
                accessibilityHint={
                  pendientes > 0 ? `Faltan ${pendientes} objetos por revisar` : undefined
                }
              >
                {savingAll ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={base.accentBtnText}>
                    {nuevosAvisos > 0 ? 'Guardar y avisar al huésped' : 'Guardar revisión'}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Modal "Cambiar de sitio" */}
        <Modal
          visible={movePref !== null}
          transparent
          animationType="fade"
          onRequestClose={closeMoveModal}
        >
          <View style={base.modalBackdrop} accessibilityViewIsModal={true}>
            <View style={base.modalCard}>
              <View style={base.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={base.modalTitle} accessibilityRole="header">
                    ¿Dónde lo has dejado?
                  </Text>
                  <Text style={base.modalSubtitle}>{moveObjName}</Text>
                </View>
                <Pressable
                  onPress={closeMoveModal}
                  style={({ pressed }) => [base.modalCloseBtn, pressed && base.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel={'Cerrar sin guardar cambios'}
                >
                  <Text style={base.modalCloseText}>Cerrar</Text>
                </Pressable>
              </View>

              {/* El contenido se desplaza entero para que nada se corte en pantallas bajas */}
              <ScrollView
                style={styles.modalBody}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.modalNotice}>
                  <MaterialIcons name="info-outline" size={16} color={COLORS.warning} />
                  <Text style={styles.modalNoticeText}>
                    Al guardar la revisión se avisará al huésped de dónde está el objeto y por qué no
                    está en su sitio.
                  </Text>
                </View>

                <View>
                  <Pressable
                    style={({ pressed }) => [
                      base.modalLocItem,
                      moveLocId === null && base.modalLocItemSelected,
                      pressed && base.pressed,
                    ]}
                    onPress={() => setMoveLocId(null)}
                    accessibilityRole="radio"
                    aria-checked={moveLocId === null}
                    accessibilityState={{ checked: moveLocId === null }}
                    accessibilityLabel="Fuera de la habitación"
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={base.modalLocName}>Fuera de la habitación</Text>
                      <Text style={base.modalLocDesc}>Retirado para limpiar, reparar o reponer</Text>
                    </View>
                    {moveLocId === null ? (
                      <Text style={base.selectedCheck}>Elegido</Text>
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={base.selectArrow}>Elegir</Text>
                        <MaterialIcons
                          name="arrow-forward"
                          size={16}
                          color={COLORS.text}
                          accessible={false}
                          importantForAccessibility="no"
                        />
                      </View>
                    )}
                  </Pressable>

                  {moveOptions.map((loc) => {
                    const selected = moveLocId === loc.id;
                    return (
                      <Pressable
                        key={loc.id}
                        style={({ pressed }) => [
                          base.modalLocItem,
                          selected && base.modalLocItemSelected,
                          pressed && base.pressed,
                        ]}
                        onPress={() => setMoveLocId(loc.id)}
                        accessibilityRole="radio"
                        aria-checked={selected}
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={`${loc.nombre}${loc.descripcion_voz ? `, ${loc.descripcion_voz}` : ''
                          }`}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={base.modalLocName}>{loc.nombre}</Text>
                          {loc.descripcion_voz ? (
                            <Text style={base.modalLocDesc}>{loc.descripcion_voz}</Text>
                          ) : null}
                        </View>
                        {selected ? (
                          <Text style={base.selectedCheck}>Elegido</Text>
                        ) : (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={base.selectArrow}>Elegir</Text>
                        <MaterialIcons
                          name="arrow-forward"
                          size={16}
                          color={COLORS.text}
                          accessible={false}
                          importantForAccessibility="no"
                        />
                      </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.modalLabel}>Motivo (obligatorio, lo leerá el huésped)</Text>
                <View style={[base.chipRow, { marginBottom: 10 }]}>
                  {MOTIVOS_RAPIDOS.map((m) => {
                    const active = moveMotivo === m;
                    return (
                      <Pressable
                        key={m}
                        style={({ pressed }) => [
                          base.chip,
                          active && base.chipActive,
                          pressed && base.pressed,
                        ]}
                        onPress={() => setMoveMotivo(m)}
                        accessibilityRole="button"
                        accessibilityLabel={`Motivo: ${m}`}
                        aria-pressed={active}
                        accessibilityState={{ selected: active }}
                      >
                        <Text style={[base.chipText, active && base.chipTextActive]}>{m}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <CampoTexto
                  style={base.input}
                  value={moveMotivo}
                  onChangeText={setMoveMotivo}
                  placeholder="O escribe el motivo (ej: la lámpara está en reparación)"
                  placeholderTextColor={COLORS.mutedText}
                  accessibilityLabel="Motivo del cambio"
                />

                <Pressable
                  style={({ pressed }) => [
                    base.darkBtn,
                    styles.modalSaveBtn,
                    motivoVacio && base.btnDisabled,
                    pressed && base.pressed,
                  ]}
                  onPress={handleSaveMoved}
                  disabled={motivoVacio}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: motivoVacio }}
                  accessibilityHint={motivoVacio ? 'Indica primero el motivo' : undefined}
                  accessibilityLabel={
                    motivoVacio
                      ? 'Indica primero el motivo para aceptar'
                      : 'Confirmar nuevo sitio y motivo'
                  }
                >
                  <Text style={base.darkBtnText}>Aceptar</Text>
                </Pressable>
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
      );
}

      const styles = StyleSheet.create({
        cardBody: {
        flex: 1,
      gap: 8,
  },
      cardCenter: {
        flex: 1,
      justifyContent: 'center',
      gap: 8,
  },
      smallMuted: {
        fontSize: 14,
      fontFamily: 'AtkinsonHyperlegible_400Regular',
      color: COLORS.mutedText,
  },
      sideTitle: {
        flex: 1,
      fontSize: 18,
      fontFamily: 'AtkinsonHyperlegible_700Bold',
      color: COLORS.text,
  },
      sideText: {
        fontSize: 16,
      fontFamily: 'AtkinsonHyperlegible_400Regular',
      color: COLORS.mutedText,
      lineHeight: 23,
  },
      summaryDone: {
        backgroundColor: COLORS.successSoft,
      borderColor: COLORS.successSoft,
  },
      summaryNotified: {
        backgroundColor: COLORS.warningSoft,
      borderColor: COLORS.warningSoft,
  },
      okBtn: {
        backgroundColor: COLORS.successSoft,
  },
      okBtnText: {
        color: COLORS.success,
  },
      guestCard: {
        borderLeftWidth: 4,
      borderLeftColor: COLORS.accent,
  },
      guestItem: {
        backgroundColor: '#FAFAFA',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: COLORS.border,
      padding: 12,
      gap: 4,
  },
      guestItemName: {
        fontSize: 16,
      fontFamily: 'AtkinsonHyperlegible_400Regular',
      color: COLORS.text,
  },
      guestItemText: {
        fontSize: 15,
      fontFamily: 'AtkinsonHyperlegible_400Regular',
      color: COLORS.text,
  },
      guestTag: {
        backgroundColor: COLORS.accentSoft,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
  },
      guestTagText: {
        fontSize: 13,
      fontFamily: 'AtkinsonHyperlegible_400Regular',
      color: COLORS.accent,
  },
      saveBar: {
        backgroundColor: COLORS.card,
      borderTopWidth: 1,
      borderTopColor: COLORS.border,
      paddingHorizontal: 14,
      paddingVertical: 12,
  },
      saveBarInner: {
        width: '100%',
      maxWidth: 1280,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 12,
  },
      saveBarTitle: {
        fontSize: 17,
      fontFamily: 'AtkinsonHyperlegible_400Regular',
      color: COLORS.text,
  },
      saveBarHint: {
        fontSize: 14,
      fontFamily: 'AtkinsonHyperlegible_400Regular',
      color: COLORS.mutedText,
      marginTop: 2,
  },
      modalNotice: {
        flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      backgroundColor: COLORS.warningSoft,
      borderRadius: 8,
      padding: 12,
      marginBottom: 14,
  },
      modalNoticeText: {
        flex: 1,
      fontSize: 15,
      fontFamily: 'AtkinsonHyperlegible_400Regular',
      color: COLORS.warning,
      lineHeight: 21,
  },
      modalBody: {
        flexShrink: 1,
  },
      // En móvil, los botones de la barra de guardar se reparten el ancho
      phoneBtn: {
        flexGrow: 1,
      justifyContent: 'center',
  },
      modalList: {
        maxHeight: 280,
  },
      modalLabel: {
        fontSize: 16,
      fontFamily: 'AtkinsonHyperlegible_700Bold',
      color: COLORS.text,
      marginTop: 12,
      marginBottom: 8,
  },
      modalSaveBtn: {
        flex: 0,
      marginTop: 16,
      paddingVertical: BUTTON_PADDING_VERTICAL,
  },
});
