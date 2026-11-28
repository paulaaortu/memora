import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/supabase';

const SESSION_STORAGE_KEY = 'memora_guest_session';

export interface GuestSession {
  reservaId: string;
  reservaNumero: string;
  email: string;
  habitacionId: string;
  habitacionNumero: string;
  entrada: string;
  salida: string;
  estado: string;
}

interface AuthContextType {
  session: GuestSession | null;
  isLoading: boolean;
  login: (numeroReserva: string, email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  isLoading: true,
  login: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<GuestSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadSession = async () => {
      try {
        if (typeof window !== 'undefined') {
          const raw = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
          if (raw) {
            setSession(JSON.parse(raw));
          }
        }
      } catch (err) {
        console.error('Error cargando sesión:', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadSession();
  }, []);

  const login = async (numeroReserva: string, email: string) => {
    const cleanNumero = numeroReserva.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();

    const { data, error } = await supabase
      .from('reservas')
      .select(`
        id,
        numero,
        entrada,
        salida,
        estado,
        habitacion_id,
        habitaciones (
          id,
          numero
        )
      `)
      .ilike('numero', cleanNumero)
      .maybeSingle();

    if (error) {
      throw new Error(`Error al consultar la reserva: ${error.message}`);
    }

    if (!data) {
      throw new Error('No se encontró ninguna reserva con ese número.');
    }

    const habitacionRel = Array.isArray(data.habitaciones)
      ? data.habitaciones[0]
      : data.habitaciones;

    const newSession: GuestSession = {
      reservaId: data.id,
      reservaNumero: data.numero,
      email: cleanEmail,
      habitacionId: data.habitacion_id,
      habitacionNumero: habitacionRel?.numero || '---',
      entrada: data.entrada,
      salida: data.salida,
      estado: data.estado,
    };

    setSession(newSession);
    if (typeof window !== 'undefined') {
      await AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));
    }
  };

  const logout = async () => {
    setSession(null);
    if (typeof window !== 'undefined') {
      await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
    }
  };

  return (
    <AuthContext.Provider value={{ session, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
