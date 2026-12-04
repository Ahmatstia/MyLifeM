import React, { useState, useRef } from 'react';
import {
  View,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { backOrHome } from '@/shared/utils/back-or-home';
import { colors } from '@/theme/colors';
import { formInputBase } from '@/shared/ui/form-control-styles';
import { layout, space, typography, touchTarget } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import {
  Screen,
  AppText,
  FormScreenHeader,
  SoftCard,
  ChoiceTile,
  SunButton,
  FieldLabel,
} from '@/shared/ui';
import { useTodayFocus } from '../hooks/use-today-focus';
import type { QuickTaskCategory } from '../../domain/quick-task';

const s = colors.sprout;

const QUICK_CATEGORIES = [
  { id: 'Belajar', label: 'Belajar' },
  { id: 'Kesehatan', label: 'Kesehatan' },
  { id: 'Kerja', label: 'Kerja' },
  { id: 'Hobi', label: 'Hobi' },
];

const DURATION_OPTIONS = [null, 15, 30, 45, 60] as const;

export const CreatePriorityScreen: React.FC = () => {
  const { availableTasks = [], addQuickTask, addTaskToToday, isLoading, error } = useTodayFocus();

  const [quickTitle, setQuickTitle] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<QuickTaskCategory>('Belajar');
  const submitting = useRef(false);
  const [selectedMinutes, setSelectedMinutes] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);



  const savePriority = async (work: () => Promise<boolean>) => {
    if (submitting.current || isLoading) return;

    submitting.current = true; setErrorMessage(null); setIsSubmitting(true);
    try {
      if (await work()) backOrHome();
      else setErrorMessage('Tugas belum tersimpan. Silakan coba lagi.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Tugas belum tersimpan. Silakan coba lagi.');
    } finally { submitting.current = false; setIsSubmitting(false); }
  };

  const handleQuickAdd = async () => {
    if (!quickTitle.trim()) { setErrorMessage('Judul tugas tidak boleh kosong.'); return; }
    await savePriority(() => addQuickTask(quickTitle.trim(), undefined, {
      category: selectedCategory, ...(selectedMinutes === null ? {} : { estimatedMinutes: selectedMinutes }),
    }));
  };

  const handleSelectTask = (taskId: string) => savePriority(() => addTaskToToday(taskId));

  return (
    <Screen
      scrollable
      style={styles.screenBg}
    >

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <FormScreenHeader title="Tambah Tugas" onBack={() => { if (!submitting.current) backOrHome(); }} />

        {(errorMessage || error) && (
            <View style={styles.errorBox}>
              <AppText variant="bodySmall" color="onErrorContainer">
                {errorMessage || error}
              </AppText>
            </View>
          )}

          <View style={styles.titleFields}>
            <FieldLabel>Nama tugas</FieldLabel>
            <TextInput accessibilityLabel="Nama tugas"
              value={quickTitle}
              onChangeText={(text) => {
                setQuickTitle(text);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Masukkan nama tugas"
              placeholderTextColor={s.inkSubtle}
              style={formInputBase}
              autoFocus
              editable={!false && !isSubmitting && !isLoading}
            />
          </View>

          {/* Kategori Pills */}
          <FieldLabel>Kategori</FieldLabel>
          <View style={styles.categoryTilesRow}>
            {QUICK_CATEGORIES.map((cat) => (
              <ChoiceTile
                key={cat.id}
                label={cat.label}
                selected={selectedCategory === cat.id}
                onPress={() => { if (!submitting.current) setSelectedCategory(cat.id as QuickTaskCategory); }}
              />
            ))}
          </View>

          <FieldLabel>Durasi fokus (menit)</FieldLabel>
          <View style={styles.durationKeys}>
            {DURATION_OPTIONS.map(minutes => {
              const selected = minutes === selectedMinutes;
              const label = minutes === null ? 'Otomatis' : `${minutes} menit`;
              return (
                <Pressable key={minutes ?? 'auto'} onPress={() => setSelectedMinutes(minutes)}
                  accessibilityRole="button" accessibilityState={{ selected }}
                  accessibilityLabel={label} disabled={isSubmitting || isLoading || false}
                  style={({ pressed }) => [styles.durationKey, selected && styles.selectedKey, pressed && styles.keyPressed]}>
                  <AppText
                    variant="titleSmall"
                    tabularNums
                    color={selected ? botanical.citron : botanical.ink}
                    style={{ fontFamily: selected ? botanicalFont.extrabold : botanicalFont.bold }}
                  >
                    {minutes ?? 'Auto'}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <AppText variant="labelMedium" color="onSurfaceVariant">
            {selectedMinutes === null ? 'Mengikuti durasi di pengaturan fokus.' : `Fokus selama ${selectedMinutes} menit.`}
          </AppText>

          {/* Pilih dari Rencana Tersimpan */}
          {availableTasks.length > 0 && (
            <View style={styles.savedSection}>
              <FieldLabel>Atau pilih dari rencana ({availableTasks.length})</FieldLabel>
              <View style={styles.tasksList}>
                {availableTasks.map((t) => (
                  <SoftCard
                    key={t.id}
                    onPress={() => handleSelectTask(t.id)}
                    style={styles.savedTaskCard}
                  >
                    <View style={styles.savedTaskRow}>
                      <View style={styles.taskOptionTextCol}>
                        <AppText style={styles.taskOptionTitle} numberOfLines={1}>
                          {t.title}
                        </AppText>
                        <AppText style={styles.taskOptionSub}>
                          {t.estimatedMinutes} menit{t.quickCategory ? `, ${t.quickCategory}` : ''}
                        </AppText>
                      </View>
                      <AppText variant="labelMedium" color={botanical.petrol} style={{ fontFamily: botanicalFont.extrabold }}>
                        Pilih
                      </AppText>
                    </View>
                  </SoftCard>
                ))}
              </View>
            </View>
          )}

          {/* Big Golden-Yellow SunButton CTA */}
          <View style={styles.ctaWrap}>
            <SunButton
              title="Simpan"
              onPress={handleQuickAdd}
              loading={isSubmitting}
              disabled={false || isLoading || isSubmitting || !quickTitle.trim()}
            />
          </View>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  titleFields: { gap: layout.fieldGap },
  screenBg: {
    backgroundColor: botanical.ivory,
  },
  keyboardContainer: { flex: 1, gap: layout.sectionGap },
  errorBox: {
    backgroundColor: botanical.peachSoft,
    borderRadius: 18,
    padding: space[3],
  },
  categoryTilesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  durationKeys: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  durationKey: {
    flexGrow: 1,
    minWidth: touchTarget.min,
    minHeight: 44,
    paddingHorizontal: space[2],
    paddingVertical: space[1],
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 16,
  },
  selectedKey: { backgroundColor: botanical.petrol, borderColor: botanical.petrol },
  keyPressed: { opacity: 0.82 },
  savedSection: {
    marginTop: space[2],
    gap: space[2],
  },
  tasksList: {
    gap: space[2],
  },
  savedTaskCard: {
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    borderRadius: 22,
    backgroundColor: botanical.ivoryCard,
    borderColor: botanical.ivoryLine,
  },
  savedTaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  taskOptionTextCol: {
    flex: 1,
    gap: space[0.5],
  },
  taskOptionTitle: {
    fontFamily: botanicalFont.bold,
    fontSize: typography.bodyMedium.fontSize,
    color: botanical.ink,
  },
  taskOptionSub: {
    fontFamily: botanicalFont.medium,
    fontSize: typography.labelMedium.fontSize,
    color: botanical.muted,
  },
  ctaWrap: {
    marginTop: space[4],
  },
});
