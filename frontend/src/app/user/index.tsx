import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Image as ExpoImage } from "expo-image";
import { MaterialIcons } from "@expo/vector-icons";
import * as Speech from 'expo-speech';
import { useAuth } from "../../context/AuthContext";
import { useCuentaHuesped } from "../../hooks/use-cuenta-huesped";
import { supabase } from "../../services/supabase";

const COLORS = {
  background: "#F5F3F0",
  text: "#4A2D28",
  accent: "#BA0071",
  accentSoft: "#FDF2F8",
  card: "#FFFFFF",
  border: "#DDD5CE",
  mutedText: "#63504B",
  lightGray: "#ECE7E2",
  danger: "#C62828",
  dangerSoft: "#FFEBEE",
  success: "#2E7D32",
  successSoft: "#E8F5E9",
  warning: "#8A4F00",
  warningSoft: "#FFF8E1",
};

const ROOM_IMAGE = require("../../../assets/images/habitacion.jpg");
const LOGO_IMAGE = require("../../../assets/images/logo.svg");
const BATHROOM_IMAGE = require("../../../assets/images/bano.jpg");

interface Localizacion {
  id: string;
  habitacion_id: string;
  tipo?: string | null;
  nombre: string;
  descripcion_voz: string | null;
  nfc_uid: string | null;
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
  estado: string;
  localizacion_actual_id: string | null;
  motivo: string | null;
  actualizado_en: string;
}

type ZoneFilter = "todas" | "habitacion" | "bano";

