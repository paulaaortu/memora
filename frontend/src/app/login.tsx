import React, { useState } from 'react';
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
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { useResponsive } from '../hooks/use-responsive';

const COLORS = {
  background: '#F5F3F0',
  text: '#2D1A16',
  accent: '#BA0071',
  card: '#FFFFFF',
  border: '#DDD5CE',
  mutedText: '#8A7570',
  danger: '#C62828',
  rightPanel: '#3A2420',   // marrón oscuro cálido
};

function GridIcon({ size = 7 }: { size?: number }) {
  const gap = size < 9 ? 3 : 4;
  return (
    <View style={{ marginRight: 8, gap }}>
      {[0, 1].map((row) => (
        <View key={row} style={{ flexDirection: 'row', gap }}>
          {[0, 1].map((col) => (
            <View
              key={col}
              style={{
                width: size,
                height: size,
                borderRadius: 2,
                backgroundColor: '#BA0071',
                opacity: row === 0 && col === 0 ? 0.4 : 1,
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const { session, isLoading, login, loginConCuenta } = useAuth();
  const { isPhone } = useResponsive();
  // 'reserva': número de reserva + correo · 'cuenta': correo + contraseña de su cuenta
  const [modo, setModo] = useState<'reserva' | 'cuenta'>('reserva');
  const [reservationNumber, setReservationNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { width } = useWindowDimensions();

  const isDesktop = Platform.OS === 'web' && width >= 700;

  if (!isLoading && session) {
    return <Redirect href="/user" />;
  }

  const conCuenta = modo === 'cuenta';

  const handleLogin = async () => {
    const cleanReserva = reservationNumber.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (conCuenta ? !cleanEmail || !password : !cleanReserva || !cleanEmail) {
      setError(
        conCuenta
          ? 'Por favor, introduce tu correo electrónico y tu contraseña.'
          : 'Por favor, introduce tu número de reserva y tu correo electrónico.'
      );
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setError('Introduce un formato de correo válido (ej: huesped@hotel.com).');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      if (conCuenta) {
        await loginConCuenta(cleanEmail, password);
      } else {
        await login(cleanReserva, cleanEmail);
      }
      router.replace('/user');
    } catch (err: any) {
      setError(err?.message || 'No se pudo validar tu reserva. Inténtalo de nuevo.');
    } finally {
      setSubmitting(false);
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
          <GridIcon size={isDesktop ? 9 : 7} />
          <Text style={[s.logoText, isDesktop && s.logoTextDesktop]}>mémora.</Text>
        </View>
      </View>

      {/* Acceso admin */}
      <TouchableOpacity
        style={s.linkRow}
        onPress={() => router.push('/admin/login')}
        accessibilityRole="button"
        accessibilityLabel="Acceso para administradores"
      >
        <Text style={s.linkText}>Acceso para administradores →</Text>
      </TouchableOpacity>

      {/* Cabecera */}
      <View style={s.headerArea}>
        <Text style={s.eyebrow}>TU LUGAR FAMILIAR</Text>
        <Text style={[s.heading, isDesktop && s.headingDesktop]}>
          {conCuenta ? 'Inicia sesión\ncon tu cuenta.' : 'Bienvenida\nde nuevo.'}
        </Text>
        <Text style={s.subheading}>
          {conCuenta
            ? 'Introduce el correo y contraseña de tu cuenta para entrar en tu reserva.'
            : 'Tus cosas. Tus preferencias. Todo aquí.'}
        </Text>
      </View>

      {error ? (
        <View style={s.errorBox}>
          <Text style={s.errorText}>{error}</Text>
        </View>
      ) : null}

      {conCuenta ? null : (
        <View style={s.fieldGroup}>
          <Text style={s.label}>Número de reserva *</Text>
          <TextInput
            style={s.input}
            value={reservationNumber}
            onChangeText={setReservationNumber}
            placeholder="Ej: R-2026-0040"
            placeholderTextColor={COLORS.mutedText}
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel="Número de reserva"
          />
        </View>
      )}

      <View style={s.fieldGroup}>
        <Text style={s.label}>Correo electrónico *</Text>
        <TextInput
          style={s.input}
          value={email}
          onChangeText={setEmail}
          placeholder="ejemplo@hotel.com"
          placeholderTextColor={COLORS.mutedText}
          autoCapitalize="none"
          keyboardType="email-address"
          autoCorrect={false}
          accessibilityLabel="Correo electrónico"
        />
      </View>

      {conCuenta ? (
        <View style={s.fieldGroup}>
          <Text style={s.label}>Contraseña *</Text>
          <TextInput
            style={s.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Tu contraseña"
            placeholderTextColor={COLORS.mutedText}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            onSubmitEditing={handleLogin}
            accessibilityLabel="Contraseña"
          />
        </View>
      ) : null}

      <TouchableOpacity
        style={[s.button, submitting && s.buttonDisabled]}
        onPress={handleLogin}
        activeOpacity={0.88}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <>
            <Text style={s.buttonText}>
              {conCuenta ? 'Iniciar sesión' : 'Acceder a mi Habitación'}
            </Text>
            <Text style={s.buttonArrow}>→</Text>
          </>
        )}
      </TouchableOpacity>

      <Pressable
        style={s.toggleModoBtn}
        onPress={() => {
          setModo(conCuenta ? 'reserva' : 'cuenta');
          setError('');
        }}
        accessibilityRole="button"
      >
        <Text style={s.toggleModoText}>
          {conCuenta
            ? 'Entrar con mi número de reserva'
            : '¿Ya tienes una cuenta? Inicia sesión'}
        </Text>
      </Pressable>

      <View style={[s.footer, isDesktop && s.footerDesktop]}>
        <Text style={s.footerText}>Un detalle más. Una mejor estancia.</Text>
        <Text style={s.footerText}>Accesibilidad</Text>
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
        <Text style={s.rightEyebrow}>✦  EL CONFORT ESTÁ EN LOS DETALLES</Text>
        <Text style={s.rightHeading}>{'No solo\nuna habitación.\nTu habitación.'}</Text>
        <Text style={s.rightSub}>
          {'Un lugar familiar para tus cosas de siempre.\nPara que te sientas en casa, simplemente.'}
        </Text>
        <View style={s.rightDivider} />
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
    flexDirection: 'row',
    backgroundColor: COLORS.background,
  },

  /* Panel izquierdo */
  leftPanel: {
    width: 480,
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
  logoRow: { flexDirection: 'row', alignItems: 'center' },
  logoText: {
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    fontSize: 19,
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  logoTextDesktop: { fontSize: 22 },

  /* Link admin */
  linkRow: { marginBottom: 36 },
  linkText: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 13,
    color: COLORS.mutedText,
  },

  /* Cabecera */
  headerArea: { marginBottom: 28 },
  eyebrow: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 10,
    letterSpacing: 2.5,
    color: COLORS.mutedText,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  heading: {
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    fontSize: 34,
    color: COLORS.text,
    lineHeight: 42,
    marginBottom: 8,
  },
  headingDesktop: { fontSize: 44, lineHeight: 54 },
  subheading: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 14,
    color: COLORS.mutedText,
    lineHeight: 21,
  },

  /* Error */
  errorBox: {
    backgroundColor: '#FFEBEE',
    borderLeftWidth: 3,
    borderLeftColor: COLORS.danger,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6,
    marginBottom: 18,
  },
  errorText: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.danger,
    fontSize: 13,
    lineHeight: 18,
  },

  /* Campos */
  fieldGroup: { marginBottom: 18 },
  label: {
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    fontSize: 13,
    color: COLORS.text,
    marginBottom: 7,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'web' ? 13 : 12,
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.text,
    backgroundColor: COLORS.card,
  },

  /* Botón */
  button: {
    backgroundColor: COLORS.accent,
    borderRadius: 6,
    paddingVertical: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.65 },
  buttonText: {
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    fontSize: 15,
    color: '#fff',
  },
  buttonArrow: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 20,
    color: '#fff',
  },

  /* Cambio de modo */
  toggleModoBtn: {
    marginTop: 16,
    alignItems: 'center',
    paddingVertical: 8,
  },
  toggleModoText: {
    color: COLORS.text,
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    textDecorationLine: 'underline',
  },

  /* Footer */
  footer: {
    marginTop: 28,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 4,
  },
  footerDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 0,
  },
  footerText: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 11,
    color: COLORS.mutedText,
  },

  /* Panel derecho */
  rightPanel: {
    flex: 1,
    backgroundColor: COLORS.rightPanel,
    justifyContent: 'flex-end',
    padding: 56,
    paddingBottom: 64,
  },
  rightEyebrow: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 10,
    letterSpacing: 2.5,
    color: 'rgba(255,255,255,0.5)',
    textTransform: 'uppercase',
    marginBottom: 20,
  },
  rightHeading: {
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    fontSize: 46,
    color: '#fff',
    lineHeight: 56,
    marginBottom: 18,
  },
  rightSub: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 15,
    color: 'rgba(255,255,255,0.65)',
    lineHeight: 24,
    marginBottom: 32,
  },
  rightDivider: {
    width: 40,
    height: 2,
    backgroundColor: COLORS.accent,
    borderRadius: 1,
  },
});
