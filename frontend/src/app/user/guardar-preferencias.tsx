import React, { useState } from 'react';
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

type Choice = 'no' | 'si' | null;

const MIN_PASSWORD = 6;

export default function GuardarPreferenciasScreen() {
  const router = useRouter();
  const { session, isLoading } = useAuth();

  const [choice, setChoice] = useState<Choice>(null);
  const [nombre, setNombre] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);

  // ¿El correo de esta reserva ya tiene una cuenta? Lo responde la base de datos.
  const cuenta = useCuentaHuesped(session);
  const [yaExisteAlRegistrar, setYaExisteAlRegistrar] = useState(false);
  const checking = cuenta.loading;
  const tieneCuenta = cuenta.tieneCuenta || yaExisteAlRegistrar;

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

  const handleCreateAccount = async () => {
    const cleanNombre = nombre.trim();

    if (!cleanNombre) {
      setError('Escribe tu nombre.');
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      // El nombre y la reserva viajan en los datos del usuario; un trigger de la base de
      // datos crea la fila en `huespedes` y vincula la reserva a la cuenta.
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: session.email,
        password,
        options: {
          data: { nombre: cleanNombre, reserva_numero: session.reservaNumero },
        },
      });

      // Con la confirmación de correo activada, un correo ya registrado no da error
      const yaExiste =
        (signUpError &&
          /already registered|already been registered/i.test(signUpError.message)) ||
        (data?.user?.identities && data.user.identities.length === 0);
      if (yaExiste) {
        setYaExisteAlRegistrar(true);
        return;
      }
      if (signUpError) throw new Error(signUpError.message);

      // La estancia se sigue gestionando con la sesión de huésped; se cierra la de Auth
      await supabase.auth.signOut();
      setCreated(true);
    } catch (err: any) {
      setError(err?.message || 'No se pudo crear la cuenta. Inténtalo de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  const stay = `${new Date(session.entrada).toLocaleDateString('es-ES')} — ${new Date(
    session.salida
  ).toLocaleDateString('es-ES')}`;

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
              onPress={goBack}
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
            <View style={base.introSection}>
              <Text style={base.pageTitle} accessibilityRole="header">
                Guardar mis preferencias
              </Text>
              <Text style={base.pageSubtitle}>
                Decide si quieres que recordemos dónde te gusta encontrar tus objetos. Es voluntario
                y puedes cambiar de opinión.
              </Text>
            </View>

            {checking ? (
              <View style={base.loadingCard}>
                <ActivityIndicator size="large" color={COLORS.accent} />
                <Text style={base.loadingText}>Comprobando tu reserva...</Text>
              </View>
            ) : tieneCuenta && !created ? (
              <View style={base.card} accessibilityLiveRegion="polite">
                <View style={base.infoRow}>
                  <MaterialIcons name="account-circle" size={22} color={COLORS.text} />
                  <Text style={styles.optionTitle} accessibilityRole="header">
                    Ya tienes una cuenta
                  </Text>
                </View>
                <Text style={styles.bodyText}>
                  El correo de tu reserva ({session.email}) ya tiene una cuenta, así que tus
                  preferencias se guardan en ella y podrás recuperarlas en futuras estancias.
                </Text>
                <Pressable
                  style={({ pressed }) => [base.darkBtn, styles.fullBtn, pressed && base.pressed]}
                  onPress={goBack}
                  accessibilityRole="button"
                  accessibilityLabel={'Volver a la lista de mis objetos'}
                >
                  <Text style={base.darkBtnText}>Volver a mis objetos</Text>
                </Pressable>
              </View>
            ) : created ? (
              <View
                style={[base.card, styles.doneCard]}
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
              >
                <View style={base.infoRow}>
                  <MaterialIcons name="check-circle" size={22} color={COLORS.success} />
                  <Text style={styles.optionTitle}>Cuenta creada</Text>
                </View>
                <Text style={styles.bodyText}>
                  Hemos guardado tus preferencias en tu cuenta ({session.email}). Podrás
                  recuperarlas en futuras estancias con tu correo y tu contraseña.
                </Text>
                <Pressable
                  style={({ pressed }) => [base.darkBtn, styles.fullBtn, pressed && base.pressed]}
                  onPress={goBack}
                  accessibilityRole="button"
                  accessibilityLabel={'Volver a la lista de mis objetos'}
                >
                  <Text style={base.darkBtnText}>Volver a mis objetos</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={base.sectionTitle} accessibilityRole="header">
                  ¿Qué prefieres?
                </Text>

                {/* Opción: no guardar */}
                <Pressable
                  style={({ pressed }) => [
                    base.card,
                    styles.optionCard,
                    choice === 'no' && styles.optionCardActive,
                    pressed && base.pressed,
                  ]}
                  onPress={() => {
                    setChoice('no');
                    setError('');
                  }}
                  accessibilityRole="radio"
                  aria-checked={choice === 'no'}
                  accessibilityState={{ checked: choice === 'no' }}
                  accessibilityLabel="No guardar mis preferencias. Tu sesión solo se guardará durante tu estancia."
                >
                  <View style={base.infoRow}>
                    <MaterialIcons
                      name={choice === 'no' ? 'radio-button-checked' : 'radio-button-unchecked'}
                      size={22}
                      color={choice === 'no' ? COLORS.text : COLORS.mutedText}
                    />
                    <Text style={styles.optionTitle}>No guardar mis preferencias</Text>
                  </View>
                  <Text style={styles.bodyText}>
                    Tu sesión solo se guardará durante el tiempo de tu estancia ({stay}). Pasada tu
                    estancia no podrás recuperar tus preferencias en futuras reservas.
                  </Text>
                </Pressable>

                {choice === 'no' ? (
                  <Pressable
                    style={({ pressed }) => [base.darkBtn, styles.fullBtn, pressed && base.pressed]}
                    onPress={goBack}
                    accessibilityRole="button"
                    accessibilityLabel={'Continuar sin guardar en cuenta y volver a mis objetos'}
                  >
                    <Text style={base.darkBtnText}>Continuar sin guardar</Text>
                  </Pressable>
                ) : null}

                {/* Opción: guardar */}
                <Pressable
                  style={({ pressed }) => [
                    base.card,
                    styles.optionCard,
                    choice === 'si' && styles.optionCardActive,
                    pressed && base.pressed,
                  ]}
                  onPress={() => {
                    setChoice('si');
                    setError('');
                  }}
                  accessibilityRole="radio"
                  aria-checked={choice === 'si'}
                  accessibilityState={{ checked: choice === 'si' }}
                  accessibilityLabel="Guardar mis preferencias creando una cuenta. Podrás recuperarlas en futuras estancias."
                >
                  <View style={base.infoRow}>
                    <MaterialIcons
                      name={choice === 'si' ? 'radio-button-checked' : 'radio-button-unchecked'}
                      size={22}
                      color={choice === 'si' ? COLORS.text : COLORS.mutedText}
                    />
                    <Text style={styles.optionTitle}>Guardar mis preferencias</Text>
                  </View>
                  <Text style={styles.bodyText}>
                    Crea una cuenta con el correo electrónico asociado a tu reserva, eligiendo una
                    contraseña. Así tus preferencias quedarán guardadas en tu cuenta y podrás
                    recuperarlas en futuras estancias.
                  </Text>
                </Pressable>

                {choice === 'si' ? (
                  <View style={[base.card, styles.formCard]}>
                    <Text style={styles.formTitle} accessibilityRole="header">
                      Crea tu cuenta
                    </Text>

                    {error ? (
                      <View
                        style={styles.errorBox}
                        accessibilityRole="alert"
                        accessibilityLiveRegion="polite"
                      >
                        <Text style={base.errorBannerText}>{error}</Text>
                      </View>
                    ) : null}

                    <View style={styles.readonlyRow}>
                      <View style={styles.readonlyBox}>
                        <Text style={base.infoLabel}>Número de reserva</Text>
                        <Text style={base.infoName}>{session.reservaNumero}</Text>
                      </View>
                      <View style={styles.readonlyBox}>
                        <Text style={base.infoLabel}>Correo de tu reserva</Text>
                        <Text style={base.infoName}>{session.email}</Text>
                      </View>
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Nombre *</Text>
                      <CampoTexto
                        style={base.input}
                        value={nombre}
                        onChangeText={setNombre}
                        placeholder="Tu nombre"
                        placeholderTextColor={COLORS.mutedText}
                        autoCapitalize="words"
                        autoComplete="name"
                        accessibilityLabel="Nombre"
                      />
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Contraseña *</Text>
                      <CampoTexto
                        style={base.input}
                        value={password}
                        onChangeText={setPassword}
                        placeholder={`Mínimo ${MIN_PASSWORD} caracteres`}
                        placeholderTextColor={COLORS.mutedText}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="new-password"
                        onSubmitEditing={handleCreateAccount}
                        accessibilityLabel={`Contraseña, mínimo ${MIN_PASSWORD} caracteres`}
                      />
                      <Pressable
                        style={({ pressed }) => [styles.toggleRow, pressed && base.pressed]}
                        onPress={() => setShowPassword((v) => !v)}
                        accessibilityRole="switch"
                        aria-checked={showPassword}
                        accessibilityState={{ checked: showPassword }}
                        accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Ver contraseña en texto'}
                      >
                        <MaterialIcons
                          name={showPassword ? 'visibility-off' : 'visibility'}
                          size={18}
                          color={COLORS.mutedText}
                        />
                        <Text style={styles.toggleText}>
                          {showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        </Text>
                      </Pressable>
                    </View>

                    <Text style={styles.consentText}>
                      La cuenta se crea con el correo de tu reserva y no se puede cambiar aquí. Al
                      crearla das tu consentimiento para guardar tu nombre, tu correo y tus
                      preferencias de ubicación de objetos. Solo guardamos estos datos.
                    </Text>

                    <Pressable
                      style={({ pressed }) => [
                        base.accentBtn,
                        styles.fullBtn,
                        submitting && base.btnDisabled,
                        pressed && base.pressed,
                      ]}
                      onPress={handleCreateAccount}
                      disabled={submitting}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: submitting }}
                      accessibilityLabel={'Crear tu cuenta con este correo y guardar tus preferencias'}
                    >
                      {submitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={base.accentBtnText}>Crear cuenta y guardar preferencias</Text>
                      )}
                    </Pressable>
                  </View>
                ) : null}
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
      optionCard: {
        borderWidth: 2,
  },
      optionCardActive: {
        borderColor: COLORS.text,
  },
      optionTitle: {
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
      marginBottom: 12,
  },
      doneCard: {
        borderColor: COLORS.successSoft,
      backgroundColor: COLORS.successSoft,
  },
      formCard: {
        gap: 12,
  },
      formTitle: {
        fontSize: 17,
      fontFamily: 'AtkinsonHyperlegible_700Bold',
      color: COLORS.text,
  },
      errorBox: {
        backgroundColor: COLORS.dangerSoft,
      borderLeftWidth: 4,
      borderLeftColor: COLORS.danger,
      borderRadius: 10,
      padding: 12,
  },
      readonlyRow: {
        flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
  },
      readonlyBox: {
        flexGrow: 1,
      flexBasis: 220,
      backgroundColor: '#FAF7F5',
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 2,
  },
      inputGroup: {
        gap: 6,
  },
      label: {
        fontSize: 16,
      fontFamily: 'AtkinsonHyperlegible_700Bold',
      color: COLORS.text,
  },
      toggleRow: {
        flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      paddingVertical: 4,
  },
      toggleText: {
        fontSize: 16,
      fontFamily: 'AtkinsonHyperlegible_700Bold',
      color: COLORS.mutedText,
  },
      consentText: {
        fontSize: 16,
      fontFamily: 'AtkinsonHyperlegible_400Regular',
      color: COLORS.mutedText,
      lineHeight: 22,
  },
});
