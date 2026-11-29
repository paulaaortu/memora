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
  loginConCuenta: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  isLoading: true,
  login: async () => {},
  loginConCuenta: async () => {},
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

    // El correo debe ser el asociado a la reserva. Lo comprueba la base de datos para no
    // tener que exponer el correo de la reserva al cliente.
    const { data: coincide, error: emailError } = await supabase.rpc('reserva_email_coincide', {
      p_numero: data.numero,
      p_email: cleanEmail,
    });
    if (emailError) {
      throw new Error(`No se pudo verificar el correo de la reserva: ${emailError.message}`);
    }
    if (!coincide) {
      throw new Error('El correo no coincide con el de la reserva.');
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

  // Entrar con la cuenta del huésped: busca su reserva activa a partir del correo
  const loginConCuenta = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (signInError) {
      throw new Error(
        /invalid login credentials/i.test(signInError.message)
          ? 'Correo o contraseña incorrectos.'
          : signInError.message
      );
    }

    let numero: string | null = null;
    try {
      const { data, error } = await supabase.rpc('reserva_actual_de_cuenta');
      if (error) throw new Error(`No se pudo buscar tu reserva: ${error.message}`);
      numero = data as string | null;
    } finally {
      // El resto de la app del huésped funciona con la sesión de reserva, no con la de Auth
      await supabase.auth.signOut();
    }

    if (!numero) {
      throw new Error('Tu cuenta no tiene ninguna reserva activa ahora mismo.');
    }
    await login(numero, cleanEmail);
  };

  const logout = async () => {
    setSession(null);
    if (typeof window !== 'undefined') {
      await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
    }
  };

  return (
    <AuthContext.Provider value={{ session, isLoading, login, loginConCuenta, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
