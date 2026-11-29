import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../services/supabase';
import type { GuestSession } from '../context/AuthContext';

interface CuentaHuesped {
  loading: boolean;
  tieneCuenta: boolean;
  nombre: string | null;
}

/**
 * Indica si el correo de la reserva de la sesión ya tiene una cuenta y su nombre.
 * Se vuelve a comprobar cada vez que la pantalla recupera el foco (p. ej. al volver
 * de crear o eliminar la cuenta).
 */
export function useCuentaHuesped(session: GuestSession | null) {
  const [cuenta, setCuenta] = useState<CuentaHuesped>({
    loading: true,
    tieneCuenta: false,
    nombre: null,
  });

  const numero = session?.reservaNumero;
  const email = session?.email;

  const refresh = useCallback(async () => {
    if (!numero || !email) return;
    const { data, error } = await supabase.rpc('cuenta_de_reserva', {
      p_numero: numero,
      p_email: email,
    });
    if (error) {
      console.warn('cuenta_de_reserva:', error.message);
      setCuenta({ loading: false, tieneCuenta: false, nombre: null });
      return;
    }
    setCuenta({
      loading: false,
      tieneCuenta: Boolean(data?.tiene_cuenta),
      nombre: data?.nombre ?? null,
    });
  }, [numero, email]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  return { ...cuenta, refresh };
}
