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
import './profile.css';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, updateProfile, logout } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [roomNumber, setRoomNumber] = useState(user?.roomNumber || '');
  const [preferences, setPreferences] = useState(user?.preferences || '');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = () => {
    updateProfile({
      name,
      email,
      roomNumber,
      preferences,
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleLogout = () => {
    logout();
    router.replace('/login');
  };

  return (
    <ScrollView contentContainerStyle={styles.container} className="profile-container">
      <View style={styles.card} className="profile-card">
        <View style={styles.topBar} className="profile-top-bar">
          <TouchableOpacity onPress={() => router.push('/')} style={styles.backBtn} className="profile-back-btn">
            <Text style={styles.backBtnText} className="profile-back-btn-text">← Volver al Dashboard</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn} className="profile-logout-btn">
            <Text style={styles.logoutBtnText} className="profile-logout-btn-text">Cerrar Sesión</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.header} className="profile-header">
          <View style={styles.avatarCircle} className="profile-avatar-circle">
            <Text style={styles.avatarInitial} className="profile-avatar-initial">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'H'}
            </Text>
          </View>
          <Text style={styles.userName} className="profile-user-name">{user?.name || 'Huésped'}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }} className="profile-badges-row">
            <Text style={styles.userRoomBadge} className="profile-user-room-badge">Habitación {user?.roomNumber || '---'}</Text>
            {user?.reservaNumero ? (
              <Text
                style={[styles.userRoomBadge, { backgroundColor: '#EDE7F6', color: '#5E35B1' }]}
                className="profile-user-room-badge profile-user-room-badge--reserva"
              >
                Reserva: {user.reservaNumero}
              </Text>
            ) : null}
          </View>
        </View>

        {savedSuccess && (
          <View style={styles.successBanner} className="profile-success-banner">
            <Text style={styles.successText} className="profile-success-text">✓ Perfil actualizado con éxito</Text>
          </View>
        )}

        <View style={styles.section} className="profile-section">
          <Text style={styles.sectionTitle} className="profile-section-title">Datos Personales y Estancia</Text>

          <View style={styles.inputGroup} className="profile-input-group">
            <Text style={styles.label} className="profile-label">Nombre completo</Text>
            <TextInput
              style={styles.input}
              className="profile-input"
              value={name}
              onChangeText={setName}
              placeholderTextColor={COLORS.mutedText}
            />
          </View>

          <View style={styles.inputGroup} className="profile-input-group">
            <Text style={styles.label} className="profile-label">Correo Electrónico</Text>
            <TextInput
              style={styles.input}
              className="profile-input"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor={COLORS.mutedText}
            />
          </View>

          <View style={styles.inputGroup} className="profile-input-group">
            <Text style={styles.label} className="profile-label">Número de Habitación</Text>
            <TextInput
              style={styles.input}
              className="profile-input"
              value={roomNumber}
              onChangeText={setRoomNumber}
              placeholderTextColor={COLORS.mutedText}
            />
          </View>

          <View style={styles.inputGroup} className="profile-input-group">
            <Text style={styles.label} className="profile-label">Preferencias de ubicación / servicio hotelero</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              className="profile-input profile-text-area"
              value={preferences}
              onChangeText={setPreferences}
              multiline
              numberOfLines={4}
              placeholder="Instrucciones para el personal de limpieza..."
              placeholderTextColor={COLORS.mutedText}
            />
          </View>

          <TouchableOpacity style={styles.saveBtn} className="profile-save-btn" onPress={handleSave} activeOpacity={0.8}>
            <Text style={styles.saveBtnText} className="profile-save-btn-text">Guardar Cambios</Text>
          </TouchableOpacity>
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
    padding: 24,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 30,
    width: '100%',
    maxWidth: 560,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: COLORS.lightGray,
  },
  backBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  logoutBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  logoutBtnText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.accentLight,
    borderWidth: 2,
    borderColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarInitial: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.accent,
  },
  userName: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  userRoomBadge: {
    marginTop: 4,
    fontSize: 14,
    color: COLORS.accent,
    fontWeight: '600',
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  successBanner: {
    backgroundColor: '#E8F5E9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: 'center',
  },
  successText: {
    color: COLORS.success,
    fontWeight: '600',
    fontSize: 14,
  },
  section: {
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: 8,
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
    height: 80,
    textAlignVertical: 'top',
  },
  saveBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
