import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';

const COLORS = {
  background: '#F8F8F8',
  text: '#4A2D28',
  accent: '#BA0071',
  accentSoft: '#FDF2F8',
  card: '#FFFFFF',
  border: '#E8DED8',
  mutedText: '#876D68',
  lightGray: '#F0ECE9',
  danger: '#C62828',
  dangerSoft: '#FFEBEE',
  success: '#2E7D32',
  successSoft: '#E8F5E9',
  warning: '#B26A00',
  warningSoft: '#FFF8E1',
};

const ROOM_IMAGE = require('../../../assets/images/habitacion.jpg');
const BATHROOM_IMAGE = require('../../../assets/images/bano.jpg');

interface TipoLocalizacion {
  clave: string;
  nombre: string;
}

interface Localizacion {
  id: string;
  habitacion_id: string;
  tipo: string | null;
  nombre: string;
  descripcion_voz: string | null;
  nfc_uid: string | null;
  tipos_localizacion?: TipoLocalizacion | TipoLocalizacion[] | null;
}

interface Objeto {
  id: string;
  nombre: string;
  reserva_id: string | null;
}

interface Preferencia {
  id: string;
  reserva_id: string;
  objeto_id: string;
  localizacion_id: string;
  para_la_noche: boolean;
  estado: string;
  localizacion_actual_id: string | null;
  motivo: string | null;
  actualizado_en: string;
}

type ZoneFilter = 'todas' | 'habitacion' | 'bano';

