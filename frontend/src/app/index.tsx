import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Modal,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../constants/theme';
import { ROOM_AREAS, RoomZone, StoredItem } from '../types';
import './index.css';

const CATEGORIES: StoredItem['category'][] = [
  'Ropa',
  'Higiene',
  'Electrónica',
  'Documentos/Valores',
  'Medicinas',
  'Otros',
];

export default function DashboardScreen() {
  const router = useRouter();
  const { user, items, roomAreas, isLoading, addItem, removeItem, updateItemZone, refreshData } = useAuth();

  const [activeAreaFilter, setActiveAreaFilter] = useState<RoomZone | 'todas'>('todas');
  const [activeViewTab, setActiveViewTab] = useState<'habitacion' | 'bano'>('habitacion');

  // Modal para añadir objeto
  const [modalVisible, setModalVisible] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<StoredItem['category']>('Otros');
  const [newItemZone, setNewItemZone] = useState<RoomZone>('mesita_noche_izq');
  const [newItemNotes, setNewItemNotes] = useState('');
  const [modalError, setModalError] = useState('');
  const [isSavingItem, setIsSavingItem] = useState(false);

  if (isLoading) {
    return (
      <View style={styles.centerContainer} className="dashboard-center-container">
        <Text style={styles.brandTitle} className="dashboard-brand-title">MÉMORA</Text>
        <Text style={styles.loadingText} className="dashboard-loading-text">Cargando espacio del huésped...</Text>
      </View>
    );
  }

  // Si no hay usuario logueado, redirigir a Login
  if (!user) {
    return (
      <View style={styles.centerContainer} className="dashboard-center-container">
        <Text style={styles.brandTitle} className="dashboard-brand-title">MÉMORA</Text>
        <Text style={styles.loadingText} className="dashboard-loading-text">No hay ninguna sesión activa.</Text>
        <TouchableOpacity
          style={styles.actionBtnPrimary}
          className="dashboard-action-btn-primary"
          onPress={() => router.replace('/login')}
        >
          <Text style={styles.actionBtnText} className="dashboard-action-btn-text">Iniciar Sesión</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleCreateItem = async () => {
    if (!newItemName.trim()) return;
    setModalError('');
    setIsSavingItem(true);
    try {
      await addItem({
        name: newItemName.trim(),
        category: newItemCategory,
        zone: newItemZone,
        notes: newItemNotes.trim(),
      });
      setNewItemName('');
      setNewItemNotes('');
      setModalVisible(false);
    } catch (err: any) {
      console.error('Error guardando objeto:', err);
      const detail = err?.message || err?.details || 'Revisa los permisos RLS o el formato en Supabase';
      setModalError(`No se pudo guardar en la base de datos: ${detail}`);
    } finally {
      setIsSavingItem(false);
    }
  };

  const filteredItems =
    activeAreaFilter === 'todas'
      ? items
      : items.filter((item) => item.zone === activeAreaFilter);

  const getAreaObj = (zoneId: RoomZone) => roomAreas.find((a) => a.id === zoneId);

  const currentAreas = roomAreas.filter((area) =>
    activeViewTab === 'habitacion' ? area.location === 'dormitorio' : area.location === 'bano'
  );

  return (
    <View style={styles.mainWrapper} className="dashboard-main-wrapper">
      {/* Barra superior de navegación / Branding */}
      <header style={{ width: '100%' }}>
        <View style={styles.navbar} className="dashboard-navbar">
          <View style={styles.navBrand} className="dashboard-nav-brand">
            <Text style={styles.navLogo} className="dashboard-nav-logo">MÉMORA</Text>
            <Text style={styles.navTagline} className="dashboard-nav-tagline">Habitación {user.roomNumber}</Text>
          </View>

          <View style={styles.navUserSection} className="dashboard-nav-user-section">
            <TouchableOpacity
              style={styles.profileBadge}
              className="dashboard-profile-badge"
              onPress={() => router.push('/profile')}
              activeOpacity={0.8}
            >
              <View style={styles.avatarMini} className="dashboard-avatar-mini">
                <Text style={styles.avatarMiniText} className="dashboard-avatar-mini-text">
                  {user.name ? user.name.charAt(0).toUpperCase() : 'H'}
                </Text>
              </View>
              <View style={styles.guestInfo} className="dashboard-guest-info">
                <Text style={styles.guestName} className="dashboard-guest-name">{user.name}</Text>
                {user.checkInDate || user.checkOutDate ? (
                  <Text style={styles.guestDates} className="dashboard-guest-dates">
                    {user.checkInDate} {user.checkOutDate ? `- ${user.checkOutDate}` : ''}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navAddBtn}
              className="dashboard-nav-add-btn"
              onPress={() => {
                setModalError('');
                setModalVisible(true);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.navAddBtnText} className="dashboard-nav-add-btn-text">+ Guardar Objeto</Text>
            </TouchableOpacity>
          </View>
        </View>
      </header>

      {/* Contenido principal en ScrollView */}
      <ScrollView contentContainerStyle={styles.scrollContent} className="dashboard-scroll-content">
        {/* Banner de bienvenida y estadísticas rápidas */}
        <View style={styles.welcomeBanner} className="dashboard-welcome-banner">
          <View style={{ flex: 1 }}>
            <Text style={styles.welcomeHeading} className="dashboard-welcome-heading">¿Dónde deseas que estén tus cosas?</Text>
            <Text style={styles.welcomeSub} className="dashboard-welcome-sub">
              Indica la ubicación preferida de tus pertenencias. El servicio de habitación y limpieza
              respetará cada una de tus indicaciones en tu estancia.
            </Text>
          </View>
          <View style={styles.statCardsRow} className="dashboard-stat-cards-row">
            <View style={styles.statCard} className="dashboard-stat-card">
              <Text style={styles.statNumber} className="dashboard-stat-number">{items.length}</Text>
              <Text style={styles.statLabel} className="dashboard-stat-label">Objetos asignados</Text>
            </View>
            <View style={styles.statCard} className="dashboard-stat-card">
              <Text style={styles.statNumber} className="dashboard-stat-number">{roomAreas.length}</Text>
              <Text style={styles.statLabel} className="dashboard-stat-label">Zonas disponibles</Text>
            </View>
          </View>
        </View>

        {/* Sección de Zonas de la Habitación con Imagen interactiva */}
        <View style={styles.sectionContainer} className="dashboard-section-container">
          <View style={styles.sectionHeader} className="dashboard-section-header">
            <View>
              <Text style={styles.sectionTitle} className="dashboard-section-title">Plano Visual de Ubicaciones</Text>
              <Text style={styles.sectionSubtitle} className="dashboard-section-subtitle">
                Selecciona la vista para ver los espacios o filtrar pertenencias
              </Text>
            </View>

            {/* Pestañas dormitorio / baño */}
            <View style={styles.tabToggleGroup} className="dashboard-tab-toggle-group">
              <TouchableOpacity
                style={[
                  styles.tabToggleBtn,
                  activeViewTab === 'habitacion' && styles.tabToggleBtnActive,
                ]}
                className={`dashboard-tab-toggle-btn ${activeViewTab === 'habitacion' ? 'dashboard-tab-toggle-btn--active' : ''}`}
                onPress={() => {
                  setActiveViewTab('habitacion');
                  setActiveAreaFilter('todas');
                }}
              >
                <Text
                  style={[
                    styles.tabToggleText,
                    activeViewTab === 'habitacion' && styles.tabToggleTextActive,
                  ]}
                  className={`dashboard-tab-toggle-text ${activeViewTab === 'habitacion' ? 'dashboard-tab-toggle-text--active' : ''}`}
                >
                  Dormitorio
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tabToggleBtn,
                  activeViewTab === 'bano' && styles.tabToggleBtnActive,
                ]}
                className={`dashboard-tab-toggle-btn ${activeViewTab === 'bano' ? 'dashboard-tab-toggle-btn--active' : ''}`}
                onPress={() => {
                  setActiveViewTab('bano');
                  setActiveAreaFilter('todas');
                }}
              >
                <Text
                  style={[
                    styles.tabToggleText,
                    activeViewTab === 'bano' && styles.tabToggleTextActive,
                  ]}
                  className={`dashboard-tab-toggle-text ${activeViewTab === 'bano' ? 'dashboard-tab-toggle-text--active' : ''}`}
                >
                  Cuarto de Baño
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Tarjetas interactivas de zonas para la vista seleccionada */}
          <View style={styles.roomAreasGrid} className="dashboard-room-areas-grid">
            <TouchableOpacity
              style={[
                styles.zoneCard,
                activeAreaFilter === 'todas' && styles.zoneCardActive,
              ]}
              className={`dashboard-zone-card ${activeAreaFilter === 'todas' ? 'dashboard-zone-card--active' : ''}`}
              onPress={() => setActiveAreaFilter('todas')}
            >
              <Text
                style={[styles.zoneTitle, activeAreaFilter === 'todas' && styles.zoneTitleActive]}
                className={`dashboard-zone-title ${activeAreaFilter === 'todas' ? 'dashboard-zone-title--active' : ''}`}
              >
                📍 Todas las zonas ({activeViewTab})
              </Text>
              <Text style={styles.zoneItemsCount} className="dashboard-zone-items-count">
                {items.filter((it) => {
                  const area = getAreaObj(it.zone);
                  return (
                    (activeViewTab === 'habitacion' && area?.location === 'dormitorio') ||
                    (activeViewTab === 'bano' && area?.location === 'bano')
                  );
                }).length}{' '}
                objetos
              </Text>
            </TouchableOpacity>

            {currentAreas.map((area) => {
              const count = items.filter((it) => it.zone === area.id).length;
              const isSelected = activeAreaFilter === area.id;
              return (
                <TouchableOpacity
                  key={area.id}
                  style={[styles.zoneCard, isSelected && styles.zoneCardActive]}
                  className={`dashboard-zone-card ${isSelected ? 'dashboard-zone-card--active' : ''}`}
                  onPress={() => setActiveAreaFilter(isSelected ? 'todas' : area.id)}
                >
                  <View style={styles.zoneCardHeader} className="dashboard-zone-card-header">
                    <Text
                      style={[styles.zoneTitle, isSelected && styles.zoneTitleActive]}
                      className={`dashboard-zone-title ${isSelected ? 'dashboard-zone-title--active' : ''}`}
                    >
                      {area.name}
                    </Text>
                    <View
                      style={[
                        styles.badgeCount,
                        isSelected && { backgroundColor: COLORS.accent },
                      ]}
                      className={`dashboard-badge-count ${isSelected ? 'dashboard-badge-count--active' : ''}`}
                    >
                      <Text
                        style={[
                          styles.badgeCountText,
                          isSelected && { color: '#FFF' },
                        ]}
                        className={`dashboard-badge-count-text ${isSelected ? 'dashboard-badge-count-text--active' : ''}`}
                      >
                        {count}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.zoneDesc} className="dashboard-zone-desc">{area.description}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Vista previa con foto del hotel */}
          <View style={styles.roomPhotoBanner} className="dashboard-room-photo-banner">
            <Image
              source={
                activeViewTab === 'habitacion'
                  ? require('../../assets/images/habitacionhotel.jpg')
                  : require('../../assets/images/baño_habitacion.jpg')
              }
              style={styles.hotelPreviewImg}
              className="dashboard-hotel-preview-img"
              resizeMode="cover"
            />
            <View style={styles.photoOverlayBadge} className="dashboard-photo-overlay-badge">
              <Text style={styles.photoOverlayTitle} className="dashboard-photo-overlay-title">
                Vista: {activeViewTab === 'habitacion' ? 'Dormitorio Suite' : 'Baño Privado'}
              </Text>
              <Text style={styles.photoOverlayDesc} className="dashboard-photo-overlay-desc">
                Personal de camarería sincronizado con las preferencias del cliente
              </Text>
            </View>
          </View>
        </View>

        {/* Listado y Gestión de Objetos del Huésped */}
        <View style={styles.sectionContainer} className="dashboard-section-container">
          <View style={styles.itemsSectionHeader} className="dashboard-items-section-header">
            <View>
              <Text style={styles.sectionTitle} className="dashboard-section-title">
                Tus Pertenencias Guardadas{' '}
                {activeAreaFilter !== 'todas'
                  ? `en "${getAreaObj(activeAreaFilter as RoomZone)?.name}"`
                  : ''}
              </Text>
              <Text style={styles.sectionSubtitle} className="dashboard-section-subtitle">
                {filteredItems.length} objeto(s) configurado(s) para tu estancia
              </Text>
            </View>

            <TouchableOpacity
              style={styles.btnAddSmall}
              className="dashboard-btn-add-small"
              onPress={() => {
                setModalError('');
                setModalVisible(true);
              }}
            >
              <Text style={styles.btnAddSmallText} className="dashboard-btn-add-small-text">+ Añadir otro objeto</Text>
            </TouchableOpacity>
          </View>

          {filteredItems.length === 0 ? (
            <View style={styles.emptyState} className="dashboard-empty-state">
              <Text style={styles.emptyEmoji} className="dashboard-empty-emoji">📦</Text>
              <Text style={styles.emptyTitle} className="dashboard-empty-title">No hay objetos en esta ubicación</Text>
              <Text style={styles.emptySubtitle} className="dashboard-empty-subtitle">
                Haz clic en "+ Añadir otro objeto" para indicar al hotel dónde quieres colocar tus cosas.
              </Text>
              <TouchableOpacity
                style={styles.emptyBtn}
                className="dashboard-empty-btn"
                onPress={() => {
                  setModalError('');
                  setModalVisible(true);
                }}
              >
                <Text style={styles.emptyBtnText} className="dashboard-empty-btn-text">Configurar Primer Objeto</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.itemsGrid} className="dashboard-items-grid">
              {filteredItems.map((item) => {
                const area = getAreaObj(item.zone);
                return (
                  <View key={item.id} style={styles.itemCard} className="dashboard-item-card">
                    <View style={styles.itemCardTop} className="dashboard-item-card-top">
                      <View style={styles.categoryBadge} className="dashboard-category-badge">
                        <Text style={styles.categoryBadgeText} className="dashboard-category-badge-text">{item.category}</Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => removeItem(item.id, item.preferenciaId)}
                        style={styles.deleteBtn}
                        className="dashboard-delete-btn"
                        accessibilityLabel="Eliminar objeto"
                      >
                        <Text style={styles.deleteBtnText} className="dashboard-delete-btn-text">✕</Text>
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.itemName} className="dashboard-item-name">{item.name}</Text>

                    <View style={styles.itemZoneRow} className="dashboard-item-zone-row">
                      <Text style={styles.itemZoneLabel} className="dashboard-item-zone-label">Ubicación:</Text>
                      <Text style={styles.itemZoneValue} className="dashboard-item-zone-value">{area ? area.name : item.zone}</Text>
                    </View>

                    {item.notes ? (
                      <View style={styles.itemNotesBox} className="dashboard-item-notes-box">
                        <Text style={styles.itemNotesLabel} className="dashboard-item-notes-label">Instrucciones:</Text>
                        <Text style={styles.itemNotesText} className="dashboard-item-notes-text">"{item.notes}"</Text>
                      </View>
                    ) : null}

                    {/* Selector rápido para reubicar objeto */}
                    <View style={styles.reassignSection} className="dashboard-reassign-section">
                      <Text style={styles.reassignLabel} className="dashboard-reassign-label">Cambiar de sitio a:</Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.reassignList}
                        className="dashboard-reassign-list"
                      >
                        {roomAreas.filter((a) => a.id !== item.zone).map((targetArea) => (
                          <TouchableOpacity
                            key={targetArea.id}
                            style={styles.reassignChip}
                            className="dashboard-reassign-chip"
                            onPress={() => updateItemZone(item.id, targetArea.id, item.preferenciaId)}
                          >
                            <Text style={styles.reassignChipText} className="dashboard-reassign-chip-text">{targetArea.name}</Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal para Guardar Nuevo Objeto */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop} className="dashboard-modal-backdrop">
          <View style={styles.modalCard} className="dashboard-modal-card">
            <View style={styles.modalHeader} className="dashboard-modal-header">
              <Text style={styles.modalTitle} className="dashboard-modal-title">Añadir Objeto o Pertenencia</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalCloseText} className="dashboard-modal-close-text">✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle} className="dashboard-modal-subtitle">
              Especifica qué objeto tienes y dónde quieres que el personal lo coloque.
            </Text>

            {modalError ? (
              <View style={styles.modalErrorBox} className="dashboard-modal-error-box">
                <Text style={styles.modalErrorText} className="dashboard-modal-error-text">{modalError}</Text>
              </View>
            ) : null}

            <View style={styles.inputGroup} className="dashboard-input-group">
              <Text style={styles.inputLabel} className="dashboard-input-label">Nombre del Objeto *</Text>
              <TextInput
                style={styles.textInput}
                className="dashboard-text-input"
                placeholder="Ej: Medicación diaria, Joyero, Pijama..."
                placeholderTextColor={COLORS.mutedText}
                value={newItemName}
                onChangeText={setNewItemName}
              />
            </View>

            <View style={styles.inputGroup} className="dashboard-input-group">
              <Text style={styles.inputLabel} className="dashboard-input-label">Categoría</Text>
              <View style={styles.chipsRow} className="dashboard-chips-row">
                {CATEGORIES.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoryChip,
                      newItemCategory === cat && styles.categoryChipActive,
                    ]}
                    className={`dashboard-category-chip ${newItemCategory === cat ? 'dashboard-category-chip--active' : ''}`}
                    onPress={() => setNewItemCategory(cat)}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        newItemCategory === cat && styles.categoryChipTextActive,
                      ]}
                      className={`dashboard-category-chip-text ${newItemCategory === cat ? 'dashboard-category-chip-text--active' : ''}`}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup} className="dashboard-input-group">
              <Text style={styles.inputLabel} className="dashboard-input-label">¿Dónde deseas que esté colocado? *</Text>
              <ScrollView style={{ maxHeight: 150 }}>
                {roomAreas.map((area) => (
                  <TouchableOpacity
                    key={area.id}
                    style={[
                      styles.zoneOptionItem,
                      newItemZone === area.id && styles.zoneOptionItemActive,
                    ]}
                    className={`dashboard-zone-option-item ${newItemZone === area.id ? 'dashboard-zone-option-item--active' : ''}`}
                    onPress={() => setNewItemZone(area.id)}
                  >
                    <Text
                      style={[
                        styles.zoneOptionText,
                        newItemZone === area.id && styles.zoneOptionTextActive,
                      ]}
                      className={`dashboard-zone-option-text ${newItemZone === area.id ? 'dashboard-zone-option-text--active' : ''}`}
                    >
                      {area.name} ({area.location === 'dormitorio' ? 'Habitación' : 'Baño'})
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <View style={styles.inputGroup} className="dashboard-input-group">
              <Text style={styles.inputLabel} className="dashboard-input-label">Instrucciones especiales para el personal</Text>
              <TextInput

                className="dashboard-text-input dashboard-notes-input"
                placeholder="Ej: Mantener dentro del estuche, no mover del lado derecho..."
                placeholderTextColor={COLORS.mutedText}
                value={newItemNotes}
                onChangeText={setNewItemNotes}
                multiline
                numberOfLines={3}
              />
            </View>

            <View className="dashboard-modal-buttons-row">
              <TouchableOpacity

                className="dashboard-modal-cancel-btn"
                onPress={() => setModalVisible(false)}
              >
                <Text className="dashboard-modal-cancel-text">Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  (!newItemName.trim() || isSavingItem) && { opacity: 0.5 },
                ]}
                className={`dashboard-modal-submit-btn ${(!newItemName.trim() || isSavingItem) ? 'dashboard-modal-submit-btn--disabled' : ''}`}
                disabled={!newItemName.trim() || isSavingItem}
                onPress={handleCreateItem}
              >
                <Text className="dashboard-modal-submit-text">
                  {isSavingItem ? 'Guardando...' : 'Guardar Ubicación'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
