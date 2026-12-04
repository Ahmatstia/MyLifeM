import React, { useState, useRef } from 'react';
import { View, TextInput, Pressable, StyleSheet } from 'react-native';
import { Star } from 'lucide-react-native';
import { formInputBase, formLabelSpacing, formTextArea } from '@/shared/ui/form-control-styles';
import { space, touchTarget } from '@/theme/tokens';
import { AppText, Button, AppBottomSheet, Banner } from '@/shared/ui';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';

export interface SessionReflectionData { rating: number; obstacle?: string; nextAction?: string; }
export interface SessionReflectionModalProps {
  visible: boolean; durationMinutes: number; taskTitle?: string; onClose: () => void;
  onSubmit: (data: SessionReflectionData) => Promise<void>;
}
export const SessionReflectionModal: React.FC<SessionReflectionModalProps> = ({ visible, durationMinutes, taskTitle, onClose, onSubmit }) => {
  const lock = useRef(false);
  const [rating, setRating] = useState(4);
  const [obstacle, setObstacle] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleSave = async () => {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ rating, obstacle: obstacle.trim() || undefined, nextAction: nextAction.trim() || undefined });
      setObstacle(''); setNextAction(''); setRating(4);
      onClose();
    } catch {
      setError('Refleksi belum tersimpan. Coba lagi; isianmu tetap ada.');
    } finally { lock.current = false; setSaving(false); }
  };
  return (
    <AppBottomSheet visible={visible} onClose={() => { if (!lock.current) onClose(); }}
      title="Catat sesi fokus" subtitle={(durationMinutes === 0 ? 'Kurang dari 1 menit fokus' : durationMinutes + ' menit fokus') + (taskTitle ? ', ' + taskTitle : '')}
      footer={<Button title="Simpan refleksi" variant="accent" loading={saving} onPress={handleSave} />}>
      <View style={styles.intro}><AppText variant="bodyMedium" color={botanical.petrol}>Sesi sudah tercatat. Refleksi ini opsional; kamu boleh menutup dialog tanpa kehilangan aktivitas.</AppText></View>
      {error && <Banner variant="error" message={error} />}
      <AppText variant="titleSmall" style={styles.label}>Bagaimana kualitas fokusmu?</AppText>
      <View style={styles.stars}>{[1, 2, 3, 4, 5].map(star => <Pressable key={star}
        disabled={saving} onPress={() => setRating(star)} accessibilityRole="button" accessibilityLabel={star + ' dari 5 bintang'}
        accessibilityState={{ selected: rating === star }} style={styles.star}>
        <Star size={28} color={star <= rating ? botanical.petrol : '#C4BA9F'} fill={star <= rating ? botanical.citron : 'transparent'} />
      </Pressable>)}</View>
      <AppText variant="labelLarge" style={styles.label}>Hambatan atau distraksi (opsional)</AppText>
      <TextInput accessibilityLabel="Hambatan atau distraksi" editable={!saving} value={obstacle} onChangeText={setObstacle}
        placeholder="Masukkan hambatan (opsional)" placeholderTextColor={botanical.muted} style={styles.input} />
      <AppText variant="labelLarge" style={styles.label}>Langkah berikutnya (opsional)</AppText>
      <TextInput accessibilityLabel="Langkah berikutnya" editable={!saving} value={nextAction} onChangeText={setNextAction}
        placeholder="Masukkan langkah berikutnya (opsional)" placeholderTextColor={botanical.muted} multiline style={[styles.input, styles.multiline]} />
    </AppBottomSheet>
  );
};
const styles = StyleSheet.create({
  intro: { backgroundColor: botanical.tealSoft, padding: space[4], borderRadius: 20, marginBottom: space[4] },
  label: { marginBottom: space[2], marginTop: space[3], color: botanical.ink, fontFamily: botanicalFont.bold, ...formLabelSpacing },
  stars: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginBottom: space[3] },
  star: { width: 48, minHeight: touchTarget.min, alignItems: 'center', justifyContent: 'center' },
  input: { ...formInputBase },
  multiline: { ...formTextArea },
});
