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
      <Stack.Screen name="index" options={{ title: 'Mémora - Mis Objetos' }} />
    </Stack>
  );
}
