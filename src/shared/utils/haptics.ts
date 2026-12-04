import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { isHapticsEnabled } from './haptics-preference';

/**
 * Umpan balik getar ringan yang aman dipanggil di mana saja:
 * - menghormati pengaturan "Getaran haptik",
 * - tidak pernah melempar error (fitur opsional, tidak boleh mengganggu aksi utama),
 * - no-op di web.
 */
function run(fn: () => Promise<void>) {
  if (Platform.OS === 'web' || !isHapticsEnabled()) return;
  try {
    void fn().catch(() => {});
  } catch {
    // Perangkat tanpa motor getar: abaikan.
  }
}

/** Ketukan ringan untuk berpindah pilihan (tab, chip, segmen). */
export function hapticSelection(): void {
  run(() => Haptics.selectionAsync());
}

/** Ketukan tegas ringan untuk aksi utama (centang, simpan). */
export function hapticLight(): void {
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

/** Konfirmasi sukses yang lembut. */
export function hapticSuccess(): void {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}
