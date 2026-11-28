import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../constants/theme';

const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const MONTHS = [
  { label: 'Enero', value: '01' },
  { label: 'Febrero', value: '02' },
  { label: 'Marzo', value: '03' },
  { label: 'Abril', value: '04' },
  { label: 'Mayo', value: '05' },
  { label: 'Junio', value: '06' },
  { label: 'Julio', value: '07' },
  { label: 'Agosto', value: '08' },
  { label: 'Septiembre', value: '09' },
  { label: 'Octubre', value: '10' },
  { label: 'Noviembre', value: '11' },
  { label: 'Diciembre', value: '12' },
];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = [String(CURRENT_YEAR), String(CURRENT_YEAR + 1), String(CURRENT_YEAR + 2)];

function DateDropdown({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (isoDate: string) => void;
}) {
  const [year, month, day] = value ? value.split('-') : ['', '', ''];

  const updatePart = (part: 'y' | 'm' | 'd', val: string) => {
    const newY = part === 'y' ? val : year || YEARS[0];
    const newM = part === 'm' ? val : month || '01';
    const newD = part === 'd' ? val : day || '01';
    if (!val && part === 'y') {
      onChange('');
      return;
    }
    onChange(`${newY}-${newM}-${newD}`);
  };

  if (Platform.OS === 'web') {
    return (
      <View style={styles.inputGroup}>
        <Text style={styles.label}>{label}</Text>
        <input
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            border: `1px solid ${COLORS.border}`,
            borderRadius: 8,
            padding: '11px 14px',
            fontSize: 14,
            color: COLORS.text,
            backgroundColor: '#FAFAFA',
            fontFamily: 'inherit',
            width: '100%',
            boxSizing: 'border-box',
          }}
        />
        <Text style={styles.helperText}>Formato automático: AAAA-MM-DD</Text>
      </View>
    );
  }

  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.dateDropdownRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.miniPicker}>
          {DAYS.map((d) => (
            <TouchableOpacity
              key={d}
              style={[styles.dateChip, day === d && styles.dateChipActive]}
              onPress={() => updatePart('d', d)}
            >
              <Text style={[styles.dateChipText, day === d && styles.dateChipTextActive]}>{d}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      <View style={[styles.dateDropdownRow, { marginTop: 6 }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.miniPicker}>
          {MONTHS.map((m) => (
            <TouchableOpacity
              key={m.value}
              style={[styles.dateChip, month === m.value && styles.dateChipActive]}
              onPress={() => updatePart('m', m.value)}
            >
              <Text style={[styles.dateChipText, month === m.value && styles.dateChipTextActive]}>
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      <View style={[styles.dateDropdownRow, { marginTop: 6 }]}>
        {YEARS.map((y) => (
          <TouchableOpacity
            key={y}
            style={[styles.dateChip, year === y && styles.dateChipActive]}
            onPress={() => updatePart('y', y)}
          >
            <Text style={[styles.dateChipText, year === y && styles.dateChipTextActive]}>{y}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.helperText}>
        {value ? `Seleccionado: ${value}` : 'Selecciona día, mes y año'}
      </Text>
    </View>
  );
}

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [preferences, setPreferences] = useState('');
  const [error, setError] = useState('');

  const handleRegister = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanRoom = roomNumber.trim();

    if (!name.trim() || !cleanEmail || !cleanRoom) {
      setError('Por favor, completa los campos obligatorios marcados con (*).');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setError('El formato del correo electrónico no es válido (ej: nombre@dominio.com).');
      return;
    }

    if (!/^\d+$/.test(cleanRoom)) {
      setError('El número de habitación debe contener solo dígitos (ej: 304).');
      return;
    }

    if (checkInDate && checkOutDate && checkOutDate < checkInDate) {
      setError('La fecha de Check-out no puede ser anterior al Check-in.');
      return;
    }

    setError('');
    try {
      await register({
        name: name.trim(),
        email: cleanEmail,
        roomNumber: cleanRoom,
        checkInDate: checkInDate || (undefined as unknown as string),
        checkOutDate: checkOutDate || (undefined as unknown as string),
        preferences: preferences.trim(),
      });
      router.replace('/');
    } catch (err: any) {
      console.error('Detalle del error de Supabase:', err);
      const detail = err?.message || err?.details || JSON.stringify(err);
      setError(`No se pudo guardar en la base de datos: ${detail}`);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.brandTitle}>MÉMORA</Text>
          <Text style={styles.brandSubtitle}>Creación de Perfil de Huésped</Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>⚠️ Error de validación / base de datos</Text>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Nombre completo *</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Ej: Laura Martínez"
            placeholderTextColor={COLORS.mutedText}
          />
          <Text style={styles.helperText}>Formato: Nombre y apellidos (texto libre)</Text>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Correo Electrónico *</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="laura@ejemplo.com"
            placeholderTextColor={COLORS.mutedText}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Text style={styles.helperText}>Formato requerido: usuario@dominio.com</Text>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Nº Habitación *</Text>
          <TextInput
            style={styles.input}
            value={roomNumber}
            onChangeText={(txt) => setRoomNumber(txt.replace(/[^0-9]/g, ''))}
            placeholder="Ej: 402"
            placeholderTextColor={COLORS.mutedText}
            keyboardType="numeric"
            maxLength={5}
          />
          <Text style={styles.helperText}>Formato requerido: Solo números (ej: 101, 402)</Text>
        </View>

        <DateDropdown
          label="Fecha de Check-in (opcional)"
          value={checkInDate}
          onChange={setCheckInDate}
        />

        <DateDropdown
          label="Fecha de Check-out estimado (opcional)"
          value={checkOutDate}
          onChange={setCheckOutDate}
        />

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Preferencias de estancia o servicio</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={preferences}
            onChangeText={setPreferences}
            placeholder="Ej: Doble juego de toallas, temperatura fresca, perchas extra..."
            placeholderTextColor={COLORS.mutedText}
            multiline
            numberOfLines={3}
          />
        </View>

        <TouchableOpacity style={styles.buttonPrimary} onPress={handleRegister} activeOpacity={0.8}>
          <Text style={styles.buttonText}>Guardar Perfil y Continuar</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push('/login')}
          activeOpacity={0.7}
        >
          <Text style={styles.backButtonText}>← Ya tengo reserva / Iniciar sesión</Text>
        </TouchableOpacity>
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
    maxWidth: 480,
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
    marginBottom: 20,
  },
  brandTitle: {
    fontSize: 26,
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
  errorBox: {
    backgroundColor: '#FFEBEE',
    borderWidth: 1,
    borderColor: '#FFCDD2',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorTitle: {
    color: COLORS.danger,
    fontWeight: '700',
    fontSize: 13,
    marginBottom: 4,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    lineHeight: 18,
  },
  inputGroup: {
    marginBottom: 14,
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
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: '#FAFAFA',
  },
  textArea: {
    height: 70,
    textAlignVertical: 'top',
  },
  dateDropdownRow: {
    flexDirection: 'row',
    gap: 6,
  },
  miniPicker: {
    flexDirection: 'row',
  },
  dateChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FAFAFA',
    marginRight: 6,
  },
  dateChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  dateChipText: {
    fontSize: 12,
    color: COLORS.text,
  },
  dateChipTextActive: {
    color: '#FFF',
    fontWeight: '700',
  },
  buttonPrimary: {
    backgroundColor: COLORS.accent,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  backButton: {
    marginTop: 18,
    alignItems: 'center',
  },
  backButtonText: {
    color: COLORS.mutedText,
    fontSize: 14,
    fontWeight: '600',
  },
});