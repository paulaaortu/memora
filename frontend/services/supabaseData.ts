import { supabase } from '../../services/supabase';
import { GuestUser, StoredItem, RoomArea, RoomZone, ROOM_AREAS } from '../types';

export const RoomService = {
  async getRoomSpaces(_roomNumber?: string): Promise<RoomArea[]> {
    const { data, error } = await supabase
      .from('espacios')
      .select('*')
      .order('created_at', { ascending: true });

    if (error || !data || data.length === 0) {
      if (error) console.warn('Error cargando espacios:', error.message);
      return ROOM_AREAS;
    }

    return data.map((row: any) => ({
      id: row.code as RoomZone,
      name: row.nombre,
      location: row.ubicacion,
      description: row.descripcion || '',
      icon: row.icono || 'cube-outline',
    }));
  },
};

export const GuestService = {
  async loginGuest(email: string, roomNumber: string): Promise<GuestUser | null> {
    const cleanRoom = roomNumber.trim();
    const cleanEmail = email.trim();

    // 1. Verificar que la habitación existe en la base de datos
    const { data: roomExists, error: roomError } = await supabase
      .from('habitaciones')
      .select('numero')
      .eq('numero', cleanRoom)
      .maybeSingle();

    if (roomError || !roomExists) {
      console.warn(`La habitación ${cleanRoom} no existe en la base de datos.`);
      return null;
    }

    // 2. Buscar el huésped en esa habitación
    const { data, error } = await supabase
      .from('huespedes')
      .select('*')
      .ilike('email', cleanEmail)
      .eq('habitacion', cleanRoom)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      if (error) console.error('Error en loginGuest:', error.message);
      return null;
    }

    return {
      id: data.id,
      name: data.nombre,
      email: data.email,
      roomNumber: data.habitacion,
      checkInDate: data.check_in || '',
      checkOutDate: data.check_out || '',
      preferences: data.preferencias || '',
    };
  },

  async registerGuest(userData: Omit<GuestUser, 'id'>): Promise<GuestUser> {
    const cleanRoom = userData.roomNumber.trim();

    // 1. Validar estrictamente que la habitación exista en la tabla 'habitaciones'
    const { data: roomExists, error: roomError } = await supabase
      .from('habitaciones')
      .select('numero')
      .eq('numero', cleanRoom)
      .maybeSingle();

    if (roomError) {
      throw new Error('Error comprobando la habitación en Supabase: ' + roomError.message);
    }

    if (!roomExists) {
      throw new Error(`La habitación "${cleanRoom}" no existe en el hotel.`);
    }

    // 2. Si existe, registrar al huésped
    const { data, error } = await supabase
      .from('huespedes')
      .insert({
        nombre: userData.name.trim(),
        email: userData.email.trim(),
        habitacion: cleanRoom,
        check_in: userData.checkInDate || null,
        check_out: userData.checkOutDate || null,
        preferencias: userData.preferences || null,
      })
      .select()
      .single();

    if (error) {
      console.error('Error registrando huésped en Supabase:', error.message);
      throw error;
    }

    return {
      id: data.id,
      name: data.nombre,
      email: data.email,
      roomNumber: data.habitacion,
      checkInDate: data.check_in || '',
      checkOutDate: data.check_out || '',
      preferences: data.preferencias || '',
    };
  },

  async updateProfile(id: string, updates: Partial<GuestUser>): Promise<void> {
    const payload: Record<string, any> = {};
    if (updates.name !== undefined) payload.nombre = updates.name;
    if (updates.email !== undefined) payload.email = updates.email;
    if (updates.roomNumber !== undefined) payload.habitacion = updates.roomNumber;
    if (updates.checkInDate !== undefined) payload.check_in = updates.checkInDate;
    if (updates.checkOutDate !== undefined) payload.check_out = updates.checkOutDate;
    if (updates.preferences !== undefined) payload.preferencias = updates.preferences;

    const { error } = await supabase
      .from('huespedes')
      .update(payload)
      .eq('id', id);

    if (error) {
      console.error('Error actualizando perfil:', error.message);
      throw error;
    }
  },
};

export const BelongingService = {
  async getItems(roomNumber?: string, guestId?: string): Promise<StoredItem[]> {
    let query = supabase
      .from('objetos')
      .select('*')
      .order('created_at', { ascending: false });

    if (guestId) {
      query = query.eq('huesped_id', guestId);
    } else if (roomNumber) {
      query = query.eq('habitacion', roomNumber);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error obteniendo objetos:', error.message);
      return [];
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      name: row.nombre,
      category: row.categoria,
      zone: row.zona as RoomZone,
      notes: row.instrucciones || '',
      createdAt: row.created_at,
    }));
  },

  async addItem(
    item: Omit<StoredItem, 'id' | 'createdAt'>,
    roomNumber?: string,
    guestId?: string
  ): Promise<StoredItem> {
    const { data, error } = await supabase
      .from('objetos')
      .insert({
        huesped_id: guestId || null,
        habitacion: roomNumber || null,
        nombre: item.name,
        categoria: item.category,
        zona: item.zone,
        instrucciones: item.notes || null,
      })
      .select()
      .single();

    if (error) {
      console.error('Error guardando objeto en Supabase:', error.message);
      throw error;
    }

    return {
      id: data.id,
      name: data.nombre,
      category: data.categoria,
      zone: data.zona as RoomZone,
      notes: data.instrucciones || '',
      createdAt: data.created_at,
    };
  },

  async deleteItem(id: string): Promise<void> {
    const { error } = await supabase
      .from('objetos')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error eliminando objeto:', error.message);
      throw error;
    }
  },

  async updateZone(id: string, newZone: RoomZone): Promise<void> {
    const { error } = await supabase
      .from('objetos')
      .update({ zona: newZone })
      .eq('id', id);

    if (error) {
      console.error('Error reubicando objeto:', error.message);
      throw error;
    }
  },
};