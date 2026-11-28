import { supabase } from '../../services/supabase';
import { GuestUser, StoredItem, RoomArea, RoomZone, ROOM_AREAS } from '../types';

// Helper para obtener el UUID de una habitación a partir de su número (ej: "305")
async function getHabitacionId(roomNumber: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('habitaciones')
    .select('id, numero')
    .eq('numero', roomNumber.trim())
    .maybeSingle();

  if (error) {
    console.error('Error consultando tabla habitaciones:', error);
    throw new Error(`Error de Supabase al buscar habitación: ${error.message} (código: ${error.code})`);
  }

  if (!data) return null;
  return data.id;
}

// Helper para obtener la reserva activa de un huésped en una habitación
async function getReservaActiva(huespedId: string, habitacionId?: string) {
  let query = supabase
    .from('reservas')
    .select('id, habitacion_id, entrada, salida, habitaciones(numero)')
    .eq('huesped_id', huespedId)
    .order('entrada', { ascending: false })
    .limit(1);

  if (habitacionId) {
    query = query.eq('habitacion_id', habitacionId);
  }

  const { data, error } = await query.maybeSingle();
  if (error) {
    console.error('Error obteniendo reserva activa:', error.message);
  }
  return data;
}

export const RoomService = {
  async getRoomSpaces(roomNumber?: string): Promise<RoomArea[]> {
    if (!roomNumber) return ROOM_AREAS;

    try {
      const habitacionId = await getHabitacionId(roomNumber);
      if (!habitacionId) return ROOM_AREAS;

      const { data, error } = await supabase
        .from('localizaciones')
        .select('id, nombre, tipo, descripcion_voz')
        .eq('habitacion_id', habitacionId);

      if (error || !data || data.length === 0) {
        if (error) console.warn('Error cargando localizaciones:', error.message);
        return ROOM_AREAS;
      }

      return data.map((row: any) => ({
        id: row.id as RoomZone,
        name: row.nombre,
        location:
          row.tipo?.toLowerCase().includes('bano') || row.tipo?.toLowerCase().includes('baño')
            ? 'bano'
            : 'dormitorio',
        description: row.descripcion_voz || '',
        icon: 'cube-outline',
      }));
    } catch {
      return ROOM_AREAS;
    }
  },
};

export const GuestService = {
  async loginGuest(email: string, roomNumber: string): Promise<GuestUser | null> {
    const cleanRoom = roomNumber.trim();
    const cleanEmail = email.trim().toLowerCase();

    // 1. Verificar que la habitación existe y obtener su UUID
    const habitacionId = await getHabitacionId(cleanRoom);
    if (!habitacionId) {
      throw new Error(`La habitación "${cleanRoom}" no existe en la tabla 'habitaciones'.`);
    }

    // 2. Autenticar con Supabase Auth
    const defaultPassword = `Memora_${cleanEmail}_2026!`;
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: defaultPassword,
    });

    if (authError || !authData.user) {
      throw new Error(`Error de acceso: ${authError?.message || 'Usuario no encontrado'}`);
    }

    const userId = authData.user.id;

    // 3. Buscar la reserva vinculada a este huésped y habitación
    const reserva = await getReservaActiva(userId, habitacionId);
    if (!reserva) {
      throw new Error(`No hay ninguna reserva registrada para este usuario en la habitación ${cleanRoom}.`);
    }

    return {
      id: userId,
      name: authData.user.user_metadata?.nombre || cleanEmail.split('@')[0],
      email: cleanEmail,
      roomNumber: cleanRoom,
      checkInDate: reserva.entrada || '',
      checkOutDate: reserva.salida || '',
      preferences: authData.user.user_metadata?.preferencias || '',
    };
  },

  async registerGuest(userData: Omit<GuestUser, 'id'>): Promise<GuestUser> {
    const cleanRoom = userData.roomNumber.trim();
    const cleanEmail = userData.email.trim().toLowerCase();
    const cleanName = userData.name.trim();

    // 1. Validar que la habitación exista y obtener su UUID
    const habitacionId = await getHabitacionId(cleanRoom);
    if (!habitacionId) {
      throw new Error(`La habitación "${cleanRoom}" no existe en el hotel.`);
    }

    // 2. Comprobar que existe una reserva activa para esa habitación
    // (Busca una reserva en esa habitación que aún no tenga huésped asignado o que ya pertenezca a este usuario)
    const { data: reservaExistente, error: searchReservaError } = await supabase
      .from('reservas')
      .select('id, huesped_id, entrada, salida')
      .eq('habitacion_id', habitacionId)
      .order('entrada', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (searchReservaError) {
      throw new Error(`Error al comprobar reservas: ${searchReservaError.message}`);
    }

    if (!reservaExistente) {
      throw new Error(
        `No hay ninguna reserva registrada en el hotel para la habitación ${cleanRoom}. Contacta con recepción.`
      );
    }

    // 3. Crear o autenticar el usuario en Supabase Auth
    const defaultPassword = `Memora_${cleanEmail}_2026!`;
    let userId: string;

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: cleanEmail,
      password: defaultPassword,
      options: {
        data: {
          nombre: cleanName,
          preferencias: userData.preferences || '',
        },
      },
    });

    if (signUpError) {
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: defaultPassword,
      });
      if (signInError || !signInData.user) {
        throw new Error(`Error en Auth: ${signUpError.message}`);
      }
      userId = signInData.user.id;
    } else if (signUpData.user) {
      userId = signUpData.user.id;
      if (!signUpData.session) {
        await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: defaultPassword,
        });
      }
    } else {
      throw new Error('No se pudo obtener el ID de usuario de Supabase Auth.');
    }

    // Verificar que la reserva no pertenezca ya a otro huésped diferente
    if (reservaExistente.huesped_id && reservaExistente.huesped_id !== userId) {
      throw new Error(
        `La reserva de la habitación ${cleanRoom} ya está vinculada a otro huésped.`
      );
    }

    // 4. Registrar el perfil en la tabla 'huespedes'
    const { error: huespedError } = await supabase
      .from('huespedes')
      .upsert({
        id: userId,
        consentimiento_en: new Date().toISOString(),
      });

    if (huespedError) {
      throw new Error(`Error al guardar en tabla 'huespedes': ${huespedError.message}`);
    }

    // 5. Vincular este huésped a la reserva existente (en lugar de crear una reserva falsa)
    const { data: reservaActualizada, error: updateReservaError } = await supabase
      .from('reservas')
      .update({
        huesped_id: userId,
        ...(userData.checkInDate && { entrada: userData.checkInDate }),
        ...(userData.checkOutDate && { salida: userData.checkOutDate }),
      })
      .eq('id', reservaExistente.id)
      .select()
      .single();

    if (updateReservaError) {
      throw new Error(`Error al vincular la reserva: ${updateReservaError.message}`);
    }

    return {
      id: userId,
      name: cleanName,
      email: cleanEmail,
      roomNumber: cleanRoom,
      checkInDate: reservaActualizada.entrada || '',
      checkOutDate: reservaActualizada.salida || '',
      preferences: userData.preferences || '',
    };
  },

  async updateProfile(id: string, updates: Partial<GuestUser>): Promise<void> {
    await supabase.auth.updateUser({
      data: {
        ...(updates.name !== undefined && { nombre: updates.name }),
        ...(updates.preferences !== undefined && { preferencias: updates.preferences }),
      },
    });

    if (updates.checkInDate !== undefined || updates.checkOutDate !== undefined) {
      const reserva = await getReservaActiva(id);
      if (reserva) {
        await supabase
          .from('reservas')
          .update({
            ...(updates.checkInDate !== undefined && { entrada: updates.checkInDate }),
            ...(updates.checkOutDate !== undefined && { salida: updates.checkOutDate }),
          })
          .eq('id', reserva.id);
      }
    }
  },
};