function isBathroomLocation(loc: Localizacion): boolean {
  const text = `${loc.nombre} ${loc.descripcion_voz ?? ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return (
    text.includes("bano") ||
    text.includes("ducha") ||
    text.includes("lavabo") ||
    text.includes("aseo") ||
    text.includes("wc")
  );
}

function getTipoLabel(loc: Localizacion): string {
  return isBathroomLocation(loc) ? "Baño" : "Habitación";
}

// Para comparar nombres de objetos sin tener en cuenta mayúsculas, tildes ni espacios
function normalizarNombre(nombre: string): string {
  return nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatEstadoLabel(estado: string): string {
  return estado.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export default function UserHomeScreen() {
  const { session, isLoading: authLoading, logout } = useAuth();
  const router = useRouter();
  const cuenta = useCuentaHuesped(session);
  const { width, height: windowHeight } = useWindowDimensions();
  const isWide = width >= 760;
  // Dos columnas de objetos solo si caben junto a la columna de fotos
  const isDesktop = width >= 1100;

  const [objetos, setObjetos] = useState<Objeto[]>([]);
  // Ids de objetos sugeridos (del catálogo del hotel) que el huésped ha quitado de su lista
  const [ocultos, setOcultos] = useState<Set<string>>(new Set());
  // Preferencia de la estancia: mantener despejadas las zonas de paso (reservas.acceso_libre)
  const [accesoLibre, setAccesoLibre] = useState(false);
  const [guardandoAcceso, setGuardandoAcceso] = useState(false);
  const [localizaciones, setLocalizaciones] = useState<Localizacion[]>([]);
  const [preferencias, setPreferencias] = useState<Preferencia[]>([]);

  const [loadingData, setLoadingData] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>("todas");
  const [newObjectName, setNewObjectName] = useState("");
  // Aviso cuando se intenta añadir un objeto con un nombre que ya está en la lista
  const [duplicado, setDuplicado] = useState<{
    nombre: string;
    sugerido: string;
  } | null>(null);

  const [addingObject, setAddingObject] = useState(false);

  const [pickerVisible, setPickerVisible] = useState(false);
  const [selectedObjeto, setSelectedObjeto] = useState<Objeto | null>(null);
  const [pickerZone, setPickerZone] = useState<ZoneFilter>("todas");
  const [enlargedImage, setEnlargedImage] = useState<{
    title: string;
    source: any;
  } | null>(null);

  // Estados de lectura en voz alta y asistente IA
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [processingAI, setProcessingAI] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);
  const [voiceFallbackModal, setVoiceFallbackModal] = useState(false);
  const [manualCommand, setManualCommand] = useState('');
  // Resultado de la última petición al asistente, para confirmarlo en pantalla y en voz alta
  const [aiFeedback, setAiFeedback] = useState<{
    tipo: 'ok' | 'info' | 'error';
    mensaje: string;
  } | null>(null);

  // Cuando se pide al asistente crear un objeto cuyo nombre ya está en la lista
  const [aiDuplicado, setAiDuplicado] = useState<{
    nombre: string;
    sugerido: string;
    existenteId: string;
    existenteNombre: string;
    localizacionId: string | null;
    nombreLoc: string | null;
  } | null>(null);

  // A diferencia de speakText (que alterna hablar/callar), siempre dice el mensaje
  const decir = useCallback((text: string) => {
    Speech.stop();
    setIsSpeaking(true);
    Speech.speak(text, {
      language: 'es-ES',
      rate: 0.95,
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  }, []);

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  useEffect(() => {
    if (!aiFeedback || isListening || processingAI) return;
    const timer = setTimeout(() => {
      setAiFeedback(null);
      setVoiceTranscript(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [aiFeedback, isListening, processingAI]);

  const speakText = useCallback(
    (text: string) => {
      if (isSpeaking) {
        Speech.stop();
        setIsSpeaking(false);
        return;
      }

      Speech.stop();
      setIsSpeaking(true);
      Speech.speak(text, {
        language: 'es-ES',
        rate: 0.95,
        onDone: () => setIsSpeaking(false),
        onStopped: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    },
    [isSpeaking]
  );

  useEffect(() => {
    if (!session?.reservaId) return;

    const channel = supabase
      // Nombre único por pantalla: Supabase reutiliza los canales con el mismo nombre
      .channel(`preferencias-${session.reservaId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "preferencias",
          filter: `reserva_id=eq.${session.reservaId}`,
        },
        (payload) => {
          console.log("Cambio recibido:", payload);
          fetchData();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.reservaId]);

  const fetchData = useCallback(async () => {
    if (!session) return;

    setErrorMsg(null);
    try {
      const [locRes, objRes, prefRes] = await Promise.all([
        supabase
          .from("localizaciones")
          .select("id, habitacion_id, nombre, descripcion_voz, nfc_uid")
          .eq("habitacion_id", session.habitacionId)
          .order("nombre", { ascending: true }),
        supabase
          .from("objetos")
          .select("id, nombre, reserva_id")
          .or(`reserva_id.eq.${session.reservaId},reserva_id.is.null`)
          // Los añadidos más recientemente, primero
          .order("creado_en", { ascending: false })
          .order("nombre", { ascending: true }),
        supabase
          .from("preferencias")
          .select(
            "id, reserva_id, objeto_id, localizacion_id, estado, localizacion_actual_id, motivo, actualizado_en",
          )
          .eq("reserva_id", session.reservaId),
      ]);

      if (locRes.error)
        throw new Error(`Localizaciones: ${locRes.error.message}`);
      if (objRes.error) throw new Error(`Objetos: ${objRes.error.message}`);
      if (prefRes.error)
        throw new Error(`Preferencias: ${prefRes.error.message}`);

      // Objetos sugeridos que el huésped ha quitado de su lista. Si la tabla aún no
      // existe, se muestran todos y la pantalla sigue funcionando.
      const ocultosRes = await supabase
        .from("objetos_ocultos")
        .select("objeto_id")
        .eq("reserva_id", session.reservaId);
      if (ocultosRes.error) {
        console.warn("objetos_ocultos:", ocultosRes.error.message);
      }

      // ¿El huésped necesita las zonas de paso libres? (preferencia de toda la estancia)
      const accesoRes = await supabase
        .from("reservas")
        .select("acceso_libre")
        .eq("id", session.reservaId)
        .maybeSingle();
      if (accesoRes.error) {
        console.warn("reservas.acceso_libre:", accesoRes.error.message);
      } else {
        setAccesoLibre(Boolean(accesoRes.data?.acceso_libre));
      }

      setLocalizaciones((locRes.data as Localizacion[]) || []);
      setObjetos((objRes.data as Objeto[]) || []);
      setPreferencias((prefRes.data as Preferencia[]) || []);
      setOcultos(
        new Set(
          ((ocultosRes.data as { objeto_id: string }[] | null) ?? []).map(
            (r) => r.objeto_id,
          ),
        ),
      );
    } catch (err: any) {
      setErrorMsg(
        err?.message || "Error al cargar los datos de tu habitación.",
      );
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
    [localizaciones],
  );

  const bathroomLocations = useMemo(
    () => localizaciones.filter((l) => isBathroomLocation(l)),
    [localizaciones],
  );

  const visibleLocations = useMemo(() => {
    if (zoneFilter === "habitacion") return roomLocations;
    if (zoneFilter === "bano") return bathroomLocations;
    return localizaciones;
  }, [zoneFilter, roomLocations, bathroomLocations, localizaciones]);

  const pickerLocations = useMemo(() => {
    if (pickerZone === "habitacion") return roomLocations;
    if (pickerZone === "bano") return bathroomLocations;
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

  // Objetos que se muestran: los del huésped y los sugeridos que no ha quitado
  const objetosVisibles = useMemo(
    () => objetos.filter((o) => !ocultos.has(o.id)),
    [objetos, ocultos],
  );
  const hayCatalogo = objetos.some((o) => o.reserva_id === null);
  const numOcultos = objetos.length - objetosVisibles.length;

  const filteredObjetos = useMemo(() => {
    if (zoneFilter === "todas") return objetosVisibles;
    return objetosVisibles.filter((obj) => {
      const pref = prefByObjetoId.get(obj.id);
      if (!pref) return true;
      const loc = locMap.get(pref.localizacion_id);
      if (!loc) return true;
      const isBath = isBathroomLocation(loc);
      return zoneFilter === "bano" ? isBath : !isBath;
    });
  }, [objetos, zoneFilter, prefByObjetoId, locMap]);

  // Resumen completo de objetos para lectura en voz alta
  const objectsSummaryText = useMemo(() => {
    if (objetos.length === 0) {
      return 'No tienes ningún objeto registrado en esta habitación.';
    }

    const frases = objetos.map((obj) => {
      const pref = prefByObjetoId.get(obj.id);
      if (!pref) {
        return `${obj.nombre}, sin ubicación asignada.`;
      }

      const assignedLoc = locMap.get(pref.localizacion_id);
      const currentLoc = pref.localizacion_actual_id
        ? locMap.get(pref.localizacion_actual_id)
        : undefined;
      const estadoNorm = pref.estado.toLowerCase().replace(/_/g, ' ').trim();

      if (currentLoc && (estadoNorm.includes('movido') || estadoNorm.includes('fuera'))) {
        return `Atención: ${obj.nombre} estaba en ${assignedLoc?.nombre ?? 'su sitio'}, pero ahora está en ${currentLoc.nombre}${pref.motivo ? `, por ${pref.motivo}` : ''}.`;
      }

      return `${obj.nombre}, en ${assignedLoc?.nombre ?? 'ubicación desconocida'}, ${formatEstadoLabel(pref.estado)}.`;
    });

    return `Resumen de tus pertenencias. Tienes ${objetos.length} objetos. ${frases.join(' ')}`;
  }, [objetos, prefByObjetoId, locMap]);

  // Descripción espacial estructurada para personas con baja visión
  const spatialDescriptionText = useMemo(() => {
    return (
      'Distribución de la habitación desde la entrada: ' +
      'A la izquierda se encuentra el armario y el acceso al baño. ' +
      'Al fondo a la izquierda están las camas con una mesita de noche a cada lado y lámparas de lectura. ' +
      'A la derecha, frente a las camas, hay un escritorio alargado con silla y televisión. ' +
      'En el baño: al entrar, el lavabo con espejo está de frente a la izquierda, el inodoro en el centro y la ducha a la derecha.'
    );
  }, []);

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
          .from("preferencias")
          .update({
            localizacion_id: localizacion.id,
            actualizado_en: new Date().toISOString(),
          })
          .eq("id", existing.id)
          .select()
          .single();

        if (error) throw error;
        setPreferencias((prev) =>
          prev.map((p) => (p.id === existing.id ? (data as Preferencia) : p)),
        );
      } else {
        const { data, error } = await supabase
          .from("preferencias")
          .insert({
            reserva_id: session.reservaId,
            objeto_id: objetoId,
            localizacion_id: localizacion.id,
          })
          .select()
          .single();

        if (error) throw error;
        setPreferencias((prev) => [...prev, data as Preferencia]);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo guardar la localización.");
    } finally {
      setSavingId(null);
      setSelectedObjeto(null);
    }
  };

  const handleClearPreference = async (objeto: Objeto) => {
    const existing = prefByObjetoId.get(objeto.id);
    if (!existing) return;

    setSavingId(objeto.id);
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from("preferencias")
        .delete()
        .eq("id", existing.id);

      if (error) throw error;
      setPreferencias((prev) => prev.filter((p) => p.id !== existing.id));
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo quitar la localización.");
    } finally {
      setSavingId(null);
    }
  };

  const insertarObjeto = async (nombre: string) => {
    if (!session) return;
    setAddingObject(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from("objetos")
        .insert({
          nombre,
          reserva_id: session.reservaId,
        })
        .select("id, nombre, reserva_id")
        .single();

      if (error) throw error;
      // El objeto nuevo va al principio para que se vea que se ha añadido
      setObjetos((prev) => [data as Objeto, ...prev]);
      setNewObjectName("");
      setDuplicado(null);
      AccessibilityInfo.announceForAccessibility(`${nombre} añadido a tu lista.`);
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo añadir el objeto.");
    } finally {
      setAddingObject(false);
    }
  };

  // ¿Ya hay en la lista un objeto con ese nombre? Devuelve cuál y un nombre libre ("Gafas 2")
  const buscarDuplicado = (nombre: string) => {
    const existente = objetosVisibles.find(
      (o) => normalizarNombre(o.nombre) === normalizarNombre(nombre),
    );
    if (!existente) return null;
    const usados = new Set(objetosVisibles.map((o) => normalizarNombre(o.nombre)));
    let n = 2;
    while (usados.has(normalizarNombre(`${nombre} ${n}`))) n++;
    return { existente, sugerido: `${nombre} ${n}` };
  };

  const handleAddObject = async () => {
    const trimmed = newObjectName.trim();
    if (!trimmed || !session) return;

    // Si ya hay un objeto con ese nombre, se avisa antes de añadirlo
    const dup = buscarDuplicado(trimmed);
    if (dup) {
      const sugerido = dup.sugerido;
      setDuplicado({ nombre: trimmed, sugerido });
      AccessibilityInfo.announceForAccessibility(
        `Ya tienes ${trimmed} en tu lista. Puedes cancelar, añadirlo como ${sugerido} o cambiar el nombre.`,
      );
      return;
    }

    await insertarObjeto(trimmed);
  };

  const cambiarNombreNuevo = (texto: string) => {
    setNewObjectName(texto);
    setDuplicado(null);
  };

  const handleDeleteCustomObject = async (objeto: Objeto) => {
    if (objeto.reserva_id !== session.reservaId) return;

    setSavingId(objeto.id);
    setErrorMsg(null);
    try {
      const existingPref = prefByObjetoId.get(objeto.id);
      if (existingPref) {
        const { error: prefErr } = await supabase
          .from("preferencias")
          .delete()
          .eq("id", existingPref.id);
        if (prefErr) throw prefErr;
      }

      const { error } = await supabase
        .from("objetos")
        .delete()
        .eq("id", objeto.id);
      if (error) throw error;

      setPreferencias((prev) => prev.filter((p) => p.objeto_id !== objeto.id));
      setObjetos((prev) => prev.filter((o) => o.id !== objeto.id));
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo eliminar el objeto.");
    } finally {
      setSavingId(null);
    }
  };

  // Los objetos sugeridos son comunes a todos los huéspedes: no se borran, se ocultan
  // solo para esta reserva (y se quita su ubicación si la tenían)
  const handleQuitarSugerido = async (objeto: Objeto) => {
    setSavingId(objeto.id);
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from("objetos_ocultos")
        .insert({ reserva_id: session.reservaId, objeto_id: objeto.id });
      if (error) throw error;

      const existingPref = prefByObjetoId.get(objeto.id);
      if (existingPref) {
        const { error: prefErr } = await supabase
          .from("preferencias")
          .delete()
          .eq("id", existingPref.id);
        if (prefErr) throw prefErr;
      }

      setPreferencias((prev) => prev.filter((p) => p.objeto_id !== objeto.id));
      setOcultos((prev) => new Set(prev).add(objeto.id));
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo quitar el objeto de tu lista.");
    } finally {
      setSavingId(null);
    }
  };

  // Marca o desmarca "necesito las zonas de paso libres" para toda la estancia
  const handleToggleAccesoLibre = async () => {
    const nuevo = !accesoLibre;
    setAccesoLibre(nuevo); // se muestra al momento y se deshace si falla
    setGuardandoAcceso(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from("reservas")
        .update({ acceso_libre: nuevo })
        .eq("id", session.reservaId)
        .select("acceso_libre");
      if (error) throw error;
      // Si los permisos lo impiden, Supabase no da error: simplemente no cambia nada
      if (!data || data.length === 0) {
        throw new Error("No se ha podido guardar: falta permiso para cambiar esta opción.");
      }
      AccessibilityInfo.announceForAccessibility(
        nuevo
          ? "Hecho. Pediremos al personal que mantenga las zonas de paso libres."
          : "Hecho. Ya no se pedirá mantener las zonas de paso libres.",
      );
    } catch (err: any) {
      setAccesoLibre(!nuevo);
      setErrorMsg(err?.message || "No se pudo guardar la opción de zonas de paso libres.");
    } finally {
      setGuardandoAcceso(false);
    }
  };

  const handleRecuperarSugeridos = async () => {
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from("objetos_ocultos")
        .delete()
        .eq("reserva_id", session.reservaId);
      if (error) throw error;
      setOcultos(new Set());
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudieron recuperar los objetos sugeridos.");
    }
  };

  // --- Pasos que usa el asistente IA (devuelven la confirmación que se dirá en voz alta) ---

  // Coloca (o mueve) un objeto que ya existe en una ubicación
  const colocarObjeto = async (objetoId: string, localizacionId: string) => {
    const existing = prefByObjetoId.get(objetoId);
    if (existing) {
      const { error } = await supabase
        .from('preferencias')
        .update({ localizacion_id: localizacionId, actualizado_en: new Date().toISOString() })
        .eq('id', existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('preferencias').insert({
        reserva_id: session.reservaId,
        objeto_id: objetoId,
        localizacion_id: localizacionId,
      });
      if (error) throw error;
    }
    const nombreObj = objetos.find((o) => o.id === objetoId)?.nombre ?? 'Tu objeto';
    const nombreLoc = locMap.get(localizacionId)?.nombre ?? 'la ubicación indicada';
    return existing
      ? `Hecho. ${nombreObj} se ha movido a ${nombreLoc}.`
      : `Hecho. ${nombreObj} se ha colocado en ${nombreLoc}.`;
  };

  // Crea un objeto nuevo y, si se ha dicho dónde, lo coloca
  const crearObjeto = async (nombre: string, localizacionId?: string | null) => {
    const { data: newObj, error: objErr } = await supabase
      .from('objetos')
      .insert({ nombre, reserva_id: session.reservaId })
      .select('id, nombre, reserva_id')
      .single();
    if (objErr) throw objErr;

    if (newObj && localizacionId) {
      const { error: prefErr } = await supabase.from('preferencias').insert({
        reserva_id: session.reservaId,
        objeto_id: newObj.id,
        localizacion_id: localizacionId,
      });
      if (prefErr) throw prefErr;
      const nombreLoc = locMap.get(localizacionId)?.nombre ?? 'la ubicación indicada';
      return `Hecho. ${nombre} se ha añadido correctamente a tu lista y se ha colocado en ${nombreLoc}.`;
    }
    return `Hecho. ${nombre} se ha añadido correctamente a tu lista.`;
  };

  // Ejecuta una de las opciones del aviso de duplicado del asistente
  const resolverDuplicadoIA = async (opcion: 'usar' | 'nuevo' | 'cancelar') => {
    const dup = aiDuplicado;
    if (!dup) return;
    setAiDuplicado(null);

    if (opcion === 'cancelar') {
      const mensaje = 'De acuerdo, no he añadido nada.';
      setAiFeedback({ tipo: 'info', mensaje });
      decir(mensaje);
      return;
    }

    setProcessingAI(true);
    setErrorMsg(null);
    try {
      const confirmacion =
        opcion === 'usar' && dup.localizacionId
          ? await colocarObjeto(dup.existenteId, dup.localizacionId)
          : await crearObjeto(dup.sugerido, dup.localizacionId);
      await fetchData();
      setAiFeedback({ tipo: 'ok', mensaje: confirmacion });
      decir(confirmacion);
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo guardar el cambio.');
      const mensaje = 'Lo siento, no se ha podido guardar el cambio. Inténtalo de nuevo.';
      setAiFeedback({ tipo: 'error', mensaje });
      decir(mensaje);
    } finally {
      setProcessingAI(false);
    }
  };

  // Procesar comando de voz/texto con la Edge Function de Supabase
  const processVoiceCommand = async (texto: string) => {
    const limpio = texto.trim();
    if (!limpio || !session) return;

    setVoiceTranscript(limpio);
    setProcessingAI(true);
    setErrorMsg(null);
    setAiFeedback(null);
    setAiDuplicado(null);

    // Confirmación basada en lo que realmente se ha guardado en la base de datos
    let confirmacion: string | null = null;

    try {
      // Solo los objetos que el huésped ve (sin los sugeridos que ha quitado)
      const contextoObjetos = objetosVisibles.map((o) => {
        const pref = prefByObjetoId.get(o.id);
        const loc = pref ? locMap.get(pref.localizacion_id) : undefined;
        return {
          id: o.id,
          nombre: o.nombre,
          ubicacion_actual: loc ? loc.nombre : 'Sin asignar',
        };
      });

      const contextoLocalizaciones = localizaciones.map((l) => ({
        id: l.id,
        nombre: l.nombre,
        zona: getTipoLabel(l),
      }));

      const { data: aiResult, error: fnError } = await supabase.functions.invoke(
        'bright-endpoint',
        {
          body: {
            textoUsuario: limpio,
            objetos: contextoObjetos,
            localizaciones: contextoLocalizaciones,
          },
        }
      );

      if (fnError) throw fnError;

      const esCrear =
        (aiResult.accion === 'CREAR_Y_ASIGNAR' || aiResult.accion === 'CREAR_SOLO') &&
        aiResult.nombre_objeto;
      const esColocar = aiResult.accion === 'ASIGNAR_O_MOVER' && aiResult.objeto_id;
      const localizacionId: string | null =
        aiResult.accion === 'CREAR_SOLO' ? null : aiResult.localizacion_id ?? null;

      // Objeto de la lista al que se refiere la IA (cuando responde "colocar o mover")
      const objetoIA = esColocar
        ? objetosVisibles.find((o) => o.id === aiResult.objeto_id)
        : undefined;
      // ¿La persona ha pedido AÑADIR algo? ("añade", "agrega", "uno nuevo"...)
      const pideAnadir = /\b(anad|agreg|inclu|nuev|crea|apunt|registr)/.test(
        normalizarNombre(limpio),
      );

      // Objeto repetido: o la IA quiere crear uno con un nombre que ya existe, o la persona
      // pide añadir algo que ya tiene y la IA lo ha asociado al existente
      const dupExistente = esCrear
        ? buscarDuplicado(aiResult.nombre_objeto)?.existente
        : pideAnadir
          ? objetoIA
          : undefined;

      if (dupExistente) {
        const nombreLoc = localizacionId ? locMap.get(localizacionId)?.nombre : undefined;
        const sugerido =
          buscarDuplicado(dupExistente.nombre)?.sugerido ?? `${dupExistente.nombre} 2`;
        setAiDuplicado({
          nombre: dupExistente.nombre,
          sugerido,
          existenteId: dupExistente.id,
          existenteNombre: dupExistente.nombre,
          localizacionId,
          nombreLoc: nombreLoc ?? null,
        });
        decir(
          `No he añadido nada todavía: ya tienes ${dupExistente.nombre} en tu lista. ` +
          (localizacionId
            ? `Puedes usar el que ya tienes y colocarlo en ${nombreLoc ?? 'esa ubicación'}, `
            : '') +
          `añadir otro como ${sugerido}, o cancelar. Elige una opción en pantalla.`,
        );
        return;
      }

      let mensajeSinCambios: string | null = null;

      if (esColocar && aiResult.localizacion_id) {
        confirmacion = await colocarObjeto(aiResult.objeto_id, aiResult.localizacion_id);
        await fetchData();
      } else if (esColocar && objetoIA) {
        // La IA reconoce el objeto pero no sabe dónde ponerlo: no se ha cambiado nada
        mensajeSinCambios = `Ya tienes ${objetoIA.nombre} en tu lista. Dime dónde quieres colocarlo, por ejemplo: pon ${objetoIA.nombre.toLowerCase()} en la mesita.`;
      } else if (esCrear) {
        confirmacion = await crearObjeto(aiResult.nombre_objeto, localizacionId);
        await fetchData();
      }

      if (confirmacion) {
        setAiFeedback({ tipo: 'ok', mensaje: confirmacion });
        decir(confirmacion);
      } else {
        // No se ha guardado nada: nunca se repite una frase de la IA que diga que sí
        // ("he añadido...", "he colocado..."); solo se usa si es una pregunta o aclaración
        const respuestaIA: string = aiResult?.respuesta_voz ?? '';
        const diceQueHizoAlgo =
          /\b(he |hecho|listo|anadid|colocad|movid|guardad|registrad|apuntad)/.test(
            normalizarNombre(respuestaIA),
          );
        const mensaje =
          mensajeSinCambios ??
          (respuestaIA && !diceQueHizoAlgo
            ? respuestaIA
            : 'No he hecho ningún cambio. Dime qué objeto quieres añadir o mover, por ejemplo: guarda mis gafas en la mesita.');
        setAiFeedback({ tipo: 'info', mensaje });
        decir(mensaje);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo procesar tu instrucción por voz.');
      const mensaje =
        'Lo siento, no se ha podido guardar el cambio. Inténtalo de nuevo.';
      setAiFeedback({ tipo: 'error', mensaje });
      decir(mensaje);
    } finally {
      setProcessingAI(false);
    }
  };

  const handleStartListening = () => {
    Speech.stop();
    setIsSpeaking(false);
    setAiFeedback(null);
    setAiDuplicado(null);

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.lang = 'es-ES';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setIsListening(true);
          setVoiceTranscript('Escuchando... di qué objeto quieres añadir o mover');
        };

        recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setIsListening(false);
          processVoiceCommand(transcript);
        };

        recognition.onerror = () => {
          setIsListening(false);
          setVoiceTranscript(null);
          setVoiceFallbackModal(true);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognition.start();
        return;
      }
    }

    setVoiceFallbackModal(true);
  };

  return (
    <View style={styles.root}>
      {/* Botón flotante de Asistente IA por Voz (primero en el orden de tabulación) */}
      <Pressable
        style={({ pressed }) => [
          styles.fabMic,
          isListening && styles.fabMicListening,
          !isListening && !processingAI && aiFeedback?.tipo === 'ok' && styles.voiceBannerOk,
          !isListening && !processingAI && aiFeedback?.tipo === 'error' && styles.voiceBannerError,
          !isListening && !processingAI && aiFeedback?.tipo === 'info' && styles.fabMicInfo,
          pressed && styles.pressed,
        ]}
        onPress={handleStartListening}
        disabled={processingAI}
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        accessibilityLabel={isListening ? 'Detener escucha' : 'Hablar con el asistente IA por voz para gestionar objetos'}
        accessibilityHint="Pulsa y di por ejemplo: guarda mis gafas en la mesita"
      >
        {processingAI ? (
          <>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.fabMicText}>Procesando con IA...</Text>
          </>
        ) : aiFeedback && !isListening ? (
          <>
            <MaterialIcons
              name={
                aiFeedback.tipo === 'ok'
                  ? 'check-circle'
                  : aiFeedback.tipo === 'error'
                    ? 'error-outline'
                    : 'smart-toy'
              }
              size={22}
              color="#FFFFFF"
            />
            <Text style={styles.fabMicText} numberOfLines={3}>
              {aiFeedback.mensaje}
            </Text>
          </>
        ) : (
          <>
            <MaterialIcons name={isListening ? 'graphic-eq' : 'mic'} size={24} color="#FFFFFF" />
            <Text style={styles.fabMicText}>
              {isListening ? 'Escuchando...' : 'Asistente IA'}
            </Text>
          </>
        )}
      </Pressable>

      {/* Barra superior */}
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <View style={styles.brandWrap}>
            <ExpoImage
              source={LOGO_IMAGE}
              style={styles.brandLogo}
              contentFit="contain"
              accessible={false}
            />
            <View>
              <Text style={styles.brand}>MEMORA</Text>
              <Text style={styles.roomBadge}>
                Habitación {session.habitacionNumero} · Reserva{" "}
                {session.reservaNumero}
              </Text>
            </View>
          </View>

          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 8,
            }}
          >
            {cuenta.loading ? null : cuenta.tieneCuenta ? (
              <Pressable
                style={({ pressed }) => [
                  styles.logoutBtn,
                  { flexDirection: "row", alignItems: "center", gap: 6 },
                  pressed && styles.pressed,
                ]}
                onPress={() => router.push("/user/perfil")}
                accessibilityRole="button"
                accessibilityLabel={'Ver y editar mi perfil'}
              >
                <MaterialIcons
                  name="account-circle"
                  size={20}
                  color={COLORS.text}
                />
                <Text style={styles.logoutText}>
                  {cuenta.nombre ? `Hola, ${cuenta.nombre}` : "Mi cuenta"}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                style={({ pressed }) => [
                  styles.logoutBtn,
                  { flexDirection: "row", alignItems: "center", gap: 6 },
                  pressed && styles.pressed,
                ]}
                onPress={() => router.push("/user/guardar-preferencias")}
                accessibilityRole="button"
                accessibilityLabel={'Guardar mis preferencias creando una cuenta'}
              >
                <MaterialIcons
                  name="bookmark-border"
                  size={18}
                  color={COLORS.text}
                />
                <Text style={styles.logoutText}>Guardar preferencias</Text>
              </Pressable>
            )}

            <Pressable
              style={({ pressed }) => [
                styles.logoutBtn,
                pressed && styles.pressed,
              ]}
              onPress={logout}
              accessibilityRole="button"
              accessibilityLabel={'Cerrar sesión y salir'}
            >
              <MaterialIcons
                name="logout"
                size={20}
                color={COLORS.text}
                accessible={false}
                importantForAccessibility="no"
              />
              <Text style={styles.logoutText}>Cerrar sesión</Text>
            </Pressable>
          </View>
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
          {errorMsg ? (
            <View
              style={styles.errorBanner}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              <Text style={styles.errorBannerText}>{errorMsg}</Text>
              <Pressable
                onPress={fetchData}
                style={({ pressed }) => [
                  styles.retryBtn,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Reintentar carga de datos"
              >
                <Text style={styles.retryText}>Reintentar</Text>
              </Pressable>
            </View>
          ) : null}

          <View
            style={[styles.desktopLayout, isWide && styles.desktopLayoutWide]}
          >
            {/* Fotos de Habitación y Baño + Guía Espacial (derecha en portátil) */}
            <View style={isWide ? styles.desktopRightCol : undefined}>
              <Text style={styles.pageTitle} accessibilityRole="header">
                Espacios
              </Text>

              {/* Tarjeta de guía espacial accesible */}
              <View style={styles.spatialCard}>
                <View style={styles.spatialHeader}>
                  <View style={styles.spatialTitleWrap}>
                    <MaterialIcons name="explore" size={20} color={COLORS.mutedText} />
                    <Text style={styles.spatialTitle} accessibilityRole="header">
                      Guía espacial para orientarse
                    </Text>
                  </View>

                  <Pressable
                    style={({ pressed }) => [
                      styles.speakBtn,
                      isSpeaking && styles.speakBtnActive,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => speakText(spatialDescriptionText)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isSpeaking
                        ? 'Detener descripción de la habitación'
                        : 'Escuchar descripción espacial de la habitación y el baño'
                    }
                  >
                    <MaterialIcons
                      name={isSpeaking ? 'stop' : 'volume-up'}
                      size={18}
                      color={isSpeaking ? '#FFFFFF' : COLORS.accent}
                    />
                    <Text style={[styles.speakBtnText, isSpeaking && styles.speakBtnTextActive]}>
                      {isSpeaking ? 'Detener' : 'Escuchar'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.spatialBodyText}>{spatialDescriptionText}</Text>
              </View>

              <View style={styles.photosGrid}>
                <Pressable
                  style={({ pressed }) => [
                    styles.photoCard,
                    pressed && styles.pressed,
                  ]}
                  onPress={() =>
                    setEnlargedImage({
                      title: "Habitación",
                      source: ROOM_IMAGE,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={'Ampliar fotografía de la habitación'}
                >
                  <Image
                    source={ROOM_IMAGE}
                    style={styles.photoImage}
                    resizeMode="cover"
                    accessible={true}
                    accessibilityLabel="Fotografía de la habitación"
                  />
                  <View style={styles.photoOverlay}>
                    <Text style={styles.photoTitle}>Habitación</Text>
                  </View>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.photoCard,
                    pressed && styles.pressed,
                  ]}
                  onPress={() =>
                    setEnlargedImage({ title: "Baño", source: BATHROOM_IMAGE })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={'Ampliar fotografía del baño'}
                >
                  <Image
                    source={BATHROOM_IMAGE}
                    style={styles.photoImage}
                    resizeMode="cover"
                    accessible={true}
                    accessibilityLabel="Fotografía del baño"
                  />
                  <View style={styles.photoOverlay}>
                    <Text style={styles.photoTitle}>Baño</Text>
                  </View>
                </Pressable>
              </View>
            </View>

            {/* Objetos y Localizaciones (izquierda en portátil) */}
            <View style={isWide ? styles.desktopLeftCol : undefined}>
              {/* Encabezado */}
              <View style={styles.introSection}>
                <Text style={styles.pageTitle} accessibilityRole="header">
                  Organiza tus pertenencias
                </Text>
                <Text style={styles.pageSubtitle}>
                  Estancia: {new Date(session.entrada).toLocaleDateString("es-ES")} —{" "}
                  {new Date(session.salida).toLocaleDateString("es-ES")}.
                </Text>
              </View>

              {loadingData ? (
                <View style={styles.loadingCard}>
                  <ActivityIndicator size="large" color={COLORS.accent} />
                  <Text style={styles.loadingText}>
                    Cargando objetos y localizaciones...
                  </Text>
                </View>
              ) : (
                <View
                  style={[styles.mainColumns, isWide && styles.mainColumnsWide]}
                >
                  {/* Columna de Objetos */}
                  <View style={[styles.column, isWide && styles.columnMain]}>
                    {/* Filtro rápido + Leer mis objetos */}
                    <View style={styles.filterBarRow}>
                      <View style={styles.filterRowInline} accessibilityRole="tablist">
                        {(
                          [
                            { key: "todas", label: `Todas (${localizaciones.length})` },
                            {
                              key: "habitacion",
                              label: `Habitación (${roomLocations.length})`,
                            },
                            {
                              key: "bano",
                              label: `Baño (${bathroomLocations.length})`,
                            },
                          ] as const
                        ).map((tab) => {
                          const active = zoneFilter === tab.key;
                          return (
                            <Pressable
                              key={tab.key}
                              style={({ pressed }) => [
                                styles.filterChip,
                                active && styles.filterChipActive,
                                pressed && styles.pressed,
                              ]}
                              onPress={() => setZoneFilter(tab.key)}
                              accessibilityRole="tab"
                              accessibilityLabel={`Mostrar objetos en ${tab.label}`}
                              accessibilityState={{ selected: active }}
                            >
                              <Text
                                style={[
                                  styles.filterChipText,
                                  active && styles.filterChipTextActive,
                                ]}
                              >
                                {tab.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      <Pressable
                        style={({ pressed }) => [
                          styles.speakBtn,
                          isSpeaking && styles.speakBtnActive,
                          pressed && styles.pressed,
                        ]}
                        onPress={() => speakText(objectsSummaryText)}
                        accessibilityRole="button"
                        accessibilityLabel={isSpeaking ? 'Detener lectura en voz alta' : 'Escuchar en voz alta el resumen de tus objetos'}
                      >
                        <MaterialIcons
                          name={isSpeaking ? 'stop' : 'volume-up'}
                          size={18}
                          color={isSpeaking ? '#FFFFFF' : COLORS.accent}
                        />
                        <Text
                          style={[styles.speakBtnText, isSpeaking && styles.speakBtnTextActive]}
                        >
                          {isSpeaking ? 'Detener' : 'Leer mis objetos'}
                        </Text>
                      </Pressable>
                    </View>

                    {/* Añadir nuevo objeto */}
                    <View style={styles.addObjectCard}>
                      <TextInput
                        style={styles.addInput}
                        value={newObjectName}
                        onChangeText={cambiarNombreNuevo}
                        placeholder="Añadir objeto personal (ej: Gafas, Cargador...)"
                        placeholderTextColor={COLORS.mutedText}
                        onSubmitEditing={handleAddObject}
                        returnKeyType="done"
                        accessibilityLabel="Nombre del nuevo objeto personal"
                        accessibilityHint="Escribe el nombre de un objeto para añadirlo a tu lista"
                      />
                      <Pressable
                        style={({ pressed }) => [
                          styles.addBtn,
                          (!newObjectName.trim() || addingObject) &&
                          styles.btnDisabled,
                          pressed && styles.pressed,
                        ]}
                        onPress={handleAddObject}
                        disabled={!newObjectName.trim() || addingObject}
                        accessibilityRole="button"
                        accessibilityLabel={'Añadir este objeto a mi lista'}
                        accessibilityState={{
                          disabled: !newObjectName.trim() || addingObject,
                        }}
                      >
                        {addingObject ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.addBtnText}>+ Añadir</Text>
                        )}
                      </Pressable>
                    </View>

                    {/* Aviso de nombre repetido */}
                    {duplicado ? (
                      <View
                        style={styles.duplicadoBox}
                        accessibilityRole="alert"
                        accessibilityLiveRegion="polite"
                      >
                        <View style={styles.duplicadoHeader}>
                          <MaterialIcons
                            name="content-copy"
                            size={18}
                            color={COLORS.warning}
                          />
                          <Text style={styles.duplicadoTitle}>
                            Ya tienes «{duplicado.nombre}» en tu lista
                          </Text>
                        </View>
                        <Text style={styles.duplicadoText}>
                          Si es otro objeto distinto, añádelo con un número o
                          cambia el nombre arriba (por ejemplo, «
                          {duplicado.nombre} de lectura»).
                        </Text>
                        <View style={styles.duplicadoActions}>
                          <Pressable
                            style={({ pressed }) => [
                              styles.duplicadoBtn,
                              styles.duplicadoCancelBtn,
                              pressed && styles.pressed,
                            ]}
                            onPress={() => {
                              setDuplicado(null);
                              setNewObjectName("");
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Cancelar y no añadir ${duplicado.nombre}`}
                          >
                            <Text style={styles.duplicadoCancelText}>Cancelar</Text>
                          </Pressable>
                          <Pressable
                            style={({ pressed }) => [
                              styles.duplicadoBtn,
                              styles.duplicadoAddBtn,
                              addingObject && styles.btnDisabled,
                              pressed && styles.pressed,
                            ]}
                            onPress={() => insertarObjeto(duplicado.sugerido)}
                            disabled={addingObject}
                            accessibilityRole="button"
                            accessibilityLabel={`Añadir objeto como ${duplicado.sugerido}`}
                          >
                            {addingObject ? (
                              <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                              <Text style={styles.duplicadoAddText}>
                                Añadir como «{duplicado.sugerido}»
                              </Text>
                            )}
                          </Pressable>
                        </View>
                      </View>
                    ) : null}

                    {/* Preferencia de la estancia: zonas de paso libres */}
                    <Pressable
                      style={({ pressed }) => [
                        styles.accesoLibreRow,
                        accesoLibre && styles.accesoLibreRowActive,
                        guardandoAcceso && styles.btnDisabled,
                        pressed && styles.pressed,
                      ]}
                      onPress={handleToggleAccesoLibre}
                      disabled={guardandoAcceso}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: accesoLibre, busy: guardandoAcceso }}
                      accessibilityLabel="Necesito las zonas de paso libres. El personal no dejará objetos ni muebles en el paso"
                    >
                      <MaterialIcons
                        name={accesoLibre ? "check-box" : "check-box-outline-blank"}
                        size={24}
                        color={accesoLibre ? COLORS.accent : COLORS.text}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.accesoLibreTitle}>
                          Necesito las zonas de paso libres
                        </Text>
                        <Text style={styles.accesoLibreText}>
                          El personal no dejará objetos ni muebles en el paso
                          para que puedas moverte con seguridad.
                        </Text>
                      </View>
                    </Pressable>

                    {/* Recuperar los objetos sugeridos que el huésped ha quitado */}
                    {hayCatalogo && numOcultos > 0 ? (
                      <Pressable
                        onPress={handleRecuperarSugeridos}
                        style={({ pressed }) => [
                          styles.recuperarRow,
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Recuperar ${numOcultos} objetos sugeridos eliminados`}
                      >
                        <MaterialIcons
                          name="restore"
                          size={16}
                          color={COLORS.text}
                        />
                        <Text style={styles.recuperarLink}>
                          Recuperar objetos sugeridos ({numOcultos})
                        </Text>
                      </Pressable>
                    ) : null}

                    {filteredObjetos.length === 0 ? (
                      <View style={styles.emptyCard}>
                        <Text style={styles.emptyTitle}>
                          No hay objetos registrados
                        </Text>
                        <Text style={styles.emptySubtitle}>
                          Añade un objeto arriba para indicar dónde prefieres
                          guardarlo.
                        </Text>
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.objectsGrid,
                          isDesktop && styles.objectsGridWide,
                        ]}
                      >
                        {filteredObjetos.map((obj) => {
                          const pref = prefByObjetoId.get(obj.id);
                          const assignedLoc = pref
                            ? locMap.get(pref.localizacion_id)
                            : undefined;
                          const currentLoc = pref?.localizacion_actual_id
                            ? locMap.get(pref.localizacion_actual_id)
                            : undefined;
                          const isSaving = savingId === obj.id;
                          const isCustom = obj.reserva_id === session.reservaId;

                          return (
                            <View
                              key={obj.id}
                              style={[
                                styles.objectCard,
                                isDesktop && styles.objectCardGrid,
                              ]}
                            >
                              <View style={styles.cardBody}>
                                <View style={styles.objectTopRow}>
                                  <View style={styles.objectTitleWrap}>
                                    <Text style={styles.objectName}>{obj.nombre}</Text>
                                    {!isCustom ? (
                                      <View style={styles.sugeridoTag}>
                                        <Text style={styles.sugeridoTagText}>
                                          Sugerido
                                        </Text>
                                      </View>
                                    ) : null}
                                  </View>

                                  {pref ? (
                                    (() => {
                                      const estadoNorm = pref.estado
                                        .toLowerCase()
                                        .replace(/_/g, " ")
                                        .trim();
                                      const isEnSitio =
                                        estadoNorm === "en sitio";
                                      const isFueraOMovido =
                                        estadoNorm.includes("movido") ||
                                        estadoNorm.includes("fuera");
                                      return (
                                        <View
                                          style={[
                                            styles.estadoBadge,
                                            isEnSitio &&
                                            styles.estadoBadgeSuccess,
                                            isFueraOMovido &&
                                            styles.estadoBadgeDanger,
                                          ]}
                                        >
                                          {isEnSitio ? (
                                            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.success }} />
                                          ) : isFueraOMovido ? (
                                            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.danger }} />
                                          ) : (
                                            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.mutedText }} />
                                          )}
                                          <Text
                                            style={[
                                              styles.estadoBadgeText,
                                              isEnSitio &&
                                              styles.estadoBadgeTextSuccess,
                                              isFueraOMovido &&
                                              styles.estadoBadgeTextDanger,
                                            ]}
                                          >
                                            {formatEstadoLabel(pref.estado)}
                                          </Text>
                                        </View>
                                      );
                                    })()
                                  ) : (
                                    <View style={styles.unassignedBadge}>
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.warning }} />
                                        <Text style={styles.unassignedBadgeText}>
                                          Sin asignar
                                        </Text>
                                      </View>
                                    </View>
                                  )}
                                </View>

                                <View style={styles.cardDivider} />

                                <View style={styles.cardCenter}>
                                  <View style={styles.locationRow}>
                                    {assignedLoc ? (
                                      <MaterialIcons
                                        name="location-on"
                                        size={18}
                                        color={COLORS.mutedText}
                                      />
                                    ) : null}
                                    <View style={styles.locationTextWrap}>
                                      {assignedLoc ? (
                                        <Text style={styles.assignedName}>
                                          {assignedLoc.nombre}
                                        </Text>
                                      ) : (
                                        <Text style={styles.noLocationText}>
                                          Sin ubicación elegida
                                        </Text>
                                      )}
                                    </View>
                                  </View>

                                  {currentLoc ? (
                                    <View style={[styles.locationRow, styles.updatedLocationBox]}>
                                      <View style={styles.locationTextWrap}>
                                        {pref?.motivo ? (
                                          <Text style={styles.motivoText}>
                                            Localización actualizada por {(pref.motivo).toLowerCase()}
                                          </Text>
                                        ) : null}
                                        <Text style={styles.assignedName}>
                                          {currentLoc.nombre}
                                        </Text>
                                      </View>

                                    </View>
                                  ) : null}
                                </View>
                              </View>

                              <View style={styles.cardDivider} />

                              {/* Acciones */}
                              <View style={styles.objectActionsRow}>
                                <Pressable
                                  style={({ pressed }) => [
                                    styles.chooseLocationBtn,
                                    pressed && styles.pressed,
                                  ]}
                                  onPress={() => handleOpenPicker(obj)}
                                  disabled={isSaving}
                                  accessibilityRole="button"
                                  accessibilityLabel={`${assignedLoc ? "Cambiar la" : "Elegir una"} ubicación en la habitación para ${obj.nombre}`}
                                  accessibilityState={{ disabled: isSaving }}
                                >
                                  {isSaving ? (
                                    <ActivityIndicator
                                      size="small"
                                      color="#FFFFFF"
                                    />
                                  ) : (
                                    <Text style={styles.chooseLocationBtnText}>
                                      {assignedLoc
                                        ? "Cambiar ubicación"
                                        : "Elegir ubicación"}
                                    </Text>
                                  )}
                                </Pressable>

                                {/* Quitar ubicación: el objeto sigue en la lista, sin sitio */}
                                {pref ? (
                                  <Pressable
                                    style={({ pressed }) => [
                                      styles.iconActionBtn,
                                      pressed && styles.pressed,
                                    ]}
                                    onPress={() => handleClearPreference(obj)}
                                    disabled={isSaving}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Quitar la ubicación asignada a ${obj.nombre}`}
                                    accessibilityState={{ disabled: isSaving }}
                                  >
                                    <MaterialIcons
                                      name="location-off"
                                      size={17}
                                      color={COLORS.text}
                                    />
                                  </Pressable>
                                ) : null}

                                {/* Papelera: quitar el objeto de la lista. Los propios se
                                    borran; los sugeridos se ocultan solo para esta reserva */}
                                <Pressable
                                  style={({ pressed }) => [
                                    styles.iconActionBtn,
                                    styles.trashBtn,
                                    pressed && styles.pressed,
                                  ]}
                                  onPress={() =>
                                    isCustom
                                      ? handleDeleteCustomObject(obj)
                                      : handleQuitarSugerido(obj)
                                  }
                                  disabled={isSaving}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Eliminar ${obj.nombre} de mi lista`}
                                  accessibilityState={{ disabled: isSaving }}
                                >
                                  <MaterialIcons
                                    name="delete-outline"
                                    size={17}
                                    color={COLORS.danger}
                                  />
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
          </View>
        </View>
      </ScrollView>

      {/* Modal para elegir localización */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.modalBackdrop} accessibilityViewIsModal={true}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle} accessibilityRole="header">
                  ¿Dónde quieres colocarlo?
                </Text>
                <Text style={styles.modalSubtitle}>
                  {selectedObjeto?.nombre}
                </Text>
              </View>
              <Pressable
                onPress={() => setPickerVisible(false)}
                style={({ pressed }) => [
                  styles.modalCloseBtn,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={'Cerrar selector de localización'}
              >
                <Text style={styles.modalCloseText}>Cerrar</Text>
              </Pressable>
            </View>

            <View style={styles.modalFilterRow} accessibilityRole="tablist">
              {(
                [
                  { key: "todas", label: "Todas" },
                  { key: "habitacion", label: "Habitación" },
                  { key: "bano", label: "Baño" },
                ] as const
              ).map((tab) => {
                const active = pickerZone === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    style={({ pressed }) => [
                      styles.filterChip,
                      active && styles.filterChipActive,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setPickerZone(tab.key)}
                    accessibilityRole="tab"
                    accessibilityLabel={`Filtrar zonas por ${tab.label}`}
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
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
                    <Pressable
                      key={loc.id}
                      style={({ pressed }) => [
                        styles.modalLocItem,
                        isSelected && styles.modalLocItemSelected,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => handleSelectLocation(loc)}
                      accessibilityRole="button"
                      accessibilityLabel={`Elegir ${loc.nombre} en ${isBath ? "Baño" : "Habitación"}${isSelected ? ", seleccionada actualmente" : ""}`}
                      accessibilityState={{ selected: isSelected }}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={styles.modalLocTop}>
                          <Text style={styles.modalLocName}>{loc.nombre}</Text>
                          <Text style={styles.modalLocZone}>
                            {isBath ? "Baño" : "Habitación"}
                          </Text>
                        </View>
                        {loc.descripcion_voz ? (
                          <Text style={styles.modalLocDesc}>
                            {loc.descripcion_voz}
                          </Text>
                        ) : null}
                      </View>
                      {isSelected ? (
                        <Text style={styles.selectedCheck}>Actual</Text>
                      ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Text style={styles.selectArrow}>Elegir</Text>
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
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal para ampliar foto */}
      <Modal
        visible={!!enlargedImage}
        transparent
        animationType="fade"
        onRequestClose={() => setEnlargedImage(null)}
      >
        <View style={styles.lightboxBackdrop} accessibilityViewIsModal={true}>
          <View style={styles.lightboxCard}>
            <View style={styles.lightboxHeader}>
              <Text style={styles.modalTitle} accessibilityRole="header">
                {enlargedImage?.title}
              </Text>
              <Pressable
                onPress={() => setEnlargedImage(null)}
                style={({ pressed }) => [
                  styles.modalCloseBtn,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={'Cerrar vista ampliada de la imagen'}
              >
                <Text style={styles.modalCloseText}>Cerrar</Text>
              </Pressable>
            </View>
            {enlargedImage ? (
              <Image
                source={enlargedImage.source}
                style={[
                  styles.lightboxImage,
                  // Que la foto quepa también en móviles y en horizontal
                  { height: Math.min(460, windowHeight * 0.6) },
                ]}
                resizeMode="contain"
                accessible={true}
                accessibilityLabel={`Fotografía ampliada de ${enlargedImage.title}`}
              />
            ) : null}
          </View>
        </View>
      </Modal>

      {/* El asistente ha detectado un objeto con el mismo nombre: se pregunta qué hacer */}
      {aiDuplicado && !isListening && !processingAI ? (
        <View
          style={[styles.voiceBanner, styles.voiceDupCard]}
          accessibilityLiveRegion="polite"
        >
          <View style={styles.duplicadoHeader}>
            <MaterialIcons name="content-copy" size={20} color={COLORS.warning} />
            <Text style={styles.duplicadoTitle}>
              Ya tienes «{aiDuplicado.existenteNombre}» en tu lista
            </Text>
          </View>
          {voiceTranscript ? (
            <Text style={styles.duplicadoText}>Has dicho: «{voiceTranscript}»</Text>
          ) : null}
          <View style={styles.duplicadoActions}>
            {aiDuplicado.localizacionId ? (
              <Pressable
                style={({ pressed }) => [
                  styles.duplicadoBtn,
                  styles.duplicadoAddBtn,
                  pressed && styles.pressed,
                ]}
                onPress={() => resolverDuplicadoIA('usar')}
                accessibilityRole="button"
                accessibilityLabel={`Usar ${aiDuplicado.existenteNombre} que ya tengo y colocarlo en ${aiDuplicado.nombreLoc ?? 'esa ubicación'}`}
              >
                <Text style={styles.duplicadoAddText}>
                  Usar el que ya tengo
                  {aiDuplicado.nombreLoc ? ` (a ${aiDuplicado.nombreLoc})` : ''}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              style={({ pressed }) => [
                styles.duplicadoBtn,
                aiDuplicado.localizacionId ? styles.duplicadoCancelBtn : styles.duplicadoAddBtn,
                pressed && styles.pressed,
              ]}
              onPress={() => resolverDuplicadoIA('nuevo')}
              accessibilityRole="button"
              accessibilityLabel={`Añadir otro como ${aiDuplicado.sugerido}`}
            >
              <Text
                style={
                  aiDuplicado.localizacionId
                    ? styles.duplicadoCancelText
                    : styles.duplicadoAddText
                }
              >
                Añadir como «{aiDuplicado.sugerido}»
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.duplicadoBtn,
                styles.duplicadoCancelBtn,
                pressed && styles.pressed,
              ]}
              onPress={() => resolverDuplicadoIA('cancelar')}
              accessibilityRole="button"
              accessibilityLabel="Cancelar, no añadir nada"
            >
              <Text style={styles.duplicadoCancelText}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Modal de respaldo por si el navegador bloquea el micrófono o se prefiere escribir */}
      <Modal
        visible={voiceFallbackModal}
        transparent
        animationType="fade"
        onRequestClose={() => setVoiceFallbackModal(false)}
      >
        <View style={styles.modalBackdrop} accessibilityViewIsModal={true}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Asistente IA</Text>
              <Pressable
                onPress={() => setVoiceFallbackModal(false)}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel={'Cerrar asistente IA'}
              >
                <Text style={styles.modalCloseText}>Cerrar</Text>
              </Pressable>
            </View>
            <Text style={[styles.pageSubtitle, { marginBottom: 12 }]}>
              Dime qué quieres hacer (ej: "Añade mi cargador en el escritorio" o "He movido las llaves al armario").
            </Text>
            <TextInput
              style={[styles.addInput, { marginBottom: 12 }]}
              value={manualCommand}
              onChangeText={setManualCommand}
              placeholder="Escribe o dicta con el teclado..."
              placeholderTextColor={COLORS.mutedText}
              autoFocus
            />
            <Pressable
              style={styles.chooseLocationBtn}
              onPress={() => {
                setVoiceFallbackModal(false);
                processVoiceCommand(manualCommand);
                setManualCommand('');
              }}
              accessibilityRole="button"
              accessibilityLabel={'Enviar instrucción escrita al asistente IA'}
            >
              <Text style={styles.chooseLocationBtnText}>Enviar al asistente</Text>
            </Pressable>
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
  pressed: {
    opacity: 0.78,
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
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
  },
  topBar: {
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 56,
    paddingVertical: 12,
  },
  brandWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandLogo: {
    width: 45,
    height: 45,
  },
  topBarInner: {
    width: "100%",
    alignSelf: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 8,
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  brand: {
    fontSize: 22,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  roomBadge: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
    marginTop: 2,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
  },
  logoutBtnDanger: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: "#F5C2C2",
  },
  logoutText: {
    color: COLORS.text,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    fontSize: 15,
  },
  logoutTextDanger: {
    color: COLORS.danger,
  },
  scrollContent: {
    paddingHorizontal: 56,
    paddingVertical: 14,
    paddingBottom: 110,
  },
  pageContainer: {
    width: "100%",
    alignSelf: "center",
  },
  introSection: {
    marginBottom: 12,
  },
  pageTitle: {
    fontSize: 26,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
    lineHeight: 32,
    marginBottom: 4,
  },
  pageSubtitle: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  errorBannerText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
  },
  retryBtn: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  retryText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
    marginBottom: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  speakBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accent,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  speakBtnActive: {
    backgroundColor: COLORS.accent,
  },
  speakBtnText: {
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.accent,
  },
  speakBtnTextActive: {
    color: '#FFFFFF',
  },
  miniSpeakBtn: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: COLORS.lightGray,
  },
  spatialCard: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 6,
    marginBottom: 16,
    gap: 10,
  },
  spatialHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  spatialTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  spatialTitle: {
    fontSize: 16,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  spatialBodyText: {
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.text,
    lineHeight: 21,
  },
  desktopLayout: {
    width: "100%",
    gap: 20,
  },
  desktopLayoutWide: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 32,
  },
  desktopLeftCol: {
    flex: 1.5,
  },
  desktopRightCol: {
    flex: 1,
  },
  photosGrid: {
    gap: 12,
    marginBottom: 10,
  },
  photosGridWide: {
    flexDirection: "row",
  },
  photoCard: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  photoImage: {
    width: "100%",
    height: 175,
    backgroundColor: COLORS.lightGray,
  },
  photoOverlay: {
    padding: 12,
    backgroundColor: COLORS.card,
  },
  photoHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  photoTitle: {
    fontSize: 18,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  photoPill: {
    backgroundColor: COLORS.lightGray,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  photoPillText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
  },
  photoHint: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
  },
  filterBarRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 12,
  },
  filterRowInline: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.text,
    borderColor: COLORS.text,
  },
  filterChipText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
  },
  filterChipTextActive: {
    color: "#FFFFFF",
  },
  loadingCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 40,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  mainColumns: {
    gap: 24,
  },
  mainColumnsWide: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  column: {
    width: "100%",
  },
  columnMain: {
    flex: 1.35,
  },
  addObjectCard: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
    backgroundColor: COLORS.card,
    padding: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addInput: {
    flex: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
    backgroundColor: COLORS.card,
  },
  addBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  btnDisabled: {
    opacity: 0.55,
  },
  addBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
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
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
    textAlign: "center",
    lineHeight: 19,
  },
  objectsGrid: {
    gap: 10,
  },
  objectsGridWide: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  objectCard: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
    gap: 8,
  },
  objectCardGrid: {
    width: "49%",
    marginBottom: 0,
  },
  cardBody: {
    flex: 1,
    gap: 8,
  },
  cardCenter: {
    flex: 1,
    justifyContent: "center",
    gap: 8,
  },
  objectTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  objectTitleWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  cardDivider: {
    height: 0,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  locationTextWrap: {
    flex: 1,
    gap: 2,
  },
  assignedLabel: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
  },
  objectName: {
    fontSize: 17,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  estadoBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    flexShrink: 0,
    backgroundColor: COLORS.lightGray,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  estadoBadgeSuccess: {
    backgroundColor: COLORS.successSoft,
  },
  estadoBadgeDanger: {
    backgroundColor: COLORS.dangerSoft,
  },
  estadoBadgeText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
  },
  estadoBadgeTextSuccess: {
    color: COLORS.success,
  },
  estadoBadgeTextDanger: {
    color: COLORS.danger,
  },
  unassignedBadge: {
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  unassignedBadgeText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.warning,
  },
  locationBox: {
    backgroundColor: "#FAF7F5",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  updatedLocationBox: {
    backgroundColor: COLORS.lightGray,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "flex-end",
  },
  assignedName: {
    fontSize: 17,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  noLocationText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
  },
  motivoText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
  },
  objectActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  chooseLocationBtn: {
    flex: 1,
    minHeight: 36,
    backgroundColor: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  chooseLocationBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
  },
  duplicadoBox: {
    backgroundColor: COLORS.warningSoft,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    gap: 8,
  },
  duplicadoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  duplicadoTitle: {
    flex: 1,
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.warning,
  },
  duplicadoText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
    lineHeight: 19,
  },
  duplicadoActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  // Botones del aviso de nombre repetido: mismo alto que el resto y fáciles de pulsar
  duplicadoBtn: {
    flexGrow: 1,
    flexBasis: 140,
    minHeight: 44,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  duplicadoCancelBtn: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  duplicadoCancelText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
  },
  duplicadoAddBtn: {
    backgroundColor: COLORS.text,
  },
  duplicadoAddText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: "#FFFFFF",
    textAlign: "center",
  },
  sugeridoTag: {
    backgroundColor: COLORS.lightGray,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sugeridoTagText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
  },
  accesoLibreRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  accesoLibreRowActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  accesoLibreTitle: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  accesoLibreText: {
    fontSize: 13,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
    lineHeight: 19,
  },
  recuperarRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingVertical: 6,
    marginBottom: 10,
  },
  recuperarLink: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
    textDecorationLine: "underline",
  },
  trashBtn: {
    backgroundColor: COLORS.dangerSoft,
  },
  iconActionBtn: {
    minWidth: 36,
    minHeight: 36,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: COLORS.lightGray,
    alignItems: "center",
    justifyContent: "center",
  },
  iconActionText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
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
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 2,
  },
  locName: {
    flex: 1,
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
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
    backgroundColor: "#E3F2FD",
  },
  zoneTagText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
  },
  zoneTagTextRoom: {
    color: COLORS.accent,
  },
  zoneTagTextBath: {
    color: "#1565C0",
  },
  locType: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
    marginBottom: 4,
  },
  locDesc: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
    marginBottom: 8,
  },
  placedList: {
    flexDirection: "row",
    flexWrap: "wrap",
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
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
  },
  locEmpty: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
    marginTop: 4,
  },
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
    maxHeight: "82%",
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
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.mutedText,
    marginTop: 2,
  },
  modalCloseBtn: {
    backgroundColor: COLORS.lightGray,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  modalCloseText: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
  },
  modalFilterRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  modalList: {
    maxHeight: 380,
    flexShrink: 1,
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
  modalLocTop: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginBottom: 2,
  },
  modalLocName: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_700Bold",
    color: COLORS.text,
  },
  modalLocZone: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
  },
  modalLocDesc: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.mutedText,
  },
  selectedCheck: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.accent,
  },
  selectArrow: {
    fontSize: 15,
    fontFamily: "AtkinsonHyperlegible_400Regular",
    color: COLORS.text,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  lightboxCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    width: "100%",
    maxWidth: 820,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  lightboxHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  lightboxImage: {
    width: "100%",
    height: 460,
    borderRadius: 10,
    backgroundColor: COLORS.lightGray,
  },
  fabMic: {
    position: 'absolute',
    right: 24,
    bottom: 24,
    zIndex: 20,
    maxWidth: 420,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  fabMicListening: {
    backgroundColor: COLORS.danger,
  },
  fabMicInfo: {
    backgroundColor: COLORS.text,
  },
  fabMicText: {
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
  },
  voiceDupCard: {
    backgroundColor: COLORS.card,
    flexDirection: 'column',
    alignItems: 'stretch',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
    gap: 10,
  },
  voiceBannerOk: {
    backgroundColor: COLORS.success,
  },
  voiceBannerError: {
    backgroundColor: COLORS.danger,
  },
  voiceBannerHeard: {
    color: '#FFFFFF',
    opacity: 0.85,
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
  },
  voiceBanner: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 90,
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: COLORS.text,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  voiceBannerText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
  },
});