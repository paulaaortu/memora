import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack, usePathname, useSegments } from 'expo-router';
import { AuthProvider } from '../context/AuthContext';
import { useFonts } from 'expo-font';
import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_400Regular_Italic,
  AtkinsonHyperlegible_700Bold,
  AtkinsonHyperlegible_700Bold_Italic,
} from '@expo-google-fonts/atkinson-hyperlegible';
import * as SplashScreen from 'expo-splash-screen';

SplashScreen.preventAutoHideAsync();

function PageTitleUpdater() {
  const pathname = usePathname();
  const segments = useSegments();

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    let title = 'Mémora';

    if (pathname === '/login') {
      title = 'Iniciar Sesión · Mémora';
    } else if (pathname === '/admin/login') {
      title = 'Acceso Administrador · Mémora';
    } else if (pathname === '/admin') {
      title = 'Panel Administrador · Mémora';
    } else if (pathname.startsWith('/admin/habitacion')) {
      title = 'Revisión de Habitación · Mémora';
    } else if (pathname === '/user/perfil') {
      title = 'Mi Perfil · Mémora';
    } else if (pathname === '/user/guardar-preferencias') {
      title = 'Guardar Preferencias · Mémora';
    } else if (pathname === '/user' || pathname === '/') {
      title = 'Mis Objetos · Mémora';
    }

    document.title = title;
  }, [pathname, segments]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_400Regular_Italic,
    AtkinsonHyperlegible_700Bold,
    AtkinsonHyperlegible_700Bold_Italic,
  });

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.lang = 'es';
    }
  }, []);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <AuthProvider>
      <PageTitleUpdater />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#F8F8F8' },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Mémora - Habitación' }} />
        <Stack.Screen name="login" options={{ title: 'Mémora - Iniciar Sesión' }} />
      </Stack>
    </AuthProvider>
  );
}
