import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Preferensi "kurangi gerakan" disimpan di level modul agar layar/sheet yang dibuka
 * belakangan langsung tahu nilainya tanpa menunggu query async (tidak ada animasi
 * yang terlewat atau "loncat" di frame pertama).
 */
let cachedReducedMotion: boolean | null = null;
const subscribers = new Set<(value: boolean) => void>();

function publish(value: boolean) {
  cachedReducedMotion = value;
  subscribers.forEach((fn) => fn(value));
}

if (Platform.OS !== 'web') {
  try {
    AccessibilityInfo?.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (cachedReducedMotion === null) publish(Boolean(enabled));
      })
      .catch(() => {});
    AccessibilityInfo?.addEventListener?.('reduceMotionChanged', (enabled) => publish(Boolean(enabled)));
  } catch {
    // Preferensi aksesibilitas bersifat opsional; default tetap aman (tanpa animasi).
  }
}

/** Nilai terakhir yang diketahui; `null` bila perangkat belum melaporkan preferensinya. */
export function getCachedReducedMotion(): boolean | null {
  return cachedReducedMotion;
}

/** Keep transitions off during SSR and until the device reports its preference. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(cachedReducedMotion ?? true);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const query = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)');
      if (!query) return;
      const onChange = () => setReduced(query.matches);
      onChange();
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    }

    let active = true;
    const listener = (value: boolean) => {
      if (active) setReduced(value);
    };
    subscribers.add(listener);
    if (cachedReducedMotion !== null) {
      setReduced(cachedReducedMotion);
    } else {
      AccessibilityInfo?.isReduceMotionEnabled?.()
        .then((enabled) => {
          if (cachedReducedMotion === null) publish(Boolean(enabled));
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      subscribers.delete(listener);
    };
  }, []);

  return reduced;
}
