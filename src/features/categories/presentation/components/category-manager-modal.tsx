import React, { useState } from 'react';
import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { X, Pencil, Trash2, Check } from 'lucide-react-native';
import { formInputBase, formInputCompact } from '@/shared/ui/form-control-styles';
import { radius, space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { AppText } from '@/shared/ui/app-text';
import { Button } from '@/shared/ui/button';
import { AppBottomSheet } from '@/shared/ui/app-bottom-sheet';
import { Banner } from '@/shared/ui/banner';
import { animateLayout } from '@/shared/ui/motion';
import { hapticSelection } from '@/shared/utils/haptics';
import { useCategories } from '../hooks/use-categories';
import { getCategoryTone } from '../../domain/category-palette';

export interface CategoryManagerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectCategory?: (categoryId: string) => void;
}

export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  visible,
  onClose,
  onSelectCategory,
}) => {
  const { categories, isLoading, error, refresh, addCategory, editCategory, removeCategory } = useCategories();
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) {
      setErrorMessage('Nama kategori tidak boleh kosong.');
      return;
    }
    setErrorMessage(null);
    setIsSubmitting(true);
    const result = await addCategory(newCategoryName.trim());
    setIsSubmitting(false);

    if (result.success) {
      setNewCategoryName('');
    } else {
      setErrorMessage(result.message || 'Gagal membuat kategori.');
    }
  };

  const startEdit = (id: string, currentName: string) => {
    setEditingId(id);
    setEditingName(currentName);
    setErrorMessage(null);
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editingName.trim()) return;
    setErrorMessage(null);
    setIsSubmitting(true);
    const result = await editCategory(editingId, editingName.trim());
    setIsSubmitting(false);

    if (result.success) {
      setEditingId(null);
      setEditingName('');
    } else {
      setErrorMessage(result.message || 'Gagal mengubah kategori.');
    }
  };

  const handleDelete = (id: string, name: string, targetCount: number) => {
    if (targetCount > 0) {
      Alert.alert(
        'Kategori Digunakan',
        `Kategori "${name}" sedang digunakan oleh ${targetCount} target dan tidak dapat dihapus. Silakan pindahkan target ke kategori lain terlebih dahulu.`,
        [{ text: 'Mengerti' }]
      );
      return;
    }

    Alert.alert(
      'Hapus Kategori',
      `Apakah kamu yakin ingin menghapus kategori "${name}"?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            const result = await removeCategory(id);
            if (!result.success) {
              Alert.alert('Gagal', result.message || 'Gagal menghapus kategori.');
            }
          },
        },
      ]
    );
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Kelola Kategori"
      subtitle="Dipakai bersama di Target, Tugas, Kalender, Rutin, dan Catatan Ide"
    >
      {error && <Banner variant="error" message={error} actionText="Coba lagi" onActionPress={refresh} />}
      {isLoading && <ActivityIndicator color={botanical.petrol} />}
      {/* Error Message */}
      {errorMessage && (
        <View style={styles.errorBox}>
          <AppText variant="bodySmall" color={botanical.peachInk}>
            {errorMessage}
          </AppText>
        </View>
      )}

      {/* Input Tambah Kategori */}
      <View style={styles.addCategoryBox}>
        <AppText variant="labelLarge">Kategori baru</AppText>
        <TextInput
          accessibilityLabel="Nama kategori baru"
          value={newCategoryName}
          onChangeText={(text) => {
            setNewCategoryName(text);
            if (errorMessage) setErrorMessage(null);
          }}
          placeholder="Masukkan nama kategori"
          placeholderTextColor={botanical.muted}
          style={styles.textInput}
        />
        <Button
          title="Tambah"
          onPress={handleAddCategory}
          variant="accent"
          size="standard"
          loading={isSubmitting}
          style={styles.addButton}
        />
      </View>

      {/* List Kategori */}
      <AppText variant="labelLarge" style={styles.listTitle}>
        Daftar Kategori ({categories.length})
      </AppText>

      {!isLoading && !error && categories.length === 0 ? (
        <View style={styles.emptyCard}>
          <AppText variant="bodyMedium" color="onSurfaceSubtle" align="center">
            Belum ada kategori. Buat kategori pertamamu di atas.
          </AppText>
        </View>
      ) : (
        <View style={styles.categoryList}>
          {categories.map((cat) => {
            const isEditing = editingId === cat.id;

            if (isEditing) {
              return (
                <View key={cat.id} style={styles.editRow}>
                  <TextInput
                    accessibilityLabel="Ubah nama kategori"
                    placeholder="Masukkan nama kategori"
                    value={editingName}
                    onChangeText={setEditingName}
                    autoFocus
                    style={styles.editInput}
                  />
                  <Pressable
                    onPress={handleSaveEdit}
                    accessibilityRole="button"
                    accessibilityLabel="Simpan nama kategori"
                    style={({ pressed }) => [styles.actionIconButton, pressed && styles.pressed]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Check size={18} color={botanical.petrol} />
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      animateLayout();
                      setEditingId(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Batalkan perubahan kategori"
                    style={({ pressed }) => [styles.actionIconButton, pressed && styles.pressed]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={18} color={botanical.muted} />
                  </Pressable>
                </View>
              );
            }

            const tone = getCategoryTone(cat.name);

            return (
              <View key={cat.id} style={styles.categoryCard}>
                <View style={[styles.colorSwatch, { backgroundColor: tone.bg, borderColor: tone.border }]} />
                <Pressable
                  disabled={!onSelectCategory}
                  onPress={() => {
                    if (onSelectCategory) {
                      hapticSelection();
                      onSelectCategory(cat.id);
                      onClose();
                    }
                  }}
                  style={({ pressed }) => [
                    styles.categoryTextCol,
                    onSelectCategory && pressed && styles.pressed,
                  ]}
                >
                  <AppText variant="titleMedium">{cat.name}</AppText>
                  <View style={styles.targetCountBadge}>
                    <AppText variant="labelSmall" color={botanical.muted}>
                      {cat.usageCount && cat.usageCount > cat.targetCount
                        ? `${cat.targetCount} target · ${cat.usageCount} total dipakai`
                        : `${cat.targetCount} target`}
                    </AppText>
                  </View>
                </Pressable>

                <View style={styles.actionButtonsCol}>
                  <Pressable
                    onPress={() => {
                      hapticSelection();
                      animateLayout();
                      startEdit(cat.id, cat.name);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={'Ubah kategori ' + cat.name}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={({ pressed }) => [styles.actionIconButton, pressed && styles.pressed]}
                  >
                    <Pencil size={16} color={botanical.petrol} />
                  </Pressable>
                  <Pressable
                    onPress={() => handleDelete(cat.id, cat.name, cat.targetCount)}
                    accessibilityRole="button"
                    accessibilityLabel={'Hapus kategori ' + cat.name}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={({ pressed }) => [styles.actionIconButton, pressed && styles.pressed]}
                  >
                    <Trash2 size={16} color={cat.targetCount > 0 ? botanical.ivoryLine : botanical.coral} />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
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
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.92 }],
  },
  addCategoryBox: {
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
  listTitle: {
    marginBottom: space[3],
    color: botanical.ink,
    fontFamily: botanicalFont.bold,
  },
  categoryList: {
    gap: space[2],
  },
  colorSwatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    marginRight: 10,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 22,
    paddingVertical: space[3],
    paddingHorizontal: space[4],
  },
  categoryTextCol: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 6,
  },
  targetCountBadge: {
    backgroundColor: botanical.tealSoft,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  actionButtonsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  actionIconButton: {
    width: 48,
    minHeight: 48,
    padding: space[2],
    alignItems: 'center',
    justifyContent: 'center',
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1.5,
    borderColor: botanical.teal,
    borderRadius: 20,
    paddingVertical: space[2],
    paddingHorizontal: space[3],
    gap: space[2],
  },
  editInput: {
    flex: 1,
    color: botanical.ink,
    fontSize: 14,
    minHeight: 48,
    fontFamily: botanicalFont.medium,
    paddingHorizontal: space[2],
    ...formInputCompact,
  },
  emptyCard: {
    padding: space[6],
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: botanical.ivoryCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
});
