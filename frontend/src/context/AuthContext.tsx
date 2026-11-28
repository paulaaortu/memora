import React, { createContext, useContext, useState, useEffect } from 'react';
import { GuestUser, StoredItem, RoomArea, RoomZone, ROOM_AREAS } from '../types';
import { RoomService, GuestService, BelongingService } from '../services/supabaseData';

interface AuthContextType {
  user: GuestUser | null;
  items: StoredItem[];
  roomAreas: RoomArea[];
  isLoading: boolean;
  login: (reservationNumber: string, email: string) => Promise<boolean>;
  updateProfile: (data: Partial<GuestUser>) => Promise<void>;
  logout: () => void;
  addItem: (item: Omit<StoredItem, 'id' | 'createdAt'>) => Promise<void>;
  removeItem: (id: string, preferenciaId?: string) => Promise<void>;
  updateItemZone: (id: string, newZone: RoomZone, preferenciaId?: string) => Promise<void>;
  refreshData: () => Promise<void>;
}

const STORAGE_KEY_USER = '@memora_user';
const STORAGE_KEY_ITEMS = '@memora_items';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<GuestUser | null>(null);
  const [items, setItems] = useState<StoredItem[]>([]);
  const [roomAreas, setRoomAreas] = useState<RoomArea[]>(ROOM_AREAS);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Carga inicial desde almacenamiento local y refresco con Supabase
  useEffect(() => {
    const initApp = async () => {
      try {
        let loadedUser: GuestUser | null = null;
        if (typeof window !== 'undefined' && window.localStorage) {
          const savedUser = window.localStorage.getItem(STORAGE_KEY_USER);
          if (savedUser) {
            loadedUser = JSON.parse(savedUser);
            setUser(loadedUser);
          }
        }

        if (loadedUser) {
          // Cargar espacios de la habitación de la reserva
          const remoteAreas = await RoomService.getRoomSpaces(loadedUser.roomNumber);
          if (remoteAreas && remoteAreas.length > 0) {
            setRoomAreas(remoteAreas);
          }

          // Cargar pertenencias asociadas a la reserva
          const remoteItems = await BelongingService.getItems(loadedUser.roomNumber, loadedUser.reservaId);
          if (remoteItems) {
            setItems(remoteItems);
          }
        }
      } catch (err) {
        console.warn('Error inicializando sesión:', err);
      } finally {
        setIsLoading(false);
      }
    };

    initApp();
  }, []);

  const saveToStorage = (updatedUser: GuestUser | null, updatedItems: StoredItem[]) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        if (updatedUser) {
          window.localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updatedUser));
        } else {
          window.localStorage.removeItem(STORAGE_KEY_USER);
        }
        window.localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(updatedItems));
      }
    } catch {
      // Ignorar fallback
    }
  };

  const refreshData = async () => {
    if (!user) return;
    try {
      const [remoteAreas, remoteItems] = await Promise.all([
        RoomService.getRoomSpaces(user.roomNumber),
        BelongingService.getItems(user.roomNumber, user.reservaId),
      ]);
      if (remoteAreas && remoteAreas.length > 0) setRoomAreas(remoteAreas);
      if (remoteItems) setItems(remoteItems);
    } catch (e) {
      console.warn('Error en refreshData:', e);
    }
  };

  const login = async (reservationNumber: string, email: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      const guest = await GuestService.loginByReservation(reservationNumber, email);
      if (guest) {
        setUser(guest);

        // Cargar las zonas y pertenencias de la reserva
        const [areas, remoteItems] = await Promise.all([
          RoomService.getRoomSpaces(guest.roomNumber),
          BelongingService.getItems(guest.roomNumber, guest.reservaId),
        ]);

        if (areas && areas.length > 0) {
          setRoomAreas(areas);
        }
        const currentItems = remoteItems || [];
        setItems(currentItems);
        saveToStorage(guest, currentItems);
        return true;
      }
    } finally {
      setIsLoading(false);
    }
    return false;
  };

  const updateProfile = async (data: Partial<GuestUser>): Promise<void> => {
    if (!user) return;
    const updated = { ...user, ...data };
    setUser(updated);
    saveToStorage(updated, items);
    await GuestService.updateProfile(user.id, data);
  };

  const logout = () => {
    setUser(null);
    setItems([]);
    setRoomAreas(ROOM_AREAS);
    saveToStorage(null, []);
  };

  const addItem = async (item: Omit<StoredItem, 'id' | 'createdAt'>): Promise<void> => {
    const saved = await BelongingService.addItem(item, user?.reservaId);
    const updatedList = [saved, ...items];
    setItems(updatedList);
    saveToStorage(user, updatedList);
  };

  const removeItem = async (id: string, preferenciaId?: string): Promise<void> => {
    await BelongingService.deleteItem(id, preferenciaId);
    const updatedList = items.filter((it) => it.id !== id && it.preferenciaId !== preferenciaId);
    setItems(updatedList);
    saveToStorage(user, updatedList);
  };

  const updateItemZone = async (id: string, newZone: RoomZone, preferenciaId?: string): Promise<void> => {
    await BelongingService.updateZone(id, newZone, preferenciaId);
    const updatedList = items.map((it) =>
      it.id === id || (preferenciaId && it.preferenciaId === preferenciaId)
        ? { ...it, zone: newZone }
        : it
    );
    setItems(updatedList);
    saveToStorage(user, updatedList);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        items,
        roomAreas,
        isLoading,
        login,
        updateProfile,
        logout,
        addItem,
        removeItem,
        updateItemZone,
        refreshData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
