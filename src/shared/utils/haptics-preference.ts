/**
 * Cache preferensi "Getaran haptik" tanpa dependensi native, sehingga repository
 * SQLite murni boleh memperbaruinya tanpa mengimpor modul React Native/Expo.
 */
let hapticsEnabled = true;

export function setHapticsPreference(enabled: boolean): void {
  hapticsEnabled = Boolean(enabled);
}

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}