export const BelongingService = {
  async getItems(roomNumber?: string, guestId?: string): Promise<StoredItem[]> {
    if (!guestId) return [];

    const habitacionId = roomNumber ? await getHabitacionId(roomNumber) : undefined;
    const reserva = await getReservaActiva(guestId, habitacionId || undefined);
    if (!reserva) return [];

    const { data, error } = await supabase
      .from('objetos')
      .select(`
        id,
        nombre,
        preferencias (
          id,
          localizacion_id,
          motivo,
          actualizado_en
        )
      `)
      .eq('reserva_id', reserva.id);

    if (error) {
      console.error('Error obteniendo objetos:', error.message);
      return [];
    }

    return (data || []).map((row: any) => {
      const pref = Array.isArray(row.preferencias) ? row.preferencias[0] : row.preferencias;
      return {
        id: row.id,
        name: row.nombre,
        category: 'Otros',
        zone: (pref?.localizacion_id || 'mesita_noche_izq') as RoomZone,
        notes: pref?.motivo || '',
        createdAt: pref?.actualizado_en || new Date().toISOString(),
      };
    });
  },

  async addItem(
    item: Omit<StoredItem, 'id' | 'createdAt'>,
    roomNumber?: string,
    guestId?: string
  ): Promise<StoredItem> {
    if (!guestId) throw new Error('Usuario no autenticado.');

    const habitacionId = roomNumber ? await getHabitacionId(roomNumber) : undefined;
    const reserva = await getReservaActiva(guestId, habitacionId || undefined);
    if (!reserva) throw new Error('No se encontró una reserva activa para guardar el objeto.');

    // 1. Insertar el objeto en 'objetos'
    const { data: objetoData, error: objetoError } = await supabase
      .from('objetos')
      .insert({
        nombre: item.name,
        reserva_id: reserva.id,
      })
      .select()
      .single();

    if (objetoError) {
      throw new Error(`Error al insertar en 'objetos': ${objetoError.message}`);
    }

    // 2. Guardar su ubicación e instrucciones en 'preferencias'
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.zone);

    const { data: prefData, error: prefError } = await supabase
      .from('preferencias')
      .insert({
        reserva_id: reserva.id,
        objeto_id: objetoData.id,
        localizacion_id: isUuid ? item.zone : null,
        motivo: item.notes || null,
        para_la_noche: false,
      })
      .select()
      .single();

    if (prefError) {
      throw new Error(`Error al insertar en 'preferencias': ${prefError.message}`);
    }

    return {
      id: objetoData.id,
      name: objetoData.nombre,
      category: item.category,
      zone: (prefData.localizacion_id || item.zone) as RoomZone,
      notes: prefData.motivo || '',
      createdAt: prefData.actualizado_en || new Date().toISOString(),
    };
  },

  async deleteItem(id: string): Promise<void> {
    await supabase.from('preferencias').delete().eq('objeto_id', id);
    const { error } = await supabase.from('objetos').delete().eq('id', id);

    if (error) {
      throw new Error(`Error eliminando objeto: ${error.message}`);
    }
  },

  async updateZone(id: string, newZone: RoomZone): Promise<void> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(newZone);
    if (!isUuid) {
      throw new Error('La localización seleccionada no tiene un UUID válido en la tabla localizaciones.');
    }

    const { error } = await supabase
      .from('preferencias')
      .update({
        localizacion_id: newZone,
        actualizado_en: new Date().toISOString(),
      })
      .eq('objeto_id', id);

    if (error) {
      throw new Error(`Error reubicando objeto: ${error.message}`);
    }
  },
};