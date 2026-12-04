import React, { useState, useEffect } from 'react';
import {
  View,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { backOrHome } from '@/shared/utils/back-or-home';
import { touchTarget, radius, space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import {
  Screen,
  AppText,
  Banner,
  Button,
  FormScreenHeader,
} from '@/shared/ui';
import {
  VisualDatePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import { useCategories } from '@/features/categories/presentation/hooks/use-categories';
import { CategoryManagerModal } from '@/features/categories/presentation/components/category-manager-modal';
import { getCategoryTone } from '@/features/categories/domain/category-palette';
import { targetRepository } from '../../data/repositories/target.repository.impl';
import type { TargetPriority } from '../../domain/entities/target.entity';

const PRIORITY_OPTIONS: { value: TargetPriority; label: string }[] = [
  { value: 'LOW', label: 'Santai' },
  { value: 'MEDIUM', label: 'Utama' },
  { value: 'HIGH', label: 'Penting' },
];

export const CreateTargetScreen: React.FC = () => {
  const { categories = [], isLoading: isLoadingCats } = useCategories();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [priority, setPriority] = useState<TargetPriority>('MEDIUM');
  const [targetDate, setTargetDate] = useState<string | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (categories.length === 0) return;
    if (!categoryId || !categories.some((c) => c.id === categoryId)) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  const handleSubmit = async () => {
    if (!title.trim()) {
      setErrorMessage('Nama target tidak boleh kosong.');
      return;
    }

    if (!categoryId) {
      setErrorMessage('Pilih kategori untuk target ini terlebih dahulu.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await targetRepository.createTarget({
        title: title.trim(),
        categoryId,
        description: description.trim() || undefined,
        priority,
        targetDate,
      });
      setIsSubmitting(false);
      backOrHome();
    } catch (err: any) {
      setIsSubmitting(false);
      setErrorMessage(err.message || 'Gagal menyimpan target. Silakan coba lagi.');
    }
  };

  return (
    <Screen
      scrollable
      style={styles.screenBg}
      overlay={
        <>
          <VisualDatePickerSheet
            visible={datePickerOpen}
            value={targetDate}
            title="Tenggat target"
            allowClear
            onClose={() => setDatePickerOpen(false)}
            onSelect={(next) => setTargetDate(next)}
          />
          <CategoryManagerModal
            visible={categoryModalOpen}
            onClose={() => setCategoryModalOpen(false)}
            onSelectCategory={(catId) => {
              setCategoryId(catId);
              setCategoryModalOpen(false);
            }}
          />
        </>
      }
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <FormScreenHeader title="Target Baru" onBack={backOrHome} />

        {errorMessage && <Banner variant="error" message={errorMessage} />}

        {/* Card 1: Detail Utama */}
        <View style={styles.card}>
          <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
            Detail target
          </AppText>

          <TextInput
            accessibilityLabel="Nama target"
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Apa tujuan besar yang ingin kamu wujudkan?"
            placeholderTextColor={botanical.muted}
            multiline
            style={styles.heroTitleInput}
            autoFocus
          />

          <View style={styles.hairline} />

          <TextInput
            accessibilityLabel="Deskripsi target"
            value={description}
            onChangeText={setDescription}
            placeholder="Tuliskan hasil konkret yang menandakan target ini tercapai (opsional)"
            placeholderTextColor={botanical.muted}
            multiline
            style={styles.notesInput}
          />
        </View>

        {/* Card 2: Kategori, Tenggat & Prioritas */}
        <View style={styles.card}>
          <AppText variant="labelSmall" color={botanical.muted} style={styles.eyebrow}>
            Pengaturan target
          </AppText>

          <View style={styles.fieldGroup}>
            <View style={styles.categoryHeaderRow}>
              <AppText variant="labelMedium" color={botanical.muted} style={styles.fieldLabelText}>
                Kategori
              </AppText>
              <Pressable
                onPress={() => setCategoryModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Kelola kategori"
                style={({ pressed }) => [styles.manageCatPill, pressed && styles.pressed]}
              >
                <AppText variant="labelSmall" color={botanical.petrol} style={styles.manageCatPillText}>
                  + Kelola
                </AppText>
              </Pressable>
            </View>
            {isLoadingCats ? (
              <ActivityIndicator size="small" color={botanical.petrol} style={{ alignSelf: 'flex-start' }} />
            ) : (
              <View style={styles.categoryTilesRow}>
                {categories.map((cat) => {
                  const selected = categoryId === cat.id;
                  const tone = getCategoryTone(cat.name);
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.catChip,
                        selected && { backgroundColor: tone.bg, borderColor: tone.border },
                        pressed && styles.pressed,
                      ]}
                    >
                      <AppText
                        variant="labelMedium"
                        color={selected ? tone.ink : botanical.ink}
                        style={{ fontFamily: selected ? botanicalFont.extrabold : botanicalFont.bold }}
                      >
                        {cat.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <AppText variant="labelMedium" color={botanical.muted} style={styles.fieldLabelText}>
              Tenggat (opsional)
            </AppText>
            <Pressable
              onPress={() => setDatePickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Pilih tanggal tenggat target"
              style={({ pressed }) => [
                styles.pickerTile,
                targetDate && styles.pickerTileFilled,
                pressed && styles.pressed,
              ]}
            >
              <AppText
                variant="bodyMedium"
                color={targetDate ? botanical.petrol : botanical.muted}
                style={targetDate ? { fontFamily: botanicalFont.bold } : undefined}
              >
                {targetDate ? formatIndonesianDateShort(targetDate) : 'Fleksibel (tanpa tenggat)'}
              </AppText>
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <AppText variant="labelMedium" color={botanical.muted} style={styles.fieldLabelText}>
              Prioritas
            </AppText>
            <View style={styles.priorityRow}>
              {PRIORITY_OPTIONS.map((opt) => {
                const selected = priority === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setPriority(opt.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[styles.priorityPill, selected && styles.priorityPillSelected]}
                  >
                    <AppText
                      variant="labelMedium"
                      color={selected ? botanical.citron : botanical.ink}
                      style={{ fontFamily: selected ? botanicalFont.extrabold : botanicalFont.bold }}
                    >
                      {opt.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <Button
          title={isSubmitting ? 'Menyimpan…' : 'Simpan Target'}
          variant="accent"
          onPress={handleSubmit}
          loading={isSubmitting}
          disabled={isSubmitting}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: botanical.ivory,
  },
  keyboardContainer: {
    flex: 1,
    gap: space[4],
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  card: {
    backgroundColor: botanical.ivoryCard,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    padding: 18,
    gap: 14,
  },
  eyebrow: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
  },
  fieldLabelText: {
    fontFamily: botanicalFont.bold,
  },
  heroTitleInput: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 21,
    lineHeight: 27,
    color: botanical.ink,
    minHeight: 44,
    paddingVertical: 4,
  },
  hairline: {
    height: 1,
    backgroundColor: botanical.ivoryLine,
  },
  notesInput: {
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    lineHeight: 21,
    color: botanical.ink,
    minHeight: 68,
    textAlignVertical: 'top',
  },
  fieldGroup: {
    gap: 8,
  },
  categoryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  manageCatPill: {
    backgroundColor: botanical.tealSoft,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  manageCatPillText: {
    fontFamily: botanicalFont.extrabold,
  },
  categoryTilesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    minHeight: 42,
    paddingHorizontal: 15,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivory,
    borderWidth: 1.2,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerTile: {
    backgroundColor: botanical.ivory,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 18,
    paddingHorizontal: 14,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  pickerTileFilled: {
    borderColor: botanical.teal,
    backgroundColor: botanical.tealSoft,
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  priorityPill: {
    minHeight: touchTarget.min,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: botanical.ivory,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  priorityPillSelected: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
});
