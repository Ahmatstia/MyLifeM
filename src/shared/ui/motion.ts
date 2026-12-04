import { Easing, LayoutAnimation, Platform } from 'react-native';
import { getCachedReducedMotion } from '@/shared/hooks/use-reduced-motion';

/**
 * Token gerak terpusat agar seluruh aplikasi terasa satu "bahasa gerak":
 * cepat saat merespons sentuhan, lembut saat mendarat, tanpa pantulan berlebihan.
 */
export const motion = {
  duration: {
    instant: 90,
    fast: 160,
    base: 220,
    slow: 300,
  },
  easing: {
    /** Masuk: mulai cepat lalu melambat halus. */
    enter: Easing.bezier(0.2, 0.8, 0.2, 1),
    /** Keluar: dipercepat agar layar tidak terasa menahan. */
    exit: Easing.bezier(0.4, 0, 1, 1),
    standard: Easing.bezier(0.4, 0, 0.2, 1),
  },
  spring: {
    /** Tekan: menyusut cepat tanpa pantulan. */
    pressIn: { speed: 60, bounciness: 0 },
    /** Lepas: kembali dengan pantulan kecil yang terasa "hidup". */
    pressOut: { speed: 22, bounciness: 7 },
    /** Sheet/drawer: mendarat lembut, tidak memantul berlebihan. */
    sheet: { damping: 26, stiffness: 280, mass: 0.9 },
    /** Ikon tab aktif: sedikit memantul. */
    pop: { damping: 11, stiffness: 260, mass: 0.7 },
  },
  scale: {
    button: 0.96,
    icon: 0.9,
    row: 0.98,
  },
} as const;

/**
 * Menghaluskan perubahan tata letak berikutnya (filter berpindah, akordion
 * terbuka/tertutup, item dicentang/ditambah/dihapus) tanpa patah-patah.
 * Aman dipanggil di mana saja; otomatis nonaktif di web dan saat "kurangi gerakan".
 */
export function animateLayout(): void {
  if (Platform.OS === 'web' || getCachedReducedMotion() !== false) return;
  try {
    LayoutAnimation.configureNext({
      duration: 210,
      create: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
      update: {
        type: LayoutAnimation.Types.spring,
        springDamping: 0.86,
      },
      delete: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
    });
  } catch {
    // Abaikan bila runtime tidak mendukung LayoutAnimation.
  }
}
