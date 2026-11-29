import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Pressable,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { useResponsive } from '../hooks/use-responsive';

const COLORS = {
  background: '#F8F8F8',
  text: '#4A2D28',
  accent: '#BA0071',
  card: '#FFFFFF',
  border: '#E8DED8',
  mutedText: '#876D68',
  lightGray: '#F0ECE9',
  danger: '#C62828',
};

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
      setError(err?.message || 'No se pudo validar tu reserva. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, isPhone && { padding: 12 }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.card, isPhone && { padding: 20 }]}>
        <View style={styles.header}>
          <Text style={styles.brandTitle}>MÉMORA</Text>
          <Text style={styles.brandSubtitle}>Gestión de Objetos en tu Habitación</Text>
        </View>

        <Text style={styles.welcomeText} accessibilityRole="header">
          {conCuenta ? 'Inicia sesión con tu cuenta' : 'Acceso a tu Estancia'}
        </Text>
        <Text style={styles.instructionText}>
          {conCuenta
            ? 'Introduce el correo y la contraseña de tu cuenta. Entrarás en tu reserva actual con tus preferencias guardadas.'
            : 'Introduce tu número de reserva y tu correo electrónico para indicar dónde deseas que se coloquen tus pertenencias en la habitación.'}
        </Text>

        {error ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {conCuenta ? null : (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Número de Reserva *</Text>
            <TextInput
              style={styles.input}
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

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Correo Electrónico *</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="ejemplo@hotel.com"
            placeholderTextColor={COLORS.mutedText}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
          />
        </View>

        {conCuenta ? (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Contraseña *</Text>
            <TextInput
              style={styles.input}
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
          style={[styles.buttonPrimary, submitting && styles.buttonDisabled]}
          onPress={handleLogin}
          activeOpacity={0.85}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.buttonText}>
              {conCuenta ? 'Iniciar sesión' : 'Acceder a mi Habitación'}
            </Text>
          )}
        </TouchableOpacity>

        <Pressable
          style={{ marginTop: 16, alignItems: 'center', paddingVertical: 8 }}
          onPress={() => {
            setModo(conCuenta ? 'reserva' : 'cuenta');
            setError('');
          }}
          accessibilityRole="button"
        >
          <Text
            style={{
              color: COLORS.text,
              fontSize: 14,
              fontFamily: 'AtkinsonHyperlegible_700Bold',
              textDecorationLine: 'underline',
            }}
          >
            {conCuenta
              ? 'Entrar con mi número de reserva'
              : '¿Ya tienes una cuenta? Inicia sesión'}
          </Text>
        </Pressable>

        <Pressable
          style={{ marginTop: 18, alignItems: 'center', paddingVertical: 8 }}
          onPress={() => router.push('/admin/login')}
          accessibilityRole="button"
          accessibilityLabel="Acceso para administradores"
        >
          <Text style={{ color: COLORS.mutedText, fontSize: 13, fontWeight: '600' }}>
            Acceso administradores →
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 32,
    width: '100%',
    maxWidth: 440,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  brandTitle: {
    fontSize: 28,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.accent,
    letterSpacing: 4,
  },
  brandSubtitle: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    textTransform: 'uppercase',
    color: COLORS.mutedText,
    marginTop: 4,
    letterSpacing: 1,
    textAlign: 'center',
  },
  welcomeText: {
    fontSize: 20,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
    marginBottom: 6,
  },
  instructionText: {
    fontSize: 14,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    lineHeight: 20,
    marginBottom: 20,
  },
  errorContainer: {
    backgroundColor: '#FFEBEE',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.danger,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    color: COLORS.text,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'web' ? 12 : 10,
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.text,
    backgroundColor: '#FAFAFA',
  },
  buttonPrimary: {
    backgroundColor: COLORS.accent,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_700Bold',
  },
  infoBox: {
    marginTop: 22,
    padding: 14,
    backgroundColor: COLORS.lightGray,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoBoxText: {
    fontSize: 12,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.mutedText,
    lineHeight: 18,
    textAlign: 'center',
  },
});
