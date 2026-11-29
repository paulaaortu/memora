import React from 'react';
import { Stack } from 'expo-router';

export default function AdminLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#F8F8F8' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Panel Administrador' }} />
      <Stack.Screen name="login" options={{ title: 'Acceso Administrador' }} />
      <Stack.Screen name="habitacion/[reservaId]" options={{ title: 'Preferencias de la habitación' }} />
    </Stack>
  );
}
