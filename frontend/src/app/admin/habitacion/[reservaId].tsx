import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../../services/supabase';
import { useAdminSession } from '../../../hooks/use-admin-session';
import { COLORS, base } from '../../../constants/memora-styles';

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
  habitaciones: Rel<{ numero: string; mapa_voz: string | null }>;
}

const PREF_COLUMNS =
  'id, objeto_id, localizacion_id, localizacion_actual_id, estado, motivo, actualizado_en, cambiado_por, aviso_admin';

const ESTADO_OBJETO: Record<string, { label: string; color: string; bg: string }> = {
  en_sitio: { label: 'En su sitio', color: COLORS.success, bg: COLORS.successSoft },
  fuera_de_sitio: { label: 'Fuera de sitio', color: COLORS.warning, bg: COLORS.warningSoft },
  sin_verificar: { label: 'Sin verificar', color: COLORS.mutedText, bg: COLORS.lightGray },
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

export default function AdminHabitacionDetalleScreen() {
  const router = useRouter();
  const { reservaId } = useLocalSearchParams<{ reservaId: string }>();
  const { user, checking } = useAdminSession();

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

  // Modal "Lo he movido"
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
          .select('numero, estado, entrada, salida, habitacion_id, habitaciones ( numero, mapa_voz )')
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
        (objMap.get(a.objeto_id)?.nombre ?? '').localeCompare(objMap.get(b.objeto_id)?.nombre ?? '')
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
          `Se ha avisado al huésped de ${nuevosAvisos} ${
            nuevosAvisos === 1 ? 'objeto que no está' : 'objetos que no están'
          } en su sitio.`
        );
      } else if (avisados === 0) {
        partes.push('Todos los objetos están en su sitio.');
      }
      if (confirmados > 0) {
        partes.push(
          `${confirmados} ${
            confirmados === 1 ? 'aviso del huésped marcado' : 'avisos del huésped marcados'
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

  return (
    <View style={base.root}>
      {/* Barra superior */}
      <View style={base.topBar}>
        <View style={base.topBarInner}>
          <View>
            <Text style={base.brand}>MÉMORA</Text>
            <Text style={base.roomBadge}>
              {reserva
                ? `Habitación ${habitacion?.numero ?? '---'} · Reserva ${reserva.numero}`
                : 'Panel de Administración · Limpieza'}
            </Text>
          </View>

          <TouchableOpacity
            style={base.logoutBtn}
            onPress={goBack}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Volver al listado de habitaciones"
          >
            <Text style={base.logoutText}>← Habitaciones</Text>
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
              Habitación {habitacion?.numero ?? ''}
            </Text>
            <Text style={base.pageSubtitle}>
              El huésped necesita encontrar estos objetos exactamente donde los ha indicado
              {reserva ? ` (${reserva.entrada} — ${reserva.salida})` : ''}. Al terminar la
              limpieza o la reparación, comprueba cada objeto. Si alguno no puede volver a su
              sitio, indícalo y se avisará al huésped de dónde está.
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

          {successMsg ? (
            <View style={styles.successBanner} accessibilityRole="alert">
              <Text style={styles.successBannerText}>{successMsg}</Text>
            </View>
          ) : null}

          {loading ? (
            <View style={base.loadingCard}>
              <ActivityIndicator size="large" color={COLORS.accent} />
              <Text style={base.loadingText}>Cargando preferencias...</Text>
            </View>
          ) : (
            <>
              {habitacion?.mapa_voz ? (
                <View style={[base.card, styles.mapCard]}>
                  <Text style={styles.mapLabel}>Distribución de la habitación</Text>
                  <Text style={styles.mapText}>{habitacion.mapa_voz}</Text>
                </View>
              ) : null}

              {/* Avisos del huésped */}
              {avisosHuesped.length > 0 ? (
                <View
                  style={[base.card, styles.guestCard]}
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                >
                  <Text style={styles.guestTitle}>
                    {avisosHuesped.length === 1
                      ? 'El huésped ha avisado de 1 cambio'
                      : `El huésped ha avisado de ${avisosHuesped.length} cambios`}
                  </Text>
                  <Text style={styles.guestSubtitle}>
                    Tenlo en cuenta al revisar la habitación. Se marcarán como vistos al guardar
                    la revisión.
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
                        accessibilityLabel={`${nombre}. ${texto}.${
                          p.motivo ? ` Motivo: ${p.motivo}.` : ''
                        }`}
                      >
                        <Text style={styles.guestItemName}>{nombre}</Text>
                        <Text style={styles.guestItemText}>
                          {texto}
                          {p.motivo ? ` · ${p.motivo}` : ''}
                        </Text>
                        <Text style={styles.revisionText}>
                          {formatRevision(p.actualizado_en)}
                        </Text>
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
                    styles.summaryCard,
                    pendientes === 0 &&
                      cambios.length === 0 &&
                      (avisados === 0 ? styles.summaryDone : styles.summaryNotified),
                  ]}
                  accessibilityLiveRegion="polite"
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.summaryTitle}>
                      {pendientes > 0
                        ? `${pendientes} de ${preferencias.length} objetos por revisar`
                        : cambios.length > 0
                          ? 'Revisión lista para guardar'
                          : avisados === 0
                            ? 'Habitación verificada'
                            : 'Habitación revisada'}
                    </Text>
                    <Text style={styles.summaryText}>
                      {pendientes > 0
                        ? 'Revisa cada objeto. No se enviará nada hasta que pulses «Guardar revisión».'
                        : cambios.length > 0
                          ? `Pulsa «Guardar revisión» para enviar los cambios${
                              nuevosAvisos > 0
                                ? ` y avisar al huésped de ${nuevosAvisos} ${
                                    nuevosAvisos === 1 ? 'objeto' : 'objetos'
                                  }`
                                : ''
                            }.`
                          : avisados === 0
                            ? 'Todos los objetos están en el lugar acordado con el huésped.'
                            : `${avisados} ${
                                avisados === 1 ? 'objeto no está' : 'objetos no están'
                              } en su sitio. El huésped ha sido avisado de dónde ${
                                avisados === 1 ? 'está' : 'están'
                              }.`}
                    </Text>
                  </View>
                  {pendientes > 0 ? (
                    <TouchableOpacity
                      style={styles.okBtn}
                      onPress={handleMarkAllEnSitio}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel="Marcar todos los objetos pendientes como en su sitio"
                    >
                      <Text style={styles.okBtnText}>
                        {avisados > 0 ? '✓ El resto en su sitio' : '✓ Todo en su sitio'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}

              <Text style={base.sectionTitle}>Objetos del huésped ({lista.length})</Text>

              {lista.length === 0 ? (
                <View style={base.emptyCard}>
                  <Text style={base.emptyTitle}>Sin preferencias</Text>
                  <Text style={base.emptySubtitle}>
                    El huésped no ha marcado ubicaciones en esta habitación.
                  </Text>
                </View>
              ) : (
                <View style={styles.objectGrid}>
                    {lista.map((p) => {
                      const nombre = objMap.get(p.objeto_id)?.nombre ?? 'Objeto';
                      const loc = locMap.get(p.localizacion_id);
                      const estado = ESTADO_OBJETO[p.estado] ?? {
                        label: p.estado.replace(/_/g, ' '),
                        color: COLORS.mutedText,
                        bg: COLORS.lightGray,
                      };
                      const actual = p.localizacion_actual_id
                        ? locMap.get(p.localizacion_actual_id)?.nombre
                        : undefined;
                      const sinGuardar = cambios.some((c) => c.id === p.id);

                      return (
                        <View key={p.id} style={[base.card, styles.objectCard]}>
                          <View
                            accessible
                            accessibilityLabel={`${nombre}. Su sitio: ${
                              loc?.nombre ?? 'sin indicar'
                            }${loc?.descripcion_voz ? `, ${loc.descripcion_voz}` : ''}. ${
                              estado.label
                            }.${actual ? ` Ahora está en ${actual}.` : ''}${
                              p.motivo ? ` Motivo: ${p.motivo}.` : ''
                            }`}
                          >
                            <View style={styles.objectTopRow}>
                              <View style={styles.objectTitleWrap}>
                                <Text style={styles.objectName}>{nombre}</Text>
                                {p.aviso_admin ? (
                                  <View style={styles.guestTag}>
                                    <Text style={styles.guestTagText}>Cambiado por el huésped</Text>
                                  </View>
                                ) : null}
                                {sinGuardar ? (
                                  <View style={styles.draftTag}>
                                    <Text style={styles.draftTagText}>Sin guardar</Text>
                                  </View>
                                ) : null}
                              </View>
                              <View style={[styles.estadoBadge, { backgroundColor: estado.bg }]}>
                                <Text style={[styles.estadoText, { color: estado.color }]}>
                                  {estado.label}
                                </Text>
                              </View>
                            </View>

                            <Text style={styles.objectPlace}>
                              <Text style={styles.objectPlaceName}>
                                {loc?.nombre ?? 'Sin sitio indicado'}
                              </Text>
                              {loc?.descripcion_voz ? ` · ${loc.descripcion_voz}` : ''}
                            </Text>
                          </View>

                          {p.estado === 'fuera_de_sitio' ? (
                            <Text style={styles.movedText}>
                              {actual ? `Ahora está en: ${actual}` : 'Fuera de la habitación'}
                              {p.motivo ? ` · Motivo: ${p.motivo}` : ''}
                            </Text>
                          ) : null}

                          {!sinGuardar && p.estado !== 'sin_verificar' ? (
                            <Text style={styles.revisionText}>
                              Última revisión: {formatRevision(p.actualizado_en)}
                            </Text>
                          ) : null}

                          <View style={styles.actionsRow}>
                              <>
                                <TouchableOpacity
                                  style={[
                                    styles.okBtn,
                                    p.estado === 'en_sitio' && styles.okBtnActive,
                                  ]}
                                  onPress={() => handleMarkEnSitio(p)}
                                  disabled={p.estado === 'en_sitio'}
                                  activeOpacity={0.85}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: p.estado === 'en_sitio' }}
                                  accessibilityLabel={`${nombre}: está en su sitio`}
                                >
                                  <Text
                                    style={[
                                      styles.okBtnText,
                                      p.estado === 'en_sitio' && styles.okBtnTextActive,
                                    ]}
                                  >
                                    ✓ Está en su sitio
                                  </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                  style={[
                                    styles.secondaryBtn,
                                    p.estado === 'fuera_de_sitio' && styles.secondaryBtnActive,
                                  ]}
                                  onPress={() => openMoveModal(p)}
                                  activeOpacity={0.85}
                                  accessibilityRole="button"
                                  accessibilityLabel={
                                    p.estado === 'fuera_de_sitio'
                                      ? `${nombre}: editar el cambio de sitio`
                                      : `${nombre}: cambiar de sitio e indicar el motivo`
                                  }
                                >
                                  <Text style={styles.secondaryBtnText}>
                                    {p.estado === 'fuera_de_sitio'
                                      ? 'Editar cambio'
                                      : 'Cambiar de sitio'}
                                  </Text>
                                </TouchableOpacity>
                              </>
                          </View>
                        </View>
                      );
                    })}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* Barra inferior: guardar la revisión completa */}
      {!loading && preferencias.length > 0 ? (
        <View style={styles.saveBar}>
          <View style={styles.saveBarInner}>
            <View style={{ flex: 1 }}>
              <Text style={styles.saveBarTitle}>
                {cambios.length === 0
                  ? avisosHuesped.length > 0
                    ? 'Avisos del huésped por confirmar'
                    : 'Sin cambios pendientes'
                  : `${cambios.length} ${cambios.length === 1 ? 'cambio' : 'cambios'} sin guardar`}
              </Text>
              {avisosHuesped.length > 0 && pendientes === 0 ? (
                <Text style={styles.saveBarHint}>
                  Al guardar se marcarán como vistos {avisosHuesped.length}{' '}
                  {avisosHuesped.length === 1 ? 'aviso' : 'avisos'} del huésped.
                </Text>
              ) : null}
              {pendientes > 0 ? (
                <Text style={styles.saveBarHint}>
                  Revisa los {pendientes} objetos que faltan para poder guardar.
                </Text>
              ) : null}
            </View>

            {cambios.length > 0 ? (
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={handleDescartar}
                disabled={savingAll}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Descartar los cambios sin guardar"
              >
                <Text style={styles.secondaryBtnText}>Descartar</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[styles.primaryBtn, !puedeGuardar && styles.btnDisabled]}
              onPress={handleGuardarRevision}
              disabled={!puedeGuardar}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ disabled: !puedeGuardar }}
              accessibilityLabel={
                nuevosAvisos > 0 ? 'Guardar revisión y avisar al huésped' : 'Guardar revisión'
              }
              accessibilityHint={
                pendientes > 0 ? `Faltan ${pendientes} objetos por revisar` : undefined
              }
            >
              {savingAll ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {nuevosAvisos > 0 ? 'Guardar y avisar al huésped' : 'Guardar revisión'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Modal "Lo he movido" */}
      <Modal
        visible={movePref !== null}
        transparent
        animationType="fade"
        onRequestClose={closeMoveModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle} accessibilityRole="header">
                  ¿Dónde lo has dejado?
                </Text>
                <Text style={styles.modalSubtitle}>{moveObjName}</Text>
              </View>
              <TouchableOpacity
                onPress={closeMoveModal}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
              >
                <Text style={styles.modalCloseText}>Cerrar</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalNotice}>
              <Text style={styles.modalNoticeText}>
                Al guardar la revisión se avisará al huésped de dónde está el objeto y por qué no
                está en su sitio.
              </Text>
            </View>

            <ScrollView style={styles.modalList}>
              <TouchableOpacity
                style={[styles.modalLocItem, moveLocId === null && styles.modalLocItemSelected]}
                onPress={() => setMoveLocId(null)}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{ checked: moveLocId === null }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalLocName}>Fuera de la habitación</Text>
                  <Text style={styles.modalLocDesc}>
                    Retirado para limpiar, reparar o reponer
                  </Text>
                </View>
                {moveLocId === null ? <Text style={styles.selectedCheck}>Elegido</Text> : null}
              </TouchableOpacity>

              {moveOptions.map((loc) => {
                const selected = moveLocId === loc.id;
                return (
                  <TouchableOpacity
                    key={loc.id}
                    style={[styles.modalLocItem, selected && styles.modalLocItemSelected]}
                    onPress={() => setMoveLocId(loc.id)}
                    activeOpacity={0.8}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalLocName}>{loc.nombre}</Text>
                      {loc.descripcion_voz ? (
                        <Text style={styles.modalLocDesc}>{loc.descripcion_voz}</Text>
                      ) : null}
                    </View>
                    {selected ? <Text style={styles.selectedCheck}>Elegido</Text> : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.modalLabel}>Motivo (obligatorio, lo leerá el huésped)</Text>
            <View style={styles.chipRow}>
              {MOTIVOS_RAPIDOS.map((m) => {
                const active = moveMotivo === m;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setMoveMotivo(m)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{m}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TextInput
              style={styles.input}
              value={moveMotivo}
              onChangeText={setMoveMotivo}
              placeholder="O escribe el motivo (ej: la lámpara está en reparación)"
              placeholderTextColor={COLORS.mutedText}
              accessibilityLabel="Motivo del cambio"
            />

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                styles.modalSaveBtn,
                !moveMotivo.trim() && styles.btnDisabled,
              ]}
              onPress={handleSaveMoved}
              disabled={!moveMotivo.trim()}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ disabled: !moveMotivo.trim() }}
              accessibilityHint={!moveMotivo.trim() ? 'Indica primero el motivo' : undefined}
            >
              <Text style={styles.primaryBtnText}>Aceptar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  mapCard: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentSoft,
    marginBottom: 16,
  },
  mapLabel: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
    marginBottom: 6,
  },
  mapText: {
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.text,
    lineHeight: 22,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
    marginBottom: 22,
  },
  summaryDone: {
    borderLeftColor: COLORS.success,
    backgroundColor: COLORS.successSoft,
  },
  successBanner: {
    backgroundColor: COLORS.successSoft,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.success,
    borderRadius: 10,
    padding: 14,
    marginBottom: 18,
  },
  successBannerText: {
    color: COLORS.success,
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
  },
  guestCard: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accent,
    borderLeftWidth: 4,
    marginBottom: 16,
  },
  guestTitle: {
    fontSize: 16,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
  },
  guestSubtitle: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.text,
    marginTop: 2,
    marginBottom: 8,
  },
  guestItem: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginTop: 8,
  },
  guestItemName: {
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  guestItemText: {
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.text,
    marginTop: 2,
  },
  guestTag: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  guestTagText: {
    fontSize: 11,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: '#FFFFFF',
  },
  draftTag: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  draftTagText: {
    fontSize: 11,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
  },
  saveBar: {
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  saveBarInner: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  saveBarTitle: {
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  saveBarHint: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    marginTop: 2,
  },
  summaryNotified: {
    borderLeftColor: COLORS.warning,
    backgroundColor: COLORS.warningSoft,
  },
  summaryTitle: {
    fontSize: 16,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
    marginBottom: 2,
  },
  summaryText: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
  },
  objectGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  objectCard: {
    flexGrow: 1,
    flexBasis: 320,
    marginBottom: 0,
  },
  objectPlace: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    marginTop: 4,
  },
  objectPlaceName: {
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  objectTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  objectTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    flexShrink: 1,
  },
  objectName: {
    fontSize: 18,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  estadoBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  estadoText: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
  },
  movedText: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.warning,
    marginTop: 8,
  },
  revisionText: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    marginTop: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  okBtn: {
    borderWidth: 1,
    borderColor: COLORS.success,
    backgroundColor: COLORS.card,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  okBtnActive: {
    backgroundColor: COLORS.successSoft,
  },
  okBtnText: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.success,
  },
  okBtnTextActive: {
    color: COLORS.success,
  },
  secondaryBtn: {
    backgroundColor: COLORS.lightGray,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  secondaryBtnActive: {
    borderColor: COLORS.warning,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  primaryBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  // Modal (mismo estilo que el selector del huésped)
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    width: '100%',
    maxWidth: 520,
    maxHeight: '88%',
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  modalSubtitle: {
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
    marginTop: 2,
  },
  modalCloseBtn: {
    backgroundColor: COLORS.lightGray,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  modalCloseText: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  modalNotice: {
    backgroundColor: COLORS.warningSoft,
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
  },
  modalNoticeText: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.warning,
    lineHeight: 19,
  },
  modalList: {
    maxHeight: 280,
  },
  modalLocItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    backgroundColor: '#FAFAFA',
  },
  modalLocItemSelected: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  modalLocName: {
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  modalLocDesc: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
  },
  selectedCheck: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
  },
  modalLabel: {
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
    marginTop: 12,
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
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
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  chipText: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.text,
    backgroundColor: '#FAFAFA',
  },
  modalSaveBtn: {
    marginTop: 16,
  },
});
