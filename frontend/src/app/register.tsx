import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { COLORS } from '../constants/theme';
import './register.css';

/**
 * La aplicación ya no requiere registro manual de cuentas.
 * El huésped accede directamente con su Número de Reserva y su Email.
 */
export default function RegisterScreen() {
  const router = useRouter();

  return (
    <View style={styles.container} className="register-container">
      <View style={styles.card} className="register-card">
        <Text style={styles.brandTitle} className="register-brand-title">MÉMORA</Text>
        <Text style={styles.title} className="register-title">Acceso directo por Reserva</Text>
        <Text style={styles.description} className="register-description">
          No es necesario crear una cuenta ni registrar contraseñas. Puedes acceder a personalizar tu habitación directamente ingresando tu número de reserva y correo electrónico.
        </Text>

        <TouchableOpacity
          style={styles.buttonPrimary}
          className="register-button-primary"
          onPress={() => router.replace('/login')}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText} className="register-button-text">Ir a Iniciar Sesión con mi Reserva</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 32,
    width: '100%',
    maxWidth: 440,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.accent,
    letterSpacing: 4,
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: COLORS.mutedText,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  buttonPrimary: {
    backgroundColor: COLORS.accent,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
