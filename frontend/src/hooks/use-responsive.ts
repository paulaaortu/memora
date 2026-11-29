import { useWindowDimensions } from 'react-native';

/**
 * Tamaños de pantalla comunes a toda la app:
 * - isPhone: móvil (< 480 px). Menos relleno y botones a todo el ancho.
 * - isWide: tablet / portátil (≥ 760 px). Distribución en dos columnas.
 * - isDesktop: pantalla grande (≥ 1100 px). Cuadrícula de tarjetas en dos columnas
 *   aunque haya columna lateral.
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    isPhone: width < 480,
    isWide: width >= 760,
    isDesktop: width >= 1100,
  };
}
