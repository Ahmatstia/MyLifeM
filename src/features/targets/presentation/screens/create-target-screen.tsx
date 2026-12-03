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
import { todayColors as c } from '@/theme/today';
import { touchTarget, radius, space, fontFamily } from '@/theme/tokens';
import {
  Screen,
  AppText,
  Banner,
  Button,
  FormScreenHeader,
  ChoiceTile,
} from '@/shared/ui';
import {
  VisualDatePickerSheet,
  formatIndonesianDateShort,
} from '@/shared/ui/date-time-picker-sheet';
import { categoryRepository } from '@/features/categories/data/repositories/category.repository.impl';
import { targetRepository } from '../../data/repositories/target.repository.impl';
import type { CategoryWithCount } from '@/features/categories/domain/entities/category.entity';
import type { TargetPriority } from '../../domain/entities/target.entity';

const PRIORITY_OPTIONS: { value: TargetPriority; label: string }[] = [
  { value: 'LOW', label: 'Santai' },
  { value: 'MEDIUM', label: 'Utama' },
  { value: 'HIGH', label: 'Penting' },
];

export const CreateTargetScreen: React.FC = () => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [categoryId, setCategoryId] = useState<string>('');
  const [priority, setPriority] = useState<TargetPriority>('MEDIUM');
  const [targetDate, setTargetDate] = useState<string | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [isLoadingCats, setIsLoadingCats] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    categoryRepository
      .getAll()
      .then((data) => {
        if (!active) return;
        setCategories(data);
        if (data.length > 0) {
          setCategoryId(data[0].id);
        }
        setIsLoadingCats(false);
      })
      .catch(() => {
        if (active) setIsLoadingCats(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
        <VisualDatePickerSheet
          visible={datePickerOpen}
          value={targetDate}
          title="Tenggat target"
          allowClear
          onClose={() => setDatePickerOpen(false)}
          onSelect={(next) => setTargetDate(next)}
        />
      }
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <FormScreenHeader title="Target Baru" onBack={backOrHome} />

        {errorMessage && <Banner variant="error" message={errorMessage} />}

        {/* Card 1: Detail Utama (Bebas Ikon) */}
        <View style={styles.card}>
          <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
            DETAIL TARGET
          </AppText>

          <TextInput
            accessibilityLabel="Nama target"
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Apa tujuan besar yang ingin kamu wujudkan?"
            placeholderTextColor={c.muted}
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
            placeholderTextColor={c.muted}
            multiline
            style={styles.notesInput}
          />
        </View>

        {/* Card 2: Kategori, Tenggat & Prioritas (Bebas Ikon) */}
        <View style={styles.card}>
          <AppText variant="labelSmall" color={c.muted} style={styles.eyebrow}>
            PENGATURAN TARGET
          </AppText>

          <View style={styles.fieldGroup}>
            <AppText variant="labelMedium" color={c.muted}>
              Kategori
            </AppText>
            {isLoadingCats ? (
              <ActivityIndicator size="small" color={c.ink} style={{ alignSelf: 'flex-start' }} />
            ) : (
              <View style={styles.categoryTilesRow}>
                {categories.map((cat) => (
                  <ChoiceTile
                    key={cat.id}
                    label={cat.name}
                    selected={categoryId === cat.id}
                    onPress={() => setCategoryId(cat.id)}
                  />
                ))}
              </View>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <AppText variant="labelMedium" color={c.muted}>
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
                color={targetDate ? c.ink : c.muted}
                style={targetDate ? { fontFamily: fontFamily.semibold } : undefined}
              >
                {targetDate ? formatIndonesianDateShort(targetDate) : 'Fleksibel (tanpa tenggat)'}
              </AppText>
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <AppText variant="labelMedium" color={c.muted}>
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
                      color={selected ? c.card : c.muted}
                      style={selected ? { fontFamily: fontFamily.semibold } : undefined}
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
    backgroundColor: c.paper,
  },
  keyboardContainer: {
    flex: 1,
    gap: space[4],
  },
  pressed: {
    opacity: 0.78,
  },
  card: {
    backgroundColor: c.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: c.line,
    padding: 18,
    gap: 14,
  },
  eyebrow: {
    letterSpacing: 0.9,
    fontFamily: fontFamily.semibold,
  },
  heroTitleInput: {
    fontFamily: fontFamily.display,
    fontSize: 20,
    lineHeight: 27,
    color: c.ink,
    minHeight: 44,
    paddingVertical: 4,
  },
  hairline: {
    height: 1,
    backgroundColor: c.line,
  },
  notesInput: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    color: c.ink,
    minHeight: 68,
    textAlignVertical: 'top',
  },
  fieldGroup: {
    gap: 8,
  },
  categoryTilesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pickerTile: {
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  pickerTileFilled: {
    borderColor: c.gold,
    backgroundColor: c.goldSoft,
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
    backgroundColor: c.paper,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: c.line,
  },
  priorityPillSelected: {
    backgroundColor: c.ink,
    borderColor: c.ink,
  },
});
