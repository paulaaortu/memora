import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../constants/theme';
import './login.css';

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const [reservationNumber, setReservationNumber] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const cleanReserva = reservationNumber.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanReserva || !cleanEmail) {
      setError('Por favor, introduce tu número de reserva y tu correo electrónico.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setError('Introduce un formato de correo válido (ej: usuario@hotel.com).');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const success = await login(cleanReserva, cleanEmail);
      if (success) {
        router.replace('/');
      } else {
        setError('No se pudo encontrar ninguna reserva activa con esos datos.');
      }
    } catch (err: any) {
      setError(err?.message || 'Error al validar tu reserva. Por favor intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      className="login-container"
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card} className="login-card">
        <View style={styles.header} className="login-header">
          <Text style={styles.brandTitle} className="login-brand-title">MÉMORA</Text>
          <Text style={styles.brandSubtitle} className="login-brand-subtitle">Acceso a tu Estancia</Text>
        </View>

        <Text style={styles.welcomeText} className="login-welcome-text">Bienvenido a tu Habitación</Text>
        <Text style={styles.instructionText} className="login-instruction-text">
          Ingresa tu número de reserva y el correo con el que la realizaste para personalizar la ubicación de tus pertenencias.
        </Text>

        {error ? (
          <View style={styles.errorContainer} className="login-error-container">
            <Text style={styles.errorText} className="login-error-text">⚠️ {error}</Text>
          </View>
        ) : null}

        <View style={styles.inputGroup} className="login-input-group">
          <Text style={styles.label} className="login-label">Número o Código de Reserva *</Text>
          <TextInput
            style={styles.input}
            className="login-input"
            value={reservationNumber}
            onChangeText={setReservationNumber}
            placeholder="Ej: R-2026-0040"
            placeholderTextColor={COLORS.mutedText}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Text style={styles.helperText} className="login-helper-text">Lo encontrarás en el correo de confirmación de tu reserva</Text>
        </View>

        <View style={styles.inputGroup} className="login-input-group">
          <Text style={styles.label} className="login-label">Correo Electrónico *</Text>
          <TextInput
            style={styles.input}
            className="login-input"
            value={email}
            onChangeText={setEmail}
            placeholder="ejemplo@hotel.com"
            placeholderTextColor={COLORS.mutedText}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
          />
        </View>

        <TouchableOpacity
          style={[styles.buttonPrimary, loading && styles.buttonDisabled]}
          className={`login-button-primary ${loading ? 'login-button-disabled' : ''}`}
          onPress={handleLogin}
          activeOpacity={0.8}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.buttonText} className="login-button-text">Acceder a mi Habitación</Text>
          )}
        </TouchableOpacity>

        <View style={styles.infoBox} className="login-info-box">
          <Text style={styles.infoBoxText} className="login-info-box-text">
            🔒 No necesitas crear ninguna cuenta adicional ni recordar contraseñas. Tu estancia se valida directamente con tu reserva.
          </Text>
        </View>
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
    maxWidth: 460,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.accent,
    letterSpacing: 4,
  },
  brandSubtitle: {
    fontSize: 12,
    textTransform: 'uppercase',
    color: COLORS.mutedText,
    marginTop: 4,
    letterSpacing: 1,
  },
  welcomeText: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  instructionText: {
    fontSize: 14,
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
    fontWeight: '500',
    lineHeight: 18,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
  },
  helperText: {
    fontSize: 11,
    color: COLORS.mutedText,
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'web' ? 12 : 10,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: '#FAFAFA',
  },
  buttonPrimary: {
    backgroundColor: COLORS.accent,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  infoBox: {
    marginTop: 24,
    padding: 14,
    backgroundColor: COLORS.lightGray,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoBoxText: {
    fontSize: 12,
    color: COLORS.mutedText,
    lineHeight: 18,
    textAlign: 'center',
  },
});
