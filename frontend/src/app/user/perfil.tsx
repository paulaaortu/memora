import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CampoTexto } from '../../components/campo-texto';
import { Redirect, useRouter } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useCuentaHuesped } from '../../hooks/use-cuenta-huesped';
import { supabase } from '../../services/supabase';
import { BUTTON_PADDING_VERTICAL, COLORS, base } from '../../constants/memora-styles';

const LOGO_IMAGE = require('../../../assets/images/logo.svg');

interface PreferenciaRow {
  id: string;
  objeto_id: string;
  localizacion_id: string;
}

interface Nombre {
  id: string;
  nombre: string;
}

export default function PerfilScreen() {
  const router = useRouter();
  const { session, isLoading } = useAuth();
  const cuenta = useCuentaHuesped(session);

  const [preferencias, setPreferencias] = useState<PreferenciaRow[]>([]);
  const [objetos, setObjetos] = useState<Nombre[]>([]);
  const [localizaciones, setLocalizaciones] = useState<Nombre[]>([]);
  const [loadingPrefs, setLoadingPrefs] = useState(true);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Borrar preferencias: confirmación dentro de la página (sin diálogos del navegador)
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [errorBorrar, setErrorBorrar] = useState('');

  // Eliminar cuenta: se pide la contraseña para confirmar que es el titular
  const [pedirPassword, setPedirPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [eliminando, setEliminando] = useState(false);
  const [errorCuenta, setErrorCuenta] = useState('');
  const [cuentaEliminada, setCuentaEliminada] = useState(false);

  const fetchPreferencias = useCallback(async () => {
    if (!session) return;
    setLoadingPrefs(true);
    try {
      const { data: prefs, error } = await supabase
        .from('preferencias')
        .select('id, objeto_id, localizacion_id')
        .eq('reserva_id', session.reservaId);
      if (error) throw error;

      const lista = (prefs as PreferenciaRow[]) || [];
      const objIds = [...new Set(lista.map((p) => p.objeto_id))];
      const [objRes, locRes] = await Promise.all([
        objIds.length
          ? supabase.from('objetos').select('id, nombre').in('id', objIds)
          : Promise.resolve({ data: [], error: null }),
        supabase
          .from('localizaciones')
          .select('id, nombre')
          .eq('habitacion_id', session.habitacionId),
      ]);
      if (objRes.error) throw objRes.error;
      if (locRes.error) throw locRes.error;

      setPreferencias(lista);
      setObjetos((objRes.data as Nombre[]) || []);
      setLocalizaciones((locRes.data as Nombre[]) || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudieron cargar tus preferencias.');
    } finally {
      setLoadingPrefs(false);
    }
  }, [session]);

  useEffect(() => {
    fetchPreferencias();
  }, [fetchPreferencias]);

  const lista = useMemo(() => {
    const objMap = new Map(objetos.map((o) => [o.id, o.nombre]));
    const locMap = new Map(localizaciones.map((l) => [l.id, l.nombre]));
    return preferencias
      .map((p) => ({
        id: p.id,
        objeto: objMap.get(p.objeto_id) ?? 'Objeto',
        sitio: locMap.get(p.localizacion_id) ?? 'Sin sitio',
      }))
      .sort((a, b) => a.objeto.localeCompare(b.objeto, 'es'));
  }, [preferencias, objetos, localizaciones]);

  if (isLoading) {
    return (
      <View style={base.center}>
        <ActivityIndicator size="large" color={COLORS.accent} />
        <Text style={base.loadingText}>Cargando...</Text>
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/user'));

  const handleBorrarPreferencias = async () => {
    setBorrando(true);
    setErrorBorrar('');
    setSuccessMsg('');
    try {
      const { data, error } = await supabase
        .from('preferencias')
        .delete()
        .eq('reserva_id', session.reservaId)
        .select('id');
      if (error) throw error;
      // Si los permisos impiden borrar, Supabase no da error: simplemente no borra nada
      if (!data || data.length === 0) {
        throw new Error('No se ha podido borrar: no tienes permiso para borrar estas preferencias.');
      }
      setPreferencias([]);
      setConfirmarBorrar(false);
      setSuccessMsg('Tus preferencias se han borrado.');
    } catch (err: any) {
      setErrorBorrar(err?.message || 'No se pudieron borrar tus preferencias.');
    } finally {
      setBorrando(false);
    }
  };

  const handleEliminarCuenta = async () => {
    if (!password) {
      setErrorCuenta('Escribe tu contraseña para confirmar.');
      return;
    }

    setEliminando(true);
    setErrorCuenta('');
    setSuccessMsg('');
    try {
      // Confirma que es el titular de la cuenta antes de eliminarla
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: session.email,
        password,
      });
      if (signInError) {
        throw new Error(
          /invalid login credentials/i.test(signInError.message)
            ? 'La contraseña no es correcta.'
            : signInError.message
        );
      }

      const { error } = await supabase.rpc('eliminar_mi_cuenta');
      if (error) throw error;

      setPreferencias([]);
      setPassword('');
      setPedirPassword(false);
      setCuentaEliminada(true);
    } catch (err: any) {
      setErrorCuenta(err?.message || 'No se pudo eliminar la cuenta.');
    } finally {
      // La estancia sigue con la sesión de huésped; se cierra siempre la de Auth
      await supabase.auth.signOut();
      setEliminando(false);
    }
  };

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
                Habitación {session.habitacionNumero} · Reserva {session.reservaNumero}
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              base.logoutBtn,
              { flexDirection: 'row', alignItems: 'center', gap: 6 },
              pressed && base.pressed,
            ]}
            onPress={() => router.replace('/user')}
            accessibilityRole="button"
            accessibilityLabel={'Volver a la lista de mis objetos'}
          >
            <MaterialIcons
              name="arrow-back"
              size={18}
              color={COLORS.text}
              accessible={false}
              importantForAccessibility="no"
            />
            <Text style={base.logoutText}>Mis objetos</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={base.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={[base.pageContainer, styles.narrow]}>
          {errorMsg ? (
            <View
              style={base.errorBanner}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              <Text style={base.errorBannerText}>{errorMsg}</Text>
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

          {cuenta.loading ? (
            <View style={base.loadingCard}>
              <ActivityIndicator size="large" color={COLORS.accent} />
            </View>
          ) : cuentaEliminada || !cuenta.tieneCuenta ? (
            <View style={base.card} accessibilityLiveRegion="polite">
              <View style={base.infoRow}>
                <MaterialIcons
                  name={cuentaEliminada ? 'check-circle' : 'account-circle'}
                  size={22}
                  color={cuentaEliminada ? COLORS.success : COLORS.text}
                />
                <Text style={styles.cardTitle} accessibilityRole="header">
                  {cuentaEliminada ? 'Cuenta eliminada' : 'No tienes una cuenta'}
                </Text>
              </View>
              <Text style={styles.bodyText}>
                {cuentaEliminada
                  ? 'Hemos eliminado tu cuenta y tus preferencias guardadas. Puedes seguir usando la app durante tu estancia.'
                  : 'Crea una cuenta con el correo de tu reserva para guardar tus preferencias.'}
              </Text>
              <Pressable
                style={({ pressed }) => [base.darkBtn, styles.fullBtn, pressed && base.pressed]}
                onPress={
                  cuentaEliminada ? goBack : () => router.replace('/user/guardar-preferencias')
                }
                accessibilityRole="button"
                accessibilityLabel={
                  cuentaEliminada
                    ? 'Volver a la lista de mis objetos'
                    : 'Crear una cuenta para guardar mis preferencias'
                }
              >
                <Text style={base.darkBtnText}>
                  {cuentaEliminada ? 'Volver a mis objetos' : 'Guardar mis preferencias'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Cabecera del perfil */}
              <View style={[base.card, styles.profileCard]}>
                <MaterialIcons name="account-circle" size={56} color={COLORS.text} />
                <View style={{ flex: 1 }}>
                  <Text style={base.pageTitle} accessibilityRole="header">
                    Hola{cuenta.nombre ? `, ${cuenta.nombre}` : ''}
                  </Text>
                  <Text style={base.pageSubtitle}>{session.email}</Text>
                </View>
              </View>

              {/* Mis preferencias */}
              <Text style={[base.sectionTitle, styles.sectionGap]} accessibilityRole="header">
                Mis preferencias ({lista.length})
              </Text>
              <View style={base.card}>
                {loadingPrefs ? (
                  <ActivityIndicator size="small" color={COLORS.accent} />
                ) : lista.length === 0 ? (
                  <Text style={styles.bodyText}>
                    Aún no has elegido dónde quieres encontrar tus objetos en esta estancia.
                  </Text>
                ) : (
                  lista.map((p, i) => (
                    <View key={p.id}>
                      {i > 0 ? <View style={[base.cardDivider, styles.rowDivider]} /> : null}
                      <View
                        style={styles.prefRow}
                        accessible
                        accessibilityLabel={`${p.objeto}: ${p.sitio}`}
                      >
                        <Text style={styles.prefObject}>{p.objeto}</Text>
                        <View style={styles.prefPlace}>
                          <MaterialIcons name="location-on" size={16} color={COLORS.mutedText} />
                          <Text style={styles.prefPlaceText}>{p.sitio}</Text>
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </View>

              {/* Gestión de datos */}
              <Text style={[base.sectionTitle, styles.sectionGap]} accessibilityRole="header">
                Mis datos
              </Text>

              <View style={base.card}>
                <Text style={styles.cardTitle}>Borrar mis preferencias</Text>
                <Text style={styles.bodyText}>
                  Borra las ubicaciones que has elegido para tus objetos. Tu cuenta se mantiene.
                </Text>
                {errorBorrar ? (
                  <View style={styles.inlineError} accessibilityRole="alert">
                    <Text style={base.errorBannerText}>{errorBorrar}</Text>
                  </View>
                ) : null}

                {confirmarBorrar ? (
                  <View style={styles.confirmBox} accessibilityLiveRegion="polite">
                    <Text style={styles.confirmText}>
                      ¿Seguro? Se borrarán las ubicaciones de tus {lista.length} objetos en esta
                      estancia.
                    </Text>
                    <View style={base.actionsRow}>
                      <Pressable
                        style={({ pressed }) => [base.lightBtn, pressed && base.pressed]}
                        onPress={() => {
                          setConfirmarBorrar(false);
                          setErrorBorrar('');
                        }}
                        disabled={borrando}
                        accessibilityRole="button"
                        accessibilityLabel={'Cancelar y mantener mis preferencias'}
                      >
                        <Text style={base.lightBtnText}>Cancelar</Text>
                      </Pressable>
                      <Pressable
                        style={({ pressed }) => [
                          styles.dangerBtn,
                          borrando && base.btnDisabled,
                          pressed && base.pressed,
                        ]}
                        onPress={handleBorrarPreferencias}
                        disabled={borrando}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: borrando }}
                        accessibilityLabel={'Confirmar el borrado de todas las ubicaciones'}
                      >
                        {borrando ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.dangerBtnText}>Sí, borrar</Text>
                        )}
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <Pressable
                    style={({ pressed }) => [
                      base.lightBtn,
                      styles.actionBtn,
                      lista.length === 0 && base.btnDisabled,
                      pressed && base.pressed,
                    ]}
                    onPress={() => {
                      setSuccessMsg('');
                      setConfirmarBorrar(true);
                    }}
                    disabled={lista.length === 0}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: lista.length === 0 }}
                    accessibilityLabel={lista.length === 0 ? 'No tienes preferencias para borrar' : 'Borrar las ubicaciones de todos los objetos'}
                  >
                    <MaterialIcons name="delete-outline" size={18} color={COLORS.text} />
                    <Text style={base.lightBtnText}>Borrar mis preferencias</Text>
                  </Pressable>
                )}
              </View>

              <View style={[base.card, styles.dangerCard]}>
                <Text style={styles.cardTitle}>Eliminar mi cuenta</Text>
                <Text style={styles.bodyText}>
                  Elimina tu cuenta y todas tus preferencias guardadas, también las de esta
                  estancia. No se puede deshacer.
                </Text>

                {pedirPassword ? (
                  <View style={styles.passwordGroup} accessibilityLiveRegion="polite">
                    <Text style={styles.confirmText}>
                      ¿Seguro? Esta acción no se puede deshacer. Escribe tu contraseña para
                      confirmar.
                    </Text>
                    <Text style={styles.label}>Contraseña</Text>
                    <CampoTexto
                      style={base.input}
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Tu contraseña"
                      placeholderTextColor={COLORS.mutedText}
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="current-password"
                      onSubmitEditing={handleEliminarCuenta}
                      accessibilityLabel="Contraseña de tu cuenta"
                    />
                    {errorCuenta ? (
                      <View style={styles.inlineError} accessibilityRole="alert">
                        <Text style={base.errorBannerText}>{errorCuenta}</Text>
                      </View>
                    ) : null}
                    <View style={base.actionsRow}>
                      <Pressable
                        style={({ pressed }) => [base.lightBtn, pressed && base.pressed]}
                        onPress={() => {
                          setPedirPassword(false);
                          setPassword('');
                          setErrorCuenta('');
                        }}
                        disabled={eliminando}
                        accessibilityRole="button"
                        accessibilityLabel={'Cancelar y conservar mi cuenta'}
                      >
                        <Text style={base.lightBtnText}>Cancelar</Text>
                      </Pressable>
                      <Pressable
                        style={({ pressed }) => [
                          styles.dangerBtn,
                          eliminando && base.btnDisabled,
                          pressed && base.pressed,
                        ]}
                        onPress={handleEliminarCuenta}
                        disabled={eliminando}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: eliminando }}
                        accessibilityLabel={'Confirmar la eliminación permanente de mi cuenta'}
                      >
                        {eliminando ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.dangerBtnText}>Sí, eliminar mi cuenta</Text>
                        )}
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <Pressable
                    style={({ pressed }) => [
                      base.lightBtn,
                      styles.actionBtn,
                      styles.dangerLightBtn,
                      pressed && base.pressed,
                    ]}
                    onPress={() => {
                      setErrorCuenta('');
                      setSuccessMsg('');
                      setPedirPassword(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={'Iniciar el proceso para eliminar mi cuenta'}
                  >
                    <MaterialIcons name="person-remove" size={18} color={COLORS.danger} />
                    <Text style={[base.lightBtnText, { color: COLORS.danger }]}>
                      Eliminar mi cuenta
                    </Text>
                  </Pressable>
                )}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  narrow: {
    maxWidth: 720,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  sectionGap: {
    marginTop: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 17,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  bodyText: {
    fontSize: 16,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    lineHeight: 22,
  },
  fullBtn: {
    flex: 0,
    alignSelf: 'stretch',
    paddingVertical: BUTTON_PADDING_VERTICAL,
  },
  rowDivider: {
    marginVertical: 8,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  prefObject: {
    fontSize: 16,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  prefPlace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  prefPlaceText: {
    fontSize: 16,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
  },
  actionBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: BUTTON_PADDING_VERTICAL,
  },
  inlineError: {
    backgroundColor: COLORS.dangerSoft,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.danger,
    borderRadius: 8,
    padding: 10,
  },
  confirmBox: {
    gap: 10,
  },
  confirmText: {
    fontSize: 16,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.danger,
    lineHeight: 22,
  },
  dangerCard: {
    borderColor: COLORS.dangerSoft,
  },
  dangerLightBtn: {
    backgroundColor: COLORS.dangerSoft,
  },
  passwordGroup: {
    gap: 10,
  },
  label: {
    fontSize: 16,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
  },
  dangerBtn: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 16,
    paddingVertical: BUTTON_PADDING_VERTICAL,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
  },
  dangerBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
  },
});
