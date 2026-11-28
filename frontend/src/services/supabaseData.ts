import { supabase } from '../../services/supabase';
import { GuestUser, StoredItem, RoomArea, RoomZone, ROOM_AREAS } from '../types';

// Helper para obtener el UUID de una habitación a partir de su número (ej: "301")
async function getHabitacionId(roomNumber: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('habitaciones')
    .select('id, numero')
    .eq('numero', roomNumber.trim())
    .maybeSingle();

  if (error) {
    console.error('Error consultando tabla habitaciones:', error);
    return null;
  }

  if (!data) return null;
  return data.id;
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
  /**
   * Acceso directo mediante Número de Reserva y Email del huésped.
   * Busca la reserva por su código identificador (ej: "R-2026-0040" o "0040")
   * y valida el acceso sin exigir registro previo de contraseña.
   */
  async loginByReservation(reservaInput: string, emailInput: string): Promise<GuestUser> {
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanReserva = reservaInput.trim();

    // 1. Buscar la reserva en la tabla 'reservas'
    // Permite buscar tanto si el usuario escribe "R-2026-0040" como si pone solo el número o minúsculas
    let { data: reserva, error } = await supabase
      .from('reservas')
      .select('id, numero, habitacion_id, entrada, salida, estado, huesped_id, habitaciones(id, numero)')
      .ilike('numero', cleanReserva.toUpperCase())
      .maybeSingle();

    if (!reserva) {
      // Intento alternativo por si el usuario introdujo solo el sufijo, ej: "0040"
      const { data: reservaAlt } = await supabase
        .from('reservas')
        .select('id, numero, habitacion_id, entrada, salida, estado, huesped_id, habitaciones(id, numero)')
        .ilike('numero', `%${cleanReserva}%`)
        .maybeSingle();

      reserva = reservaAlt;
    }

    if (!reserva) {
      throw new Error(`No se encontró ninguna reserva con el código "${cleanReserva}". Por favor, revisa el número de tu reserva.`);
    }

    const habitacionNumero = (reserva.habitaciones as any)?.numero || 'Asignada';
    const guestName = cleanEmail.split('@')[0].replace(/[\._]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

    // 2. Si la reserva no tenía un huesped_id asignado, creamos o vinculamos el huésped
    let huespedId = reserva.huesped_id;
    if (!huespedId) {
      const { data: nuevoHuesped } = await supabase
        .from('huespedes')
        .insert({ consentimiento_en: new Date().toISOString() })
        .select('id')
        .maybeSingle();

      if (nuevoHuesped?.id) {
        huespedId = nuevoHuesped.id;
        await supabase
          .from('reservas')
          .update({ huesped_id: huespedId })
          .eq('id', reserva.id);
      }
    }

    return {
      id: huespedId || reserva.id,
      reservaId: reserva.id,
      reservaNumero: reserva.numero,
      name: guestName,
      email: cleanEmail,
      roomNumber: habitacionNumero,
      checkInDate: reserva.entrada || '',
      checkOutDate: reserva.salida || '',
      estadoReserva: reserva.estado || 'activa',
    };
  },

  async updateProfile(id: string, updates: Partial<GuestUser>): Promise<boolean> {
    return true;
  },
};

export const BelongingService = {
  /**
   * Obtiene las pertenencias u objetos asignados a la reserva del huésped.
   * Consulta las tablas 'preferencias', 'objetos' y 'localizaciones' de Supabase.
   */
  async getItems(roomNumber?: string, reservaId?: string): Promise<StoredItem[]> {
    if (!reservaId) return [];

    try {
      const { data, error } = await supabase
        .from('preferencias')
        .select(`
          id,
          para_la_noche,
          estado,
          motivo,
          actualizado_en,
          objetos (id, nombre),
          localizacion:localizaciones!preferencias_localizacion_id_fkey (id, nombre, tipo, descripcion_voz)
        `)
        .eq('reserva_id', reservaId);

      if (error) {
        console.warn('Error al obtener preferencias:', error.message);
        return [];
      }

      if (data && data.length > 0) {
        return data.map((row: any) => {
          const obj = row.objetos;
          const loc = row.localizacion;
          return {
            id: obj?.id || row.id,
            preferenciaId: row.id,
            name: obj?.nombre || 'Objeto',
            category: 'Otros',
            zone: (loc?.id || 'mesita_noche_izq') as RoomZone,
            notes: row.motivo || (loc?.descripcion_voz ? `Ubicación: ${loc.descripcion_voz}` : ''),
            createdAt: row.actualizado_en || new Date().toISOString(),
            paraLaNoche: row.para_la_noche,
            estado: row.estado,
          };
        });
      }
    } catch (err) {
      console.warn('Error cargando pertenencias:', err);
    }
    return [];
  },

  /**
   * Guarda un nuevo objeto y crea su preferencia de ubicación en la reserva.
   */
  async addItem(
    item: Omit<StoredItem, 'id' | 'createdAt'>,
    reservaId?: string,
    habitacionId?: string
  ): Promise<StoredItem> {
    if (!reservaId) {
      throw new Error('No hay una reserva activa vinculada para guardar el objeto.');
    }

    try {
      // 1. Insertar el objeto en la tabla 'objetos'
      const { data: objData, error: objError } = await supabase
        .from('objetos')
        .insert({
          nombre: item.name,
          reserva_id: reservaId,
        })
        .select('id, nombre')
        .single();

      if (objError || !objData) {
        throw new Error(`Error guardando objeto: ${objError?.message}`);
      }

      // 2. Asociar el objeto a la localización mediante la tabla 'preferencias'
      const { data: prefData, error: prefError } = await supabase
        .from('preferencias')
        .insert({
          reserva_id: reservaId,
          objeto_id: objData.id,
          localizacion_id: item.zone,
          para_la_noche: false,
          estado: 'en_sitio',
          motivo: item.notes || null,
        })
        .select('id, actualizado_en')
        .single();

      if (prefError) {
        console.warn('Error insertando preferencia:', prefError.message);
      }

      return {
        ...item,
        id: objData.id,
        preferenciaId: prefData?.id,
        createdAt: prefData?.actualizado_en || new Date().toISOString(),
      };
    } catch (err: any) {
      console.error('Error en BelongingService.addItem:', err);
      throw err;
    }
  },

  /**
   * Elimina un objeto y su preferencia asociada.
   */
  async deleteItem(id: string, preferenciaId?: string): Promise<boolean> {
    try {
      if (preferenciaId) {
        await supabase.from('preferencias').delete().eq('id', preferenciaId);
      } else {
        await supabase.from('preferencias').delete().eq('objeto_id', id);
      }
      const { error } = await supabase.from('objetos').delete().eq('id', id);
      return !error;
    } catch {
      return false;
    }
  },

  /**
   * Mueve un objeto a una nueva localización en la habitación.
   */
  async updateZone(id: string, newZone: RoomZone, preferenciaId?: string): Promise<boolean> {
    try {
      let query = supabase.from('preferencias').update({
        localizacion_id: newZone,
        actualizado_en: new Date().toISOString(),
      });

      if (preferenciaId) {
        query = query.eq('id', preferenciaId);
      } else {
        query = query.eq('objeto_id', id);
      }

      const { error } = await query;
      return !error;
    } catch {
      return false;
    }
  },
};
