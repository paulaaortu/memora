import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Dictado por voz con la API de reconocimiento de voz del navegador (Web Speech API).
 * Funciona en Chrome, Edge y Safari. En móvil nativo no se usa: el teclado del sistema
 * ya tiene su propio micrófono para dictar.
 */

interface Opciones {
  /** Texto provisional mientras la persona habla */
  onParcial?: (texto: string) => void;
  /** Texto final reconocido */
  onResultado: (texto: string) => void;
  idioma?: string;
}

function getRecognitionClass(): any {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

// "gafas de sol." -> "Gafas de sol"
function limpiar(texto: string): string {
  const t = texto.trim().replace(/[.。]+$/, '');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

export function useDictado({ onParcial, onResultado, idioma = 'es-ES' }: Opciones) {
  const [soportado, setSoportado] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<any>(null);

  // Las funciones de la pantalla pueden cambiar en cada render: se guardan en refs
  const onParcialRef = useRef(onParcial);
  const onResultadoRef = useRef(onResultado);
  onParcialRef.current = onParcial;
  onResultadoRef.current = onResultado;

  // Se comprueba en el cliente (en el render del servidor no existe `window`)
  useEffect(() => {
    setSoportado(Boolean(getRecognitionClass()));
    return () => recRef.current?.abort?.();
  }, []);

  const detener = useCallback(() => {
    recRef.current?.stop?.();
  }, []);

  const empezar = useCallback(() => {
    const Recognition = getRecognitionClass();
    if (!Recognition) {
      setError('Tu navegador no permite dictar por voz. Prueba con Chrome, Edge o Safari.');
      return;
    }

    const rec = new Recognition();
    rec.lang = idioma;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event: any) => {
      let texto = '';
      let final = false;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        texto += event.results[i][0].transcript;
        if (event.results[i].isFinal) final = true;
      }
      if (final) onResultadoRef.current(limpiar(texto));
      else onParcialRef.current?.(limpiar(texto));
    };

    rec.onerror = (event: any) => {
      const mensajes: Record<string, string> = {
        'not-allowed': 'No hay permiso para usar el micrófono. Actívalo en el navegador.',
        'service-not-allowed': 'No hay permiso para usar el micrófono. Actívalo en el navegador.',
        'no-speech': 'No te he oído. Pulsa el micrófono y di el nombre del objeto.',
        'audio-capture': 'No se ha encontrado ningún micrófono.',
        network: 'El dictado necesita conexión a internet.',
      };
      if (event.error !== 'aborted') {
        setError(mensajes[event.error] ?? 'No se ha podido reconocer la voz. Inténtalo de nuevo.');
      }
    };

    rec.onend = () => {
      setEscuchando(false);
      recRef.current = null;
    };

    setError(null);
    recRef.current = rec;
    setEscuchando(true);
    try {
      rec.start();
    } catch {
      setEscuchando(false);
      setError('No se ha podido iniciar el dictado. Inténtalo de nuevo.');
    }
  }, [idioma]);

  return { soportado, escuchando, error, empezar, detener };
}
