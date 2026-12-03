import React, { useState } from 'react';
import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
} from 'react-native';
import { colors } from '@/theme/colors';
import { formInputBase } from '@/shared/ui/form-control-styles';
import { radius, space, fontFamily } from '@/theme/tokens';
import { AppText } from '@/shared/ui/app-text';
import { Button } from '@/shared/ui/button';
import { AppBottomSheet } from '@/shared/ui/app-bottom-sheet';
import type { TaskEntity } from '../../domain/entities/daily-focus.entity';

export interface AddPriorityModalProps {
  visible: boolean;
  availableTasks: TaskEntity[];
  currentCount: number;
  selectedTaskIds?: string[];
  onClose: () => void;
  onAddQuickTask: (title: string) => Promise<boolean>;
  onSelectExistingTask: (taskId: string) => Promise<boolean>;
}

export const AddPriorityModal: React.FC<AddPriorityModalProps> = ({
  visible,
  availableTasks,
  currentCount,
  selectedTaskIds,
  onClose,
  onAddQuickTask,
  onSelectExistingTask,
}) => {
  const [quickTitle, setQuickTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const selectedSet = new Set(selectedTaskIds ?? []);
  const selectableTasks = availableTasks.filter((t) => !selectedSet.has(t.id));

  const handleQuickAdd = async () => {
    if (!quickTitle.trim()) {
      setErrorMessage('Judul tugas tidak boleh kosong.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    const success = await onAddQuickTask(quickTitle.trim());
    setIsSubmitting(false);

    if (success) {
      setQuickTitle('');
      onClose();
    } else {
      setErrorMessage('Tugas cepat belum tersimpan. Coba lagi.');
    }
  };

  const handleSelectTask = async (taskId: string) => {
    setErrorMessage(null);
    setIsSubmitting(true);
    const success = await onSelectExistingTask(taskId);
    setIsSubmitting(false);
    if (success) {
      onClose();
    } else {
      setErrorMessage('Tugas belum dapat ditambahkan ke Hari Ini. Coba lagi.');
    }
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Tambah Prioritas Hari Ini"
      subtitle={`${currentCount} tugas dipilih. Mulai dari yang paling penting.`}
    >
      {/* Error notice */}
      {errorMessage && (
        <View style={styles.errorBox}>
          <AppText variant="bodySmall" color="onErrorContainer">
            {errorMessage}
          </AppText>
        </View>
      )}

      {/* Quick Add Section */}
      <AppText variant="labelLarge" style={styles.sectionLabel}>
        Buat Tugas Cepat Baru
      </AppText>

      <View style={styles.quickAddRow}>
        <TextInput accessibilityLabel="Nama tugas"
          value={quickTitle}
          onChangeText={setQuickTitle}
          placeholder="Masukkan nama tugas"
          placeholderTextColor={colors.onSurfaceSubtle}
          style={styles.textInput}
        />
        <Button
          title="Tambah"
          onPress={handleQuickAdd}
          variant="filled"
          size="standard"
          loading={isSubmitting}
          disabled={false}
          style={styles.addButton}
        />
      </View>

      {/* Existing Tasks from DB */}
      {selectableTasks.length > 0 && (
        <>
          <AppText variant="labelLarge" style={styles.sectionLabel}>
            Atau Pilih Dari Tugas Tersimpan
          </AppText>

          <View style={styles.tasksList}>
            {selectableTasks.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => handleSelectTask(t.id)}
                accessibilityRole="button"
                disabled={false}
                style={styles.taskOptionItem}
              >
                <View style={styles.taskOptionTextCol}>
                  <AppText variant="bodyMedium" numberOfLines={1}>
                    {t.title}
                  </AppText>
                  <AppText variant="labelSmall" color="onSurfaceSubtle">
                    Estimasi: {t.estimatedMinutes} menit
                  </AppText>
                </View>

                <AppText variant="labelMedium" color="primary" style={{ fontFamily: fontFamily.semibold }}>
                  Pilih
                </AppText>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  errorBox: {
    backgroundColor: colors.errorContainer,
    borderRadius: radius.lg,
    padding: space[3],
    marginBottom: space[3],
  },
  sectionLabel: {
    marginTop: space[2],
    marginBottom: space[2],
    color: colors.onSurface,
  },
  quickAddRow: {
    gap: space[2],
    marginBottom: space[4],
  },
  textInput: {
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: radius.md,
    color: colors.onSurface,
    paddingHorizontal: space[4],
    minHeight: 56,
    paddingVertical: space[3],
    fontSize: 14,
    fontFamily: fontFamily.regular,
    ...formInputBase,
  },
  addButton: {
    minWidth: 100,
  },
  tasksList: {
    gap: space[2],
  },
  taskOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: radius.xl,
    padding: space[3],
    minHeight: 52,
  },
  taskOptionTextCol: {
    flex: 1,
    marginRight: space[2],
  },
  selectBadge: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
