import React, { useState, useEffect } from 'react';
import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
} from 'react-native';
import { formInputBase, formLabelSpacing, formTextArea } from '@/shared/ui/form-control-styles';
import { radius, space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { AppText } from '@/shared/ui/app-text';
import { Button } from '@/shared/ui/button';
import { AppBottomSheet } from '@/shared/ui/app-bottom-sheet';
import type {
  TaskItemEntity,
  TaskPriority,
  TaskStatus,
  CreateTaskInput,
  UpdateTaskInput,
} from '../../domain/entities/stage.entity';

export interface AddEditTaskModalProps {
  visible: boolean;
  stageId: string;
  stageName: string;
  initialData?: TaskItemEntity;
  onClose: () => void;
  onSubmit: (input: CreateTaskInput | UpdateTaskInput) => Promise<boolean>;
}

export const AddEditTaskModal: React.FC<AddEditTaskModalProps> = ({
  visible,
  stageId,
  stageName,
  initialData,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [estimatedHours, setEstimatedHours] = useState('1');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      if (initialData) {
        setName(initialData.name);
        setDescription(initialData.description || '');
        setPriority(initialData.priority);
        setEstimatedHours(String(initialData.estimatedHours));
        setStatus(initialData.status);
      } else {
        setName('');
        setDescription('');
        setPriority('MEDIUM');
        setEstimatedHours('1');
        setStatus('TODO');
      }
      setErrorMessage(null);
    }
  }, [visible, initialData]);

  const handleSubmit = async () => {
    if (!name.trim()) {
      setErrorMessage('Nama tugas tidak boleh kosong.');
      return;
    }

    const parsedHours = parseFloat(estimatedHours);
    if (isNaN(parsedHours) || parsedHours <= 0) {
      setErrorMessage('Estimasi waktu harus berupa angka lebih besar dari 0 (contoh: 1 atau 1.5).');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    const success = await onSubmit({
      stageId,
      name: name.trim(),
      description: description.trim() || undefined,
      priority,
      estimatedHours: parsedHours,
      status,
    });

    setIsSubmitting(false);
    if (success) {
      onClose();
    } else {
      setErrorMessage('Tugas belum tersimpan. Silakan coba lagi.');
    }
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title={initialData ? 'Ubah Tugas' : 'Tambah Tugas'}
      subtitle={`Tahap: ${stageName}`}
      footer={
        <View style={styles.actionRow}>
          <Button
            title="Batal"
            variant="outlined"
            onPress={onClose}
            style={styles.cancelBtn}
          />
          <Button
            title={initialData ? 'Simpan Perubahan' : 'Buat Tugas'}
            variant="accent"
            onPress={handleSubmit}
            loading={isSubmitting}
            style={styles.submitBtn}
          />
        </View>
      }
    >
      {errorMessage && (
        <View style={styles.errorBox}>
          <AppText variant="bodySmall" color={botanical.peachInk}>
            {errorMessage}
          </AppText>
        </View>
      )}

      <AppText variant="labelLarge" style={styles.inputLabel}>
        Nama Tugas
      </AppText>
      <TextInput accessibilityLabel="Nama tugas"
        value={name}
        onChangeText={(text) => {
          setName(text);
          if (errorMessage) setErrorMessage(null);
        }}
        placeholder="Masukkan nama tugas"
        placeholderTextColor={botanical.muted}
        style={styles.textInput}
      />

      <AppText variant="labelLarge" style={styles.inputLabel}>
        Deskripsi (Opsional)
      </AppText>
      <TextInput accessibilityLabel="Deskripsi tugas (opsional)"
        value={description}
        onChangeText={setDescription}
        placeholder="Masukkan deskripsi tugas (opsional)"
        placeholderTextColor={botanical.muted}
        multiline
        numberOfLines={2}
        style={[styles.textInput, styles.textArea]}
      />

      {/* Prioritas: Rendah / Sedang / Tinggi */}
      <AppText variant="labelLarge" style={styles.inputLabel}>
        Prioritas
      </AppText>
      <View style={styles.choiceRow}>
        {(
          [
            { key: 'LOW', label: 'Rendah' },
            { key: 'MEDIUM', label: 'Sedang' },
            { key: 'HIGH', label: 'Tinggi' },
          ] as const
        ).map((p) => {
          const isSelected = priority === p.key;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              key={p.key}
              onPress={() => setPriority(p.key)}
              style={[styles.choiceChip, isSelected && styles.choiceChipSelected]}
            >
              <AppText
                variant="labelMedium"
                color={isSelected ? botanical.petrol : botanical.ink}
                style={{ fontFamily: isSelected ? botanicalFont.extrabold : botanicalFont.bold }}
              >
                {p.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {/* Estimasi Waktu (Jam) */}
      <AppText variant="labelLarge" style={styles.inputLabel}>
        Estimasi Waktu (Jam)
      </AppText>
      <TextInput accessibilityLabel="Estimasi durasi dalam jam"
        value={estimatedHours}
        onChangeText={setEstimatedHours}
        placeholder="Masukkan estimasi dalam jam"
        placeholderTextColor={botanical.muted}
        keyboardType="decimal-pad"
        style={styles.textInput}
      />

      {/* Status Pengerjaan */}
      <AppText variant="labelLarge" style={styles.inputLabel}>
        Status Pengerjaan
      </AppText>
      <View style={styles.choiceRow}>
        {(
          [
            { key: 'TODO', label: 'Belum dimulai' },
            { key: 'IN_PROGRESS', label: 'Sedang dikerjakan' },
            { key: 'COMPLETED', label: 'Selesai' },
            { key: 'CANCELLED', label: 'Dibatalkan' },
          ] as const
        ).map((s) => {
          const isSelected = status === s.key;
          return (
            <Pressable
              key={s.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              aria-checked={isSelected}
              onPress={() => setStatus(s.key)}
              style={[styles.choiceChip, isSelected && styles.choiceChipSelected]}
            >
              <AppText
                variant="labelSmall"
                color={isSelected ? botanical.petrol : botanical.ink}
                style={{ fontFamily: isSelected ? botanicalFont.extrabold : botanicalFont.bold }}
              >
                {s.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>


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
  inputLabel: {
    marginBottom: space[2],
    marginTop: space[3],
    color: botanical.ink,
    fontFamily: botanicalFont.bold,
    ...formLabelSpacing,
  },
  textInput: {
    ...formInputBase,
    minHeight: 52,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
    paddingVertical: space[2],
    ...formTextArea,
  },
  choiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  choiceChip: {
    flex: 1,
    minWidth: 110,
    padding: space[2],
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    backgroundColor: botanical.ivoryCard,
  },
  choiceChipSelected: {
    backgroundColor: botanical.tealSoft,
    borderColor: botanical.teal,
  },
  actionRow: {
    flexDirection: 'row',
    gap: space[3],
    marginTop: space[1],
  },
  cancelBtn: {
    flex: 1,
  },
  submitBtn: {
    flex: 2,
  },
});
