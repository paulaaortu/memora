export interface GuestUser {
  id: string; // ID o UUID del huésped/usuario
  reservaId?: string; // ID de la reserva asociada
  reservaNumero?: string; // Ej: "R-2026-0040"
  name: string;
  email: string;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  estadoReserva?: string;
  preferences?: string;
  avatarUrl?: string;
}

export type RoomZone = string;

export interface RoomArea {
  id: RoomZone;
  name: string;
  location: 'dormitorio' | 'bano';
  description: string;
  icon: string;
}

export interface StoredItem {
  id: string;
  preferenciaId?: string;
  name: string;
  category: 'Ropa' | 'Higiene' | 'Electrónica' | 'Documentos/Valores' | 'Medicinas' | 'Otros';
  zone: RoomZone;
  notes?: string;
  photoUri?: string;
  createdAt: string;
  paraLaNoche?: boolean;
  estado?: string;
}

export const ROOM_AREAS: RoomArea[] = [
  {
    id: 'mesita_noche_izq',
    name: 'Mesita de noche (Izquierda)',
    location: 'dormitorio',
    description: 'Junto a la cama, lado izquierdo',
    icon: 'bed-outline',
  },
  {
    id: 'mesita_noche_der',
    name: 'Mesita de noche (Derecha)',
    location: 'dormitorio',
    description: 'Junto a la cama, lado derecho',
    icon: 'bed-outline',
  },
  {
    id: 'armario_principal',
    name: 'Armario Principal / Perchas',
    location: 'dormitorio',
    description: 'Balda superior y barra con perchas',
    icon: 'shirt-outline',
  },
  {
    id: 'caja_fuerte',
    name: 'Caja Fuerte',
    location: 'dormitorio',
    description: 'Interior del armario, estante de seguridad',
    icon: 'lock-closed-outline',
  },
  {
    id: 'escritorio',
    name: 'Escritorio de Trabajo',
    location: 'dormitorio',
    description: 'Superficie de mesa y tomas de corriente',
    icon: 'laptop-outline',
  },
  {
    id: 'maletero_banco',
    name: 'Banco Maletero',
    location: 'dormitorio',
    description: 'Entrada junto al espejo',
    icon: 'briefcase-outline',
  },
  {
    id: 'lavabo_bano',
    name: 'Encimera del Lavabo',
    location: 'bano',
    description: 'Bandeja de cortesía y encimera',
    icon: 'water-outline',
  },
  {
    id: 'estante_ducha',
    name: 'Repisa de Ducha',
    location: 'bano',
    description: 'Dentro de la cabina de ducha',
    icon: 'sparkles-outline',
  },
];
