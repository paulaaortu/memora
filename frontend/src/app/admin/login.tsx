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
import { Image as ExpoImage } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../services/supabase';
import { useResponsive } from '../../hooks/use-responsive';

const LOGO_IMAGE = require('../../../assets/images/logo.svg');
const ROOM_IMAGE = require('../../../assets/images/habitacion.jpg');

const COLORS = {
  background: '#F5F3F0',
  text: '#4A2D28',
  accent: '#BA0071',
  card: '#FFFFFF',
  border: '#DDD5CE',
  mutedText: '#63504B',
  danger: '#C62828',
  rightPanel: '#3A2420',
};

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
          <ExpoImage
            source={LOGO_IMAGE}
            style={s.logoImage}
            contentFit="contain"
            accessible={false}
          />
          <Text style={[s.logoText, isDesktop && s.logoTextDesktop]}>MEMORA</Text>
        </View>
      </View>

      {/* Contenido central */}
      <View style={s.centerContent}>
        {/* Cabecera */}
        <View style={s.headerArea}>
          <Text style={[s.heading, isDesktop && s.headingDesktop]} accessibilityRole="header">
            {'Acceso\nadministrador.'}
          </Text>
          <Text style={s.subheading}>
            Inicia sesión con tu correo y contraseña de administrador.
          </Text>
        </View>

        {error ? (
          <View style={s.errorBox} accessibilityRole="alert" accessibilityLiveRegion="polite">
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
            placeholder="Tu contraseña"
            placeholderTextColor={COLORS.mutedText}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={handleAdminLogin}
            accessibilityLabel="Contraseña"
          />
        </View>

        <TouchableOpacity
          style={[s.button, submitting && s.buttonDisabled]}
          onPress={handleAdminLogin}
          activeOpacity={0.88}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel="Iniciar sesión como administrador"
          accessibilityState={{ disabled: submitting }}
          {...({ title: 'Iniciar sesión como administrador' } as any)}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Text style={s.buttonText}>Iniciar sesión</Text>
              <MaterialIcons
                name="arrow-forward"
                size={18}
                color="#FFFFFF"
                accessible={false}
                importantForAccessibility="no"
              />
            </>
          )}
        </TouchableOpacity>
      </View>

      <View style={[s.footer, isDesktop && s.footerDesktop]}>
        <TouchableOpacity
          style={s.footerLinkRow}
          onPress={() => router.replace('/login')}
          accessibilityRole="button"
          accessibilityLabel="Volver al acceso de huéspedes"
          {...({ title: 'Volver al acceso de huéspedes' } as any)}
        >
          <MaterialIcons
            name="arrow-back"
            size={16}
            color={COLORS.mutedText}
            accessible={false}
            importantForAccessibility="no"
          />
          <Text style={s.linkText}>Volver al acceso de huéspedes</Text>
        </TouchableOpacity>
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
        <ExpoImage
          source={ROOM_IMAGE}
          style={StyleSheet.absoluteFillObject}
          contentFit="cover"
          accessible={false}
        />
        <View style={[StyleSheet.absoluteFillObject, s.rightOverlay]} />
        <View style={s.rightContent}>
          <Text style={s.rightHeading}>{'Gestión de\nhabitaciones y reservas.'}</Text>
          <Text style={s.rightSub}>
            {'Consulta el estado de cada habitación y actualiza las ubicaciones de los objetos.'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  rootMobile: { flex: 1, backgroundColor: COLORS.background },
  rootDesktop: { flex: 1, flexDirection: 'row', backgroundColor: COLORS.background },

  leftPanel: {
    flex: 1,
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
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoImage: { width: 28, height: 28 },
  logoText: {
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    fontSize: 19,
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  logoTextDesktop: { fontSize: 22 },

  footerLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  linkText: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 15,
    color: COLORS.mutedText,
  },

  centerContent: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 24,
  },

  headerArea: { marginBottom: 28 },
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
    fontSize: 16,
    color: COLORS.mutedText,
    lineHeight: 24,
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
    fontSize: 14,
    lineHeight: 20,
  },

  fieldGroup: { marginBottom: 18 },
  label: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 15,
    color: COLORS.text,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    color: COLORS.text,
    backgroundColor: COLORS.card,
  },

  button: {
    backgroundColor: COLORS.accent,
    borderRadius: 6,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  buttonDisabled: { opacity: 0.65 },
  buttonText: {
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    fontSize: 16,
    color: '#fff',
  },
  buttonArrow: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 20,
    color: '#fff',
  },

  footer: {
    marginTop: 'auto',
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

  rightPanel: {
    flex: 1,
    position: 'relative',
    backgroundColor: COLORS.rightPanel,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  rightOverlay: Platform.select({
    web: {
      backgroundImage:
        'linear-gradient(to bottom, rgba(45, 26, 22, 0.12) 0%, rgba(45, 26, 22, 0.84) 100%)',
    } as any,
    default: {
      backgroundColor: 'rgba(45, 26, 22, 0.55)',
    },
  }),
  rightContent: {
    padding: 48,
    paddingBottom: 56,
  },
  rightHeading: {
    fontFamily: 'AtkinsonHyperlegible_700Bold',
    fontSize: 32,
    color: '#fff',
    lineHeight: 40,
    marginBottom: 12,
  },
  rightSub: {
    fontFamily: 'AtkinsonHyperlegible_400Regular',
    fontSize: 15,
    color: 'rgba(255,255,255,0.72)',
    lineHeight: 22,
  },
});