function isBathroomLocation(loc: Localizacion): boolean {
  const tipoRel = Array.isArray(loc.tipos_localizacion)
    ? loc.tipos_localizacion[0]
    : loc.tipos_localizacion;
  const text = `${loc.tipo ?? ''} ${tipoRel?.clave ?? ''} ${tipoRel?.nombre ?? ''} ${loc.nombre}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return (
    text.includes('bano') ||
    text.includes('ducha') ||
    text.includes('lavabo') ||
    text.includes('aseo') ||
    text.includes('wc')
  );
}

function getTipoLabel(loc: Localizacion): string {
  const tipoRel = Array.isArray(loc.tipos_localizacion)
    ? loc.tipos_localizacion[0]
    : loc.tipos_localizacion;
  if (tipoRel?.nombre) return tipoRel.nombre;
  if (loc.tipo) return loc.tipo;
  return isBathroomLocation(loc) ? 'Baño' : 'Habitación';
}

function formatEstadoLabel(estado: string): string {
  return estado
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

export default function UserHomeScreen() {
  const { session, isLoading: authLoading, logout } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 760;

  const [objetos, setObjetos] = useState<Objeto[]>([]);
  const [localizaciones, setLocalizaciones] = useState<Localizacion[]>([]);
  const [preferencias, setPreferencias] = useState<Preferencia[]>([]);

  const [loadingData, setLoadingData] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>('todas');
  const [newObjectName, setNewObjectName] = useState('');
  const [addingObject, setAddingObject] = useState(false);

  const [pickerVisible, setPickerVisible] = useState(false);
  const [selectedObjeto, setSelectedObjeto] = useState<Objeto | null>(null);
  const [pickerZone, setPickerZone] = useState<ZoneFilter>('todas');

  const fetchData = useCallback(async () => {
    if (!session) return;

    setErrorMsg(null);
    try {
      const [locRes, objRes, prefRes] = await Promise.all([
        supabase
          .from('localizaciones')
          .select(`
            id,
            habitacion_id,
            tipo,
            nombre,
            descripcion_voz,
            nfc_uid,
            tipos_localizacion (
              clave,
              nombre
            )
          `)
          .eq('habitacion_id', session.habitacionId)
          .order('nombre', { ascending: true }),
        supabase
          .from('objetos')
          .select('id, nombre, reserva_id')
          .or(`reserva_id.eq.${session.reservaId},reserva_id.is.null`)
          .order('nombre', { ascending: true }),
        supabase
          .from('preferencias')
          .select(
            'id, reserva_id, objeto_id, localizacion_id, para_la_noche, estado, localizacion_actual_id, motivo, actualizado_en'
          )
          .eq('reserva_id', session.reservaId),
      ]);

      if (locRes.error) throw new Error(`Localizaciones: ${locRes.error.message}`);
      if (objRes.error) throw new Error(`Objetos: ${objRes.error.message}`);
      if (prefRes.error) throw new Error(`Preferencias: ${prefRes.error.message}`);

      setLocalizaciones((locRes.data as Localizacion[]) || []);
      setObjetos((objRes.data as Objeto[]) || []);
      setPreferencias((prefRes.data as Preferencia[]) || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al cargar los datos de tu habitación.');
    } finally {
      setLoadingData(false);
      setRefreshing(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      fetchData();
    }
  }, [session, fetchData]);

  const locMap = useMemo(() => {
    const map = new Map<string, Localizacion>();
    for (const loc of localizaciones) {
      map.set(loc.id, loc);
    }
    return map;
  }, [localizaciones]);

  const prefByObjetoId = useMemo(() => {
    const map = new Map<string, Preferencia>();
    for (const pref of preferencias) {
      map.set(pref.objeto_id, pref);
    }
    return map;
  }, [preferencias]);

  const roomLocations = useMemo(
    () => localizaciones.filter((l) => !isBathroomLocation(l)),
    [localizaciones]
  );

  const bathroomLocations = useMemo(
    () => localizaciones.filter((l) => isBathroomLocation(l)),
    [localizaciones]
  );

  const visibleLocations = useMemo(() => {
    if (zoneFilter === 'habitacion') return roomLocations;
    if (zoneFilter === 'bano') return bathroomLocations;
    return localizaciones;
  }, [zoneFilter, roomLocations, bathroomLocations, localizaciones]);

  const pickerLocations = useMemo(() => {
    if (pickerZone === 'habitacion') return roomLocations;
    if (pickerZone === 'bano') return bathroomLocations;
    return localizaciones;
  }, [pickerZone, roomLocations, bathroomLocations, localizaciones]);

  const assignedCountByZone = useMemo(() => {
    let room = 0;
    let bathroom = 0;
    for (const pref of preferencias) {
      const loc = locMap.get(pref.localizacion_id);
      if (!loc) continue;
      if (isBathroomLocation(loc)) bathroom += 1;
      else room += 1;
    }
    return { room, bathroom };
  }, [preferencias, locMap]);

  const objectsByLocationId = useMemo(() => {
    const map = new Map<string, Objeto[]>();
    const objById = new Map(objetos.map((o) => [o.id, o]));
    for (const pref of preferencias) {
      const obj = objById.get(pref.objeto_id);
      if (!obj) continue;
      const list = map.get(pref.localizacion_id) || [];
      list.push(obj);
      map.set(pref.localizacion_id, list);
    }
    return map;
  }, [preferencias, objetos]);

  const filteredObjetos = useMemo(() => {
    if (zoneFilter === 'todas') return objetos;
    return objetos.filter((obj) => {
      const pref = prefByObjetoId.get(obj.id);
      if (!pref) return true; // mostrar también los aún sin asignar
      const loc = locMap.get(pref.localizacion_id);
      if (!loc) return true;
      const isBath = isBathroomLocation(loc);
      return zoneFilter === 'bano' ? isBath : !isBath;
    });
  }, [objetos, zoneFilter, prefByObjetoId, locMap]);

  if (authLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.accent} />
        <Text style={styles.loadingText}>Cargando estancia...</Text>
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  const handleOpenPicker = (objeto: Objeto) => {
    setSelectedObjeto(objeto);
    setPickerZone(zoneFilter);
    setPickerVisible(true);
  };

  const handleSelectLocation = async (localizacion: Localizacion) => {
    if (!selectedObjeto || !session) return;
    const objetoId = selectedObjeto.id;
    const existing = prefByObjetoId.get(objetoId);

    setPickerVisible(false);
    setSavingId(objetoId);
    setErrorMsg(null);

    try {
      if (existing) {
        const { data, error } = await supabase
          .from('preferencias')
          .update({
            localizacion_id: localizacion.id,
            actualizado_en: new Date().toISOString(),
          })
          .eq('id', existing.id)
          .select()
          .single();

        if (error) throw error;
        setPreferencias((prev) =>
          prev.map((p) => (p.id === existing.id ? (data as Preferencia) : p))
        );
      } else {
        const { data, error } = await supabase
          .from('preferencias')
          .insert({
            reserva_id: session.reservaId,
            objeto_id: objetoId,
            localizacion_id: localizacion.id,
            para_la_noche: false,
          })
          .select()
          .single();

        if (error) throw error;
        setPreferencias((prev) => [...prev, data as Preferencia]);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo guardar la localización.');
    } finally {
      setSavingId(null);
      setSelectedObjeto(null);
    }
  };

  const handleToggleNight = async (objeto: Objeto, nextValue: boolean) => {
    const existing = prefByObjetoId.get(objeto.id);
    if (!existing) {
      handleOpenPicker(objeto);
      return;
    }

    setSavingId(objeto.id);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('preferencias')
        .update({
          para_la_noche: nextValue,
          actualizado_en: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select()
        .single();

      if (error) throw error;
      setPreferencias((prev) =>
        prev.map((p) => (p.id === existing.id ? (data as Preferencia) : p))
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo actualizar la preferencia nocturna.');
    } finally {
      setSavingId(null);
    }
  };

  const handleClearPreference = async (objeto: Objeto) => {
    const existing = prefByObjetoId.get(objeto.id);
    if (!existing) return;

    setSavingId(objeto.id);
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from('preferencias')
        .delete()
        .eq('id', existing.id);

      if (error) throw error;
      setPreferencias((prev) => prev.filter((p) => p.id !== existing.id));
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo quitar la localización.');
    } finally {
      setSavingId(null);
    }
  };

  const handleAddObject = async () => {
    const trimmed = newObjectName.trim();
    if (!trimmed || !session) return;

    setAddingObject(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('objetos')
        .insert({
          nombre: trimmed,
          reserva_id: session.reservaId,
        })
        .select('id, nombre, reserva_id')
        .single();

      if (error) throw error;
      setObjetos((prev) =>
        [...prev, data as Objeto].sort((a, b) => a.nombre.localeCompare(b.nombre))
      );
      setNewObjectName('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo añadir el objeto.');
    } finally {
      setAddingObject(false);
    }
  };

  const handleDeleteCustomObject = async (objeto: Objeto) => {
    if (objeto.reserva_id !== session.reservaId) return;

    setSavingId(objeto.id);
    setErrorMsg(null);
    try {
      const existingPref = prefByObjetoId.get(objeto.id);
      if (existingPref) {
        const { error: prefErr } = await supabase
          .from('preferencias')
          .delete()
          .eq('id', existingPref.id);
        if (prefErr) throw prefErr;
      }

      const { error } = await supabase.from('objetos').delete().eq('id', objeto.id);
      if (error) throw error;

      setPreferencias((prev) => prev.filter((p) => p.objeto_id !== objeto.id));
      setObjetos((prev) => prev.filter((o) => o.id !== objeto.id));
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo eliminar el objeto.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <View style={styles.root}>
      {/* Barra superior */}
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <View>
            <Text style={styles.brand}>MÉMORA</Text>
            <Text style={styles.roomBadge}>
              Habitación {session.habitacionNumero} · Reserva {session.reservaNumero}
            </Text>
          </View>

          <TouchableOpacity style={styles.logoutBtn} onPress={logout} activeOpacity={0.85}>
            <Text style={styles.logoutText}>Cerrar Sesión</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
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
        <View style={styles.pageContainer}>
          {/* Encabezado */}
          <View style={styles.introSection}>
            <Text style={styles.pageTitle}>Organiza tus pertenencias</Text>
            <Text style={styles.pageSubtitle}>
              Explora los espacios de tu habitación y del baño y elige dónde quieres que se coloque
              cada objeto durante tu estancia ({session.entrada} — {session.salida}).
            </Text>
          </View>

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{errorMsg}</Text>
              <TouchableOpacity onPress={fetchData} style={styles.retryBtn}>
                <Text style={styles.retryText}>Reintentar</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Fotos de Habitación y Baño */}
          <Text style={styles.sectionTitle}>Espacios de tu estancia</Text>
          <View style={[styles.photosGrid, isWide && styles.photosGridWide]}>
            <Pressable
              style={[
                styles.photoCard,
                isWide && styles.photoCardWide,
                zoneFilter === 'habitacion' && styles.photoCardActive,
              ]}
              onPress={() =>
                setZoneFilter((prev) => (prev === 'habitacion' ? 'todas' : 'habitacion'))
              }
            >
              <Image source={ROOM_IMAGE} style={styles.photoImage} resizeMode="cover" />
              <View style={styles.photoOverlay}>
                <View style={styles.photoHeaderRow}>
                  <Text style={styles.photoTitle}>Habitación</Text>
                  <View style={styles.photoPill}>
                    <Text style={styles.photoPillText}>
                      {roomLocations.length} zonas · {assignedCountByZone.room} objetos
                    </Text>
                  </View>
                </View>
                <Text style={styles.photoHint}>
                  {zoneFilter === 'habitacion'
                    ? 'Mostrando habitación (toca para ver todo)'
                    : 'Toca para filtrar zonas de la habitación'}
                </Text>
              </View>
            </Pressable>

            <Pressable
              style={[
                styles.photoCard,
                isWide && styles.photoCardWide,
                zoneFilter === 'bano' && styles.photoCardActive,
              ]}
              onPress={() => setZoneFilter((prev) => (prev === 'bano' ? 'todas' : 'bano'))}
            >
              <Image source={BATHROOM_IMAGE} style={styles.photoImage} resizeMode="cover" />
              <View style={styles.photoOverlay}>
                <View style={styles.photoHeaderRow}>
                  <Text style={styles.photoTitle}>Baño</Text>
                  <View style={styles.photoPill}>
                    <Text style={styles.photoPillText}>
                      {bathroomLocations.length} zonas · {assignedCountByZone.bathroom} objetos
                    </Text>
                  </View>
                </View>
                <Text style={styles.photoHint}>
                  {zoneFilter === 'bano'
                    ? 'Mostrando baño (toca para ver todo)'
                    : 'Toca para filtrar zonas del baño'}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Filtro rápido */}
          <View style={styles.filterRow}>
            {(
              [
                { key: 'todas', label: `Todas (${localizaciones.length})` },
                { key: 'habitacion', label: `Habitación (${roomLocations.length})` },
                { key: 'bano', label: `Baño (${bathroomLocations.length})` },
              ] as const
            ).map((tab) => {
              const active = zoneFilter === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setZoneFilter(tab.key)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {loadingData ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="large" color={COLORS.accent} />
              <Text style={styles.loadingText}>Cargando objetos y localizaciones...</Text>
            </View>
          ) : (
            <View style={[styles.mainColumns, isWide && styles.mainColumnsWide]}>
              {/* Columna de Objetos */}
              <View style={[styles.column, isWide && styles.columnMain]}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Tus Objetos ({filteredObjetos.length})</Text>
                </View>

                {/* Añadir nuevo objeto */}
                <View style={styles.addObjectCard}>
                  <TextInput
                    style={styles.addInput}
                    value={newObjectName}
                    onChangeText={setNewObjectName}
                    placeholder="Añadir objeto personal (ej: Gafas, Cargador...)"
                    placeholderTextColor={COLORS.mutedText}
                    onSubmitEditing={handleAddObject}
                    returnKeyType="done"
                  />
                  <TouchableOpacity
                    style={[
                      styles.addBtn,
                      (!newObjectName.trim() || addingObject) && styles.btnDisabled,
                    ]}
                    onPress={handleAddObject}
                    disabled={!newObjectName.trim() || addingObject}
                    activeOpacity={0.85}
                  >
                    {addingObject ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.addBtnText}>+ Añadir</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {filteredObjetos.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>No hay objetos registrados</Text>
                    <Text style={styles.emptySubtitle}>
                      Añade un objeto arriba para indicar dónde prefieres guardarlo.
                    </Text>
                  </View>
                ) : (
                  filteredObjetos.map((obj) => {
                    const pref = prefByObjetoId.get(obj.id);
                    const assignedLoc = pref ? locMap.get(pref.localizacion_id) : undefined;
                    const isSaving = savingId === obj.id;
                    const isCustom = obj.reserva_id === session.reservaId;

                    return (
                      <View key={obj.id} style={styles.objectCard}>
                        <View style={styles.objectTopRow}>
                          <View style={styles.objectTitleWrap}>
                            <Text style={styles.objectName}>{obj.nombre}</Text>
                            {isCustom ? (
                              <View style={styles.customTag}>
                                <Text style={styles.customTagText}>Personal</Text>
                              </View>
                            ) : null}
                          </View>

                          {pref ? (
                            <View style={styles.estadoBadge}>
                              <Text style={styles.estadoBadgeText}>
                                {formatEstadoLabel(pref.estado)}
                              </Text>
                            </View>
                          ) : (
                            <View style={styles.unassignedBadge}>
                              <Text style={styles.unassignedBadgeText}>Sin asignar</Text>
                            </View>
                          )}
                        </View>

                        {/* Localización actual */}
                        <View style={styles.locationBox}>
                          {assignedLoc ? (
                            <View style={styles.assignedRow}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.assignedLabel}>
                                  {isBathroomLocation(assignedLoc) ? 'Baño' : 'Habitación'} ·{' '}
                                  {getTipoLabel(assignedLoc)}
                                </Text>
                                <Text style={styles.assignedName}>{assignedLoc.nombre}</Text>
                                {assignedLoc.descripcion_voz ? (
                                  <Text style={styles.assignedDesc}>
                                    {assignedLoc.descripcion_voz}
                                  </Text>
                                ) : null}
                              </View>
                            </View>
                          ) : (
                            <Text style={styles.noLocationText}>
                              Aún no has elegido dónde colocar este objeto.
                            </Text>
                          )}
                        </View>

                        {pref?.motivo ? (
                          <Text style={styles.motivoText}>Nota: {pref.motivo}</Text>
                        ) : null}

                        {/* Acciones */}
                        <View style={styles.objectActionsRow}>
                          <TouchableOpacity
                            style={styles.chooseLocationBtn}
                            onPress={() => handleOpenPicker(obj)}
                            disabled={isSaving}
                            activeOpacity={0.85}
                          >
                            {isSaving ? (
                              <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                              <Text style={styles.chooseLocationBtnText}>
                                {assignedLoc ? 'Cambiar localización' : 'Elegir localización'}
                              </Text>
                            )}
                          </TouchableOpacity>

                          {pref ? (
                            <View style={styles.nightSwitchWrap}>
                              <Text style={styles.nightLabel}>Para la noche</Text>
                              <Switch
                                value={pref.para_la_noche}
                                onValueChange={(val) => handleToggleNight(obj, val)}
                                trackColor={{ false: '#D8CFCB', true: '#E699C7' }}
                                thumbColor={pref.para_la_noche ? COLORS.accent : '#FFFFFF'}
                                disabled={isSaving}
                              />
                            </View>
                          ) : null}

                          {pref ? (
                            <TouchableOpacity
                              style={styles.iconActionBtn}
                              onPress={() => handleClearPreference(obj)}
                              disabled={isSaving}
                            >
                              <Text style={styles.iconActionText}>Quitar</Text>
                            </TouchableOpacity>
                          ) : null}

                          {isCustom ? (
                            <TouchableOpacity
                              style={[styles.iconActionBtn, styles.deleteBtn]}
                              onPress={() => handleDeleteCustomObject(obj)}
                              disabled={isSaving}
                            >
                              <Text style={styles.deleteBtnText}>Eliminar</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </View>
                    );
                  })
                )}
              </View>

              {/* Columna de Localizaciones disponibles */}
              <View style={[styles.column, isWide && styles.columnSide]}>
                <Text style={styles.sectionTitle}>
                  Localizaciones disponibles ({visibleLocations.length})
                </Text>

                {visibleLocations.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>Sin localizaciones</Text>
                    <Text style={styles.emptySubtitle}>
                      No hay localizaciones configuradas en esta zona para la habitación{' '}
                      {session.habitacionNumero}.
                    </Text>
                  </View>
                ) : (
                  visibleLocations.map((loc) => {
                    const placedObjects = objectsByLocationId.get(loc.id) || [];
                    const isBath = isBathroomLocation(loc);

                    return (
                      <View key={loc.id} style={styles.locCard}>
                        <View style={styles.locHeader}>
                          <Text style={styles.locName}>{loc.nombre}</Text>
                          <View
                            style={[
                              styles.zoneTag,
                              isBath ? styles.zoneTagBath : styles.zoneTagRoom,
                            ]}
                          >
                            <Text
                              style={[
                                styles.zoneTagText,
                                isBath ? styles.zoneTagTextBath : styles.zoneTagTextRoom,
                              ]}
                            >
                              {isBath ? 'Baño' : 'Habitación'}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.locType}>{getTipoLabel(loc)}</Text>
                        {loc.descripcion_voz ? (
                          <Text style={styles.locDesc}>{loc.descripcion_voz}</Text>
                        ) : null}

                        {placedObjects.length > 0 ? (
                          <View style={styles.placedList}>
                            {placedObjects.map((o) => (
                              <View key={o.id} style={styles.placedChip}>
                                <Text style={styles.placedChipText}>{o.nombre}</Text>
                              </View>
                            ))}
                          </View>
                        ) : (
                          <Text style={styles.locEmpty}>Sin objetos asignados</Text>
                        )}
                      </View>
                    );
                  })
                )}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal para elegir localización */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>¿Dónde quieres colocarlo?</Text>
                <Text style={styles.modalSubtitle}>{selectedObjeto?.nombre}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setPickerVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseText}>Cerrar</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalFilterRow}>
              {(
                [
                  { key: 'todas', label: 'Todas' },
                  { key: 'habitacion', label: 'Habitación' },
                  { key: 'bano', label: 'Baño' },
                ] as const
              ).map((tab) => {
                const active = pickerZone === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setPickerZone(tab.key)}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <ScrollView style={styles.modalList}>
              {pickerLocations.length === 0 ? (
                <Text style={styles.emptySubtitle}>
                  No hay localizaciones disponibles en esta zona.
                </Text>
              ) : (
                pickerLocations.map((loc) => {
                  const currentPref = selectedObjeto
                    ? prefByObjetoId.get(selectedObjeto.id)
                    : undefined;
                  const isSelected = currentPref?.localizacion_id === loc.id;
                  const isBath = isBathroomLocation(loc);

                  return (
                    <TouchableOpacity
                      key={loc.id}
                      style={[styles.modalLocItem, isSelected && styles.modalLocItemSelected]}
                      onPress={() => handleSelectLocation(loc)}
                      activeOpacity={0.8}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={styles.modalLocTop}>
                          <Text style={styles.modalLocName}>{loc.nombre}</Text>
                          <Text style={styles.modalLocZone}>
                            {isBath ? 'Baño' : 'Habitación'} · {getTipoLabel(loc)}
                          </Text>
                        </View>
                        {loc.descripcion_voz ? (
                          <Text style={styles.modalLocDesc}>{loc.descripcion_voz}</Text>
                        ) : null}
                      </View>
                      {isSelected ? (
                        <Text style={styles.selectedCheck}>Actual</Text>
                      ) : (
                        <Text style={styles.selectArrow}>Elegir →</Text>
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  center: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.mutedText,
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
  },
  topBar: {
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  topBarInner: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  brand: {
    fontSize: 20,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
    letterSpacing: 3,
  },
  roomBadge: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: COLORS.lightGray,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  logoutText: {
    color: COLORS.text,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    fontSize: 13,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  pageContainer: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
  },
  introSection: {
    marginBottom: 20,
  },
  pageTitle: {
    fontSize: 26,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
    marginBottom: 6,
  },
  pageSubtitle: {
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    lineHeight: 22,
  },
  errorBanner: {
    backgroundColor: COLORS.dangerSoft,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.danger,
    borderRadius: 10,
    padding: 14,
    marginBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  errorBannerText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
  },
  retryBtn: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  photosGrid: {
    gap: 16,
    marginBottom: 16,
  },
  photosGridWide: {
    flexDirection: 'row',
  },
  photoCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  photoCardWide: {
    flex: 1,
  },
  photoCardActive: {
    borderColor: COLORS.accent,
  },
  photoImage: {
    width: '100%',
    height: 210,
    backgroundColor: COLORS.lightGray,
  },
  photoOverlay: {
    padding: 14,
    backgroundColor: COLORS.card,
  },
  photoHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  photoTitle: {
    fontSize: 18,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  photoPill: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  photoPillText: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
  },
  photoHint: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 22,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  filterChipText: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  loadingCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  mainColumns: {
    gap: 24,
  },
  mainColumnsWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  column: {
    width: '100%',
  },
  columnMain: {
    flex: 1.35,
  },
  columnSide: {
    flex: 1,
  },
  addObjectCard: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
    backgroundColor: COLORS.card,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'web' ? 10 : 8,
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.text,
    backgroundColor: '#FAFAFA',
  },
  addBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.55,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
  },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    textAlign: 'center',
    lineHeight: 19,
  },
  objectCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  objectTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  objectTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  objectName: {
    fontSize: 17,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  customTag: {
    backgroundColor: COLORS.lightGray,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  customTagText: {
    fontSize: 11,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.mutedText,
  },
  estadoBadge: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  estadoBadgeText: {
    fontSize: 11,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
  },
  unassignedBadge: {
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  unassignedBadgeText: {
    fontSize: 11,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.warning,
  },
  locationBox: {
    backgroundColor: '#FAF7F5',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  assignedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  assignedLabel: {
    fontSize: 11,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  assignedName: {
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  assignedDesc: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    marginTop: 2,
  },
  noLocationText: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
  },
  motivoText: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular_Italic',
    color: COLORS.mutedText,
    marginBottom: 10,
  },
  objectActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  chooseLocationBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  chooseLocationBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
  },
  nightSwitchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 'auto',
  },
  nightLabel: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  iconActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: COLORS.lightGray,
  },
  iconActionText: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  deleteBtn: {
    backgroundColor: COLORS.dangerSoft,
  },
  deleteBtnText: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.danger,
  },
  locCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  locHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  locName: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  zoneTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  zoneTagRoom: {
    backgroundColor: COLORS.accentSoft,
  },
  zoneTagBath: {
    backgroundColor: '#E3F2FD',
  },
  zoneTagText: {
    fontSize: 11,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
  },
  zoneTagTextRoom: {
    color: COLORS.accent,
  },
  zoneTagTextBath: {
    color: '#1565C0',
  },
  locType: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    marginBottom: 4,
  },
  locDesc: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.text,
    marginBottom: 8,
  },
  placedList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  placedChip: {
    backgroundColor: COLORS.lightGray,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  placedChipText: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  locEmpty: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular_Italic',
    color: COLORS.mutedText,
    marginTop: 4,
  },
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
    maxHeight: '82%',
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
  modalFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  modalList: {
    maxHeight: 380,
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
  modalLocTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  modalLocName: {
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  modalLocZone: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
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
  selectArrow: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
  },
});
