import { useEffect } from 'react';
import { Platform } from 'react-native';

// Elementos interactivos que reciben tooltip: los que tienen rol y etiqueta de accesibilidad
const SELECTOR = [
  'button',
  'link',
  'tab',
  'radio',
  'switch',
  'checkbox',
]
  .map((rol) => `[role="${rol}"][aria-label]`)
  .join(', ');

/**
 * En web, muestra al pasar el ratón la misma descripción que lee el lector de pantalla
 * (`accessibilityLabel`) en todos los botones de la app, con el atributo `title`.
 * Así cada botón tiene una sola descripción que sirve para las dos cosas.
 *
 * No pisa un `title` puesto a mano y se actualiza si la etiqueta cambia
 * (por ejemplo, "Dictar" → "Detener"). En móvil no hace nada: no hay ratón.
 */
export function TooltipsAccesibles() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const aplicar = () => {
      document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
        const etiqueta = el.getAttribute('aria-label');
        if (!etiqueta) return;
        const esAutomatico = el.dataset.tooltipAuto === '1';
        if (!esAutomatico && el.hasAttribute('title')) return;
        if (el.getAttribute('title') !== etiqueta) el.setAttribute('title', etiqueta);
        el.dataset.tooltipAuto = '1';
      });
    };

    // Se agrupan los cambios del DOM para no recorrerlo en cada uno
    let pendiente = false;
    const programar = () => {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(() => {
        pendiente = false;
        aplicar();
      });
    };

    aplicar();
    const observer = new MutationObserver(programar);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-label'],
    });
    return () => observer.disconnect();
  }, []);

  return null;
}
