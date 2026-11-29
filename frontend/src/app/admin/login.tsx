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
} from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../services/supabase';
import { useResponsive } from '../../hooks/use-responsive';

const COLORS = {
    background: '#F8F8F8',
    text: '#4A2D28',
    accent: '#BA0071',
    card: '#FFFFFF',
    border: '#E8DED8',
    mutedText: '#876D68',
    danger: '#C62828',
};

export default function AdminLoginScreen() {
    const router = useRouter();
    const { isPhone } = useResponsive();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);


    const handleAdminLogin = async () => {
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail || !password) {
            setError('Por favor, introduce tu correo electrónico y contraseña.');
            return;
        }

        setError('');
        setSubmitting(true);

        try {
            // 1. Iniciar sesión en Supabase Auth
            const { data: authData, error: authError } =
                await supabase.auth.signInWithPassword({
                    email: cleanEmail,
                    password,
                });

            if (authError || !authData.user) {
                setError(authError?.message || 'Credenciales incorrectas.');
                return;
            }

            const user = authData.user;

            console.log('Usuario autenticado:', user.id);

            // 2. Comprobar si existe en administradores
            const { data: adminData, error: adminError } = await supabase
                .from('administradores')
                .select('id, nombre')
                .eq('id', user.id)
                .maybeSingle();

            console.log('Error administrador:', adminError);
            console.log('Resultado administrador:', adminData);

            // 3. Comprobar errores de Supabase
            if (adminError) {
                setError(
                    `Error al verificar permisos: ${adminError.message} (código: ${adminError.code})`
                );
                await supabase.auth.signOut();
                return;
            }

            // 4. Comprobar que realmente es administrador
            if (!adminData) {
                setError('Esta cuenta no tiene permisos de administrador.');
                await supabase.auth.signOut();
                return;
            }

            // 5. Acceso correcto
            router.replace('/admin');

        } catch (err: any) {
            console.error('Error en login administrador:', err);
            setError(err?.message || 'Error al iniciar sesión como administrador.');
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
                    <Text style={styles.brandSubtitle}>Panel de Administración</Text>
                </View>

                <Text style={styles.welcomeText}>Acceso Administrador</Text>
                <Text style={styles.instructionText}>
                    Inicia sesión con tu correo y contraseña de administrador del hotel.
                </Text>

                {error ? (
                    <View style={styles.errorContainer}>
                        <Text style={styles.errorText}>{error}</Text>
                    </View>
                ) : null}

                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Correo Electrónico *</Text>
                    <TextInput
                        style={styles.input}
                        value={email}
                        onChangeText={setEmail}
                        placeholder="admin@hotel.com"
                        placeholderTextColor={COLORS.mutedText}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        autoCorrect={false}
                    />
                </View>

                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Contraseña *</Text>
                    <TextInput
                        style={styles.input}
                        value={password}
                        onChangeText={setPassword}
                        placeholder="••••••••"
                        placeholderTextColor={COLORS.mutedText}
                        secureTextEntry
                        autoCapitalize="none"
                        autoCorrect={false}
                    />
                </View>

                <TouchableOpacity
                    style={[styles.buttonPrimary, submitting && styles.buttonDisabled]}
                    onPress={handleAdminLogin}
                    activeOpacity={0.85}
                    disabled={submitting}
                >
                    {submitting ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                        <Text style={styles.buttonText}>Iniciar Sesión</Text>
                    )}
                </TouchableOpacity>

                <Pressable
                    style={styles.backLink}
                    onPress={() => router.replace('/login')}
                    accessibilityRole="button"
                    accessibilityLabel="Volver al acceso de huéspedes"
                >
                    <Text style={styles.backLinkText}>← Volver al acceso de huéspedes</Text>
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
        textAlign: 'center',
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
        fontSize: 15,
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
        fontWeight: '700',
    },
    backLink: {
        marginTop: 20,
        alignItems: 'center',
        paddingVertical: 8,
    },
    backLinkText: {
        fontSize: 13,
        color: COLORS.mutedText,
        fontWeight: '600',
    },
});
