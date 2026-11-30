import React from 'react';
import { Stack } from 'expo-router';

export default function UserLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#F8F8F8' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Mis Objetos · Mémora' }} />
      <Stack.Screen name="perfil" options={{ title: 'Mi Perfil · Mémora' }} />
      <Stack.Screen name="guardar-preferencias" options={{ title: 'Guardar Preferencias · Mémora' }} />
    </Stack>
  );
}
