import React, { useState } from 'react';
import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
} from 'react-native';
import { formInputBase } from '@/shared/ui/form-control-styles';
import { space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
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
          <AppText variant="bodySmall" color={botanical.peachInk}>
            {errorMessage}
          </AppText>
        </View>
      )}

      {/* Quick Add Section */}
      <AppText variant="labelLarge" style={styles.sectionLabel}>
        Buat tugas cepat baru
      </AppText>

      <View style={styles.quickAddRow}>
        <TextInput accessibilityLabel="Nama tugas"
          value={quickTitle}
          onChangeText={setQuickTitle}
          placeholder="Masukkan nama tugas"
          placeholderTextColor={botanical.muted}
          style={styles.textInput}
        />
        <Button
          title="Tambah"
          onPress={handleQuickAdd}
          variant="accent"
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
            Atau pilih dari tugas tersimpan
          </AppText>

          <View style={styles.tasksList}>
            {selectableTasks.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => handleSelectTask(t.id)}
                accessibilityRole="button"
                disabled={false}
                style={({ pressed }) => [styles.taskOptionItem, pressed && { opacity: 0.78 }]}
              >
                <View style={styles.taskOptionTextCol}>
                  <AppText variant="bodyMedium" color={botanical.ink} numberOfLines={1} style={{ fontFamily: botanicalFont.bold }}>
                    {t.title}
                  </AppText>
                  <AppText variant="labelSmall" color={botanical.muted}>
                    Estimasi: {t.estimatedMinutes} menit
                  </AppText>
                </View>

                <AppText variant="labelMedium" color={botanical.petrol} style={{ fontFamily: botanicalFont.extrabold }}>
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
    backgroundColor: botanical.peachSoft,
    borderRadius: 18,
    padding: space[3],
    marginBottom: space[3],
  },
  sectionLabel: {
    marginTop: space[2],
    marginBottom: space[2],
    color: botanical.ink,
    fontFamily: botanicalFont.bold,
  },
  quickAddRow: {
    gap: space[2],
    marginBottom: space[4],
  },
  textInput: {
    ...formInputBase,
    minHeight: 52,
    paddingHorizontal: space[4],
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
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 20,
    padding: space[3],
    minHeight: 54,
  },
  taskOptionTextCol: {
    flex: 1,
    marginRight: space[2],
    gap: 2,
  },
});
