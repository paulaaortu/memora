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
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../services/supabase';
import { useResponsive } from '../../hooks/use-responsive';

const COLORS = {
  background: '#F5F3F0',
  text: '#2D1A16',
  accent: '#BA0071',
  card: '#FFFFFF',
  border: '#DDD5CE',
  mutedText: '#8A7570',
  danger: '#C62828',
  rightPanel: '#3A2420',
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

export default function AdminLoginScreen() {
  const router = useRouter();
  const { isPhone } = useResponsive();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { width } = useWindowDimensions();

  const isDesktop = Platform.OS === 'web' && width >= 700;

  const handleAdminLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError('Por favor, introduce tu correo electrónico y contraseña.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (authError || !authData.user) {
        setError(authError?.message || 'Credenciales incorrectas.');
        return;
      }
      const { data: adminData, error: adminError } = await supabase
        .from('administradores')
        .select('id, nombre')
        .eq('id', authData.user.id)
        .maybeSingle();
      if (adminError) {
        setError(`Error al verificar permisos: ${adminError.message} (código: ${adminError.code})`);
        await supabase.auth.signOut();
        return;
      }
      if (!adminData) {
        setError('Esta cuenta no tiene permisos de administrador.');
        await supabase.auth.signOut();
        return;
      }
      router.replace('/admin');
    } catch (err: any) {
      console.error('Error en login administrador:', err);
      setError(err?.message || 'Error al iniciar sesión como administrador.');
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

      {/* Volver a huéspedes */}
      <TouchableOpacity
        style={s.linkRow}
        onPress={() => router.replace('/login')}
        accessibilityRole="button"
        accessibilityLabel="Volver al acceso de huéspedes"
      >
        <Text style={s.linkText}>← Volver al acceso de huéspedes</Text>
      </TouchableOpacity>

      {/* Cabecera */}
      <View style={s.headerArea}>
        <Text style={s.eyebrow}>PANEL DE ADMINISTRACIÓN</Text>
        <Text style={[s.heading, isDesktop && s.headingDesktop]}>
          {'Acceso\nadministrador.'}
        </Text>
        <Text style={s.subheading}>
          Inicia sesión con tu correo y contraseña de administrador.
        </Text>
      </View>

      {error ? (
        <View style={s.errorBox}>
          <Text style={s.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={s.fieldGroup}>
        <Text style={s.label}>Correo electrónico *</Text>
        <TextInput
          style={s.input}
          value={email}
          onChangeText={setEmail}
          placeholder="admin@hotel.com"
          placeholderTextColor={COLORS.mutedText}
          autoCapitalize="none"
          keyboardType="email-address"
          autoCorrect={false}
          accessibilityLabel="Correo electrónico"
        />
      </View>

      <View style={s.fieldGroup}>
        <Text style={s.label}>Contraseña *</Text>
        <TextInput
          style={s.input}
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          placeholderTextColor={COLORS.mutedText}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Contraseña"
        />
      </View>

      <TouchableOpacity
        style={[s.button, submitting && s.buttonDisabled]}
        onPress={handleAdminLogin}
        activeOpacity={0.88}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <>
            <Text style={s.buttonText}>Iniciar sesión</Text>
            <Text style={s.buttonArrow}>→</Text>
          </>
        )}
      </TouchableOpacity>

      <View style={[s.footer, isDesktop && s.footerDesktop]}>
        <Text style={s.footerText}>Un detalle más. Una mejor estancia.</Text>
        <Text style={s.footerText}>Accesibilidad</Text>
      </View>
    </ScrollView>
  );

  if (!isDesktop) {
    return <View style={s.rootMobile}>{form}</View>;
  }

  return (
    <View style={s.rootDesktop}>
      <View style={s.leftPanel}>{form}</View>
      <View style={s.rightPanel}>
        <Text style={s.rightEyebrow}>✦  EL CONFORT ESTÁ EN LOS DETALLES</Text>
        <Text style={s.rightHeading}>{'El hotel\nbien gestionado\nempieza aquí.'}</Text>
        <Text style={s.rightSub}>
          {'Control total de habitaciones y reservas.\nSimple, claro, eficiente.'}
        </Text>
        <View style={s.rightDivider} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  rootMobile: { flex: 1, backgroundColor: COLORS.background },
  rootDesktop: { flex: 1, flexDirection: 'row', backgroundColor: COLORS.background },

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

  topBar: { marginBottom: 20 },
  logoRow: { flexDirection: 'row', alignItems: 'center' },
  logoText: {
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    fontSize: 19,
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  logoTextDesktop: { fontSize: 22 },

  linkRow: { marginBottom: 44 },
  linkText: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 13,
    color: COLORS.mutedText,
  },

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
