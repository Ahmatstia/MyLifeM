import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  ArrowRight,
  ArrowUp,
  Lightbulb,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { AppBottomSheet, Banner, Button, FormScreenHeader, Screen } from '@/shared/ui';
import { formInputBase } from '@/shared/ui/form-control-styles';
import { backOrHome } from '@/shared/utils/back-or-home';
import { radius, space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { animateLayout } from '@/shared/ui/motion';
import { hapticSuccess } from '@/shared/utils/haptics';
import { useCategories } from '@/features/categories/presentation/hooks/use-categories';
import { CategoryManagerModal } from '@/features/categories/presentation/components/category-manager-modal';
import { getCategoryTone, NEUTRAL_CATEGORY_TONE } from '@/features/categories/domain/category-palette';
import {
  filterIdeaNotes,
  type IdeaNoteEntity,
  type NoteCategory,
} from '../../domain/note.entity';
import { useNotes } from '../hooks/use-notes';

type NoteFilter = 'ALL' | 'PINNED' | 'UNCATEGORIZED' | string;

const LEGACY_CATEGORY_STYLE: Record<NoteCategory, { label: string; bg: string; text: string }> = {
  IDEA: { label: 'Ide', bg: botanical.citron, text: botanical.petrol },
  WORK: { label: 'Karya', bg: botanical.peach, text: botanical.petrol },
  LEARNING: { label: 'Belajar', bg: botanical.tealSoft, text: botanical.petrol },
  GENERAL: { label: 'Umum', bg: NEUTRAL_CATEGORY_TONE.bg, text: NEUTRAL_CATEGORY_TONE.ink },
};

function formatNoteDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const NotesScreen: React.FC = () => {
  const { notes, error, refresh, addNote, editNote, togglePin, removeNote } = useNotes();
  const { categories = [] } = useCategories();

  const [quickIdea, setQuickIdea] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchVisible, setSearchVisible] = useState(false);
  const [activeFilter, setActiveFilter] = useState<NoteFilter>('ALL');
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  // Editor sheet states
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<IdeaNoteEntity | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftCategoryId, setDraftCategoryId] = useState<string | null>(null);
  const [draftPinned, setDraftPinned] = useState(false);
  const [editorBusy, setEditorBusy] = useState(false);
  const [editorError, setEditorError] = useState('');

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const validCategoryIds = new Set(categories.map((c) => c.id));
  const pinnedCount = notes.filter((n) => n.isPinned).length;
  const visibleNotes = filterIdeaNotes(notes, searchQuery, activeFilter, validCategoryIds);

  useEffect(() => {
    if (activeFilter === 'PINNED' && pinnedCount === 0) {
      setActiveFilter('ALL');
      return;
    }
    if (
      activeFilter !== 'ALL' &&
      activeFilter !== 'PINNED' &&
      activeFilter !== 'UNCATEGORIZED' &&
      !categories.some((c) => c.id === activeFilter)
    ) {
      setActiveFilter('ALL');
    }
  }, [activeFilter, pinnedCount, categories]);

  const resolveNoteBadge = (note: IdeaNoteEntity): { label: string; bg: string; text: string } => {
    if (note.categoryId && categoryMap.has(note.categoryId)) {
      const name = categoryMap.get(note.categoryId)!;
      const tone = getCategoryTone(name);
      return { label: name, bg: tone.bg, text: tone.ink };
    }
    return LEGACY_CATEGORY_STYLE[note.category] ?? LEGACY_CATEGORY_STYLE.GENERAL;
  };

  const handleQuickCapture = async () => {
    const trimmed = quickIdea.trim();
    if (!trimmed || quickBusy) return;
    setQuickBusy(true);
    const activeMasterCategoryId =
      activeFilter !== 'ALL' &&
      activeFilter !== 'PINNED' &&
      activeFilter !== 'UNCATEGORIZED' &&
      validCategoryIds.has(activeFilter)
        ? activeFilter
        : null;
    const ok = await addNote({
      body: trimmed,
      category: 'GENERAL',
      categoryId: activeMasterCategoryId,
      isPinned: activeFilter === 'PINNED',
    });
    setQuickBusy(false);
    if (ok) setQuickIdea('');
  };

  const openNewEditor = () => {
    setEditingNote(null);
    setDraftTitle('');
    setDraftBody('');
    const activeMasterCategoryId =
      activeFilter !== 'ALL' &&
      activeFilter !== 'PINNED' &&
      activeFilter !== 'UNCATEGORIZED' &&
      validCategoryIds.has(activeFilter)
        ? activeFilter
        : null;
    setDraftCategoryId(activeMasterCategoryId);
    setDraftPinned(activeFilter === 'PINNED');
    setEditorError('');
    setEditorOpen(true);
  };

  const openEditEditor = (note: IdeaNoteEntity) => {
    setEditingNote(note);
    setDraftTitle(note.title);
    setDraftBody(note.body);
    setDraftCategoryId(
      note.categoryId && validCategoryIds.has(note.categoryId) ? note.categoryId : null
    );
    setDraftPinned(note.isPinned);
    setEditorError('');
    setEditorOpen(true);
  };

  const handleSaveEditor = async () => {
    if (editorBusy) return;
    if (!draftTitle.trim() && !draftBody.trim()) {
      setEditorError('Tuliskan judul atau isi ide terlebih dahulu.');
      return;
    }
    setEditorBusy(true);
    setEditorError('');
    const payload = {
      title: draftTitle.trim(),
      body: draftBody.trim() || draftTitle.trim(),
      category: draftCategoryId ? ('GENERAL' as const) : (editingNote?.category ?? ('GENERAL' as const)),
      categoryId: draftCategoryId,
      isPinned: draftPinned,
    };
    const ok = editingNote
      ? await editNote(editingNote.id, payload)
      : await addNote(payload);
    setEditorBusy(false);
    if (ok) {
      hapticSuccess();
      animateLayout();
      setEditorOpen(false);
    } else {
      setEditorError('Catatan ide belum tersimpan. Coba lagi.');
    }
  };

  const handleDeleteNote = (note: IdeaNoteEntity) => {
    Alert.alert('Hapus catatan ide?', `Hapus "${note.title}" secara permanen?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void removeNote(note.id).then((ok) => {
            if (ok) {
              animateLayout();
              setEditorOpen(false);
            }
          });
        },
      },
    ]);
  };

  const handleConvertToTask = (note: IdeaNoteEntity) => {
    setEditorOpen(false);
    const notesText = note.body !== note.title ? note.body : '';
    router.push({
      pathname: '/tasks/new',
      params: {
        prefillTitle: note.title,
        ...(notesText ? { prefillNotes: notesText } : {}),
      },
    });
  };

  return (
    <Screen
      scrollable
      style={styles.screenBg}
      overlay={
        <>
        <AppBottomSheet
          visible={editorOpen}
          onClose={() => {
            if (!editorBusy) setEditorOpen(false);
          }}
          title={editingNote ? 'Catatan ide' : 'Tulis ide baru'}
          subtitle="Simpan dulu di sini, lalu ubah jadi tugas kapan pun kamu siap."
          footer={
            <View style={styles.sheetFooter}>
              {editingNote ? (
                <Pressable
                  onPress={() => handleDeleteNote(editingNote)}
                  disabled={editorBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus catatan ide"
                  style={({ pressed }) => [styles.deleteIconBtn, pressed && styles.pressed]}
                >
                  <Trash2 size={18} color={botanical.ivory} strokeWidth={2.3} />
                </Pressable>
              ) : null}
              <Button
                title={editorBusy ? 'Menyimpan…' : editingNote ? 'Simpan perubahan' : 'Simpan ide'}
                variant="accent"
                disabled={editorBusy}
                onPress={() => void handleSaveEditor()}
                style={styles.sheetSaveBtn}
              />
            </View>
          }
        >
          <View style={styles.editorBody}>
            {editorError ? <Banner variant="error" message={editorError} /> : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Judul (opsional)</Text>
              <TextInput
                accessibilityLabel="Judul catatan ide"
                value={draftTitle}
                onChangeText={(val) => {
                  setDraftTitle(val);
                  if (editorError) setEditorError('');
                }}
                placeholder="Ringkasan singkat idemu"
                placeholderTextColor={botanical.muted}
                editable={!editorBusy}
                style={[formInputBase, styles.titleInput]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Isi ide</Text>
              <TextInput
                accessibilityLabel="Isi catatan ide"
                value={draftBody}
                onChangeText={(val) => {
                  setDraftBody(val);
                  if (editorError) setEditorError('');
                }}
                placeholder="Tulis detail ide, inspirasi, tautan, atau poin penting di sini…"
                placeholderTextColor={botanical.muted}
                multiline
                editable={!editorBusy}
                style={[formInputBase, styles.bodyInput]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.fieldHeaderRow}>
                <Text style={styles.fieldLabel}>Kategori</Text>
                <Pressable
                  onPress={() => setCategoryModalOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Kelola kategori"
                  style={({ pressed }) => [styles.manageCatPill, pressed && styles.pressed]}
                >
                  <Text style={styles.manageCatPillText}>+ Kelola</Text>
                </Pressable>
              </View>
              <View style={styles.catGrid}>
                <Pressable
                  onPress={() => setDraftCategoryId(null)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: draftCategoryId === null }}
                  style={({ pressed }) => [
                    styles.catChip,
                    draftCategoryId === null && styles.catChipSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      draftCategoryId === null && styles.catChipTextSelected,
                    ]}
                  >
                    Umum
                  </Text>
                </Pressable>
                {categories.map((cat) => {
                  const selected = draftCategoryId === cat.id;
                  const tone = getCategoryTone(cat.name);
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setDraftCategoryId(cat.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.catChip,
                        selected && { backgroundColor: tone.bg, borderColor: tone.border },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          selected && { color: tone.ink, fontFamily: botanicalFont.extrabold },
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.editorQuickRow}>
              <Pressable
                onPress={() => setDraftPinned((prev) => !prev)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: draftPinned }}
                style={({ pressed }) => [
                  styles.pinTogglePill,
                  draftPinned && styles.pinTogglePillActive,
                  pressed && styles.pressed,
                ]}
              >
                <Pin
                  size={14}
                  color={draftPinned ? botanical.citron : botanical.petrol}
                  strokeWidth={2.4}
                />
                <Text
                  style={[
                    styles.pinToggleText,
                    draftPinned && styles.pinToggleTextActive,
                  ]}
                >
                  {draftPinned ? 'Disematkan di atas' : 'Sematkan'}
                </Text>
              </Pressable>

              {editingNote ? (
                <Pressable
                  onPress={() => {
                    const effectiveTitle = draftTitle.trim() || editingNote.title;
                    const effectiveBody = draftBody.trim() || editingNote.body;
                    handleConvertToTask({
                      ...editingNote,
                      title: effectiveTitle,
                      body: effectiveBody,
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Jadikan tugas"
                  style={({ pressed }) => [styles.convertPill, pressed && styles.pressed]}
                >
                  <Text style={styles.convertPillText}>Jadikan tugas</Text>
                  <ArrowRight size={14} color={botanical.petrol} strokeWidth={2.5} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </AppBottomSheet>

        <CategoryManagerModal
          visible={categoryModalOpen}
          onClose={() => setCategoryModalOpen(false)}
          onSelectCategory={(catId) => {
            setDraftCategoryId(catId);
            setCategoryModalOpen(false);
          }}
        />
        </>
      }
    >
      {/* Header */}
      <FormScreenHeader
        title="Catatan Ide"
        onBack={backOrHome}
        rightAction={
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => {
                setSearchVisible((v) => !v);
                if (searchVisible) setSearchQuery('');
              }}
              accessibilityRole="button"
              accessibilityLabel="Cari catatan ide"
              style={({ pressed }) => [styles.iconCircleBtn, pressed && styles.pressed]}
            >
              {searchVisible ? (
                <X size={18} color={botanical.ink} strokeWidth={2.4} />
              ) : (
                <Search size={18} color={botanical.ink} strokeWidth={2.4} />
              )}
            </Pressable>
            <Pressable
              onPress={openNewEditor}
              accessibilityRole="button"
              accessibilityLabel="Tulis ide baru"
              style={({ pressed }) => [styles.addCircleBtn, pressed && styles.pressed]}
            >
              <Plus size={20} color={botanical.ivory} strokeWidth={2.6} />
            </Pressable>
          </View>
        }
      />

      <Text style={styles.headerSub}>
        {notes.length > 0
          ? `${notes.length} ide tersimpan lokal${pinnedCount > 0 ? ` · ${pinnedCount} disematkan` : ''}`
          : 'Tangkap ide yang muncul tiba-tiba sebelum hilang.'}
      </Text>

      {/* Kolom Pencarian (jika dibuka) */}
      {searchVisible ? (
        <View style={styles.searchBox}>
          <Search size={16} color={botanical.muted} />
          <TextInput
            accessibilityLabel="Cari ide"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Cari judul atau isi ide…"
            placeholderTextColor={botanical.muted}
            style={styles.searchInput}
            autoFocus
          />
          {searchQuery ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Bersihkan pencarian"
              hitSlop={8}
            >
              <X size={16} color={botanical.muted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Quick Capture Bar — 1 ketuk langsung simpan */}
      <View style={styles.quickCaptureBar}>
        <View style={styles.quickCaptureIcon}>
          <Lightbulb size={17} color={botanical.petrol} strokeWidth={2.4} />
        </View>
        <TextInput
          accessibilityLabel="Tangkap ide cepat"
          value={quickIdea}
          onChangeText={setQuickIdea}
          placeholder="Tulis ide cepat sebelum lupa…"
          placeholderTextColor={botanical.muted}
          returnKeyType="done"
          onSubmitEditing={() => void handleQuickCapture()}
          editable={!quickBusy}
          style={styles.quickCaptureInput}
        />
        <Pressable
          onPress={() => void handleQuickCapture()}
          disabled={quickBusy || !quickIdea.trim()}
          accessibilityRole="button"
          accessibilityLabel="Simpan ide cepat"
          style={({ pressed }) => [
            styles.quickSendBtn,
            !quickIdea.trim() && styles.quickSendBtnDisabled,
            pressed && styles.pressed,
          ]}
        >
          <ArrowUp size={18} color={botanical.citron} strokeWidth={2.7} />
        </Pressable>
      </View>

      {/* Filter Pills */}
      <View style={styles.filterWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { key: 'ALL', label: `Semua (${notes.length})` },
              ...(pinnedCount > 0
                ? [{ key: 'PINNED', label: `Disematkan (${pinnedCount})` }]
                : []),
              ...categories.map((c) => ({ key: c.id, label: c.name })),
              { key: 'UNCATEGORIZED', label: 'Umum' },
            ] as { key: NoteFilter; label: string }[]
          ).map((pill) => {
            const active = activeFilter === pill.key;
            return (
              <Pressable
                key={pill.key}
                onPress={() => setActiveFilter(pill.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.filterPill,
                  active && styles.filterPillActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {pill.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {error ? (
        <Banner variant="error" message={error} actionText="Muat ulang" onActionPress={refresh} />
      ) : null}

      {/* Daftar Catatan Ide */}
      {visibleNotes.length === 0 ? (
        <View style={styles.emptyBox}>
          <View style={styles.emptyBadge}>
            <Lightbulb size={26} color={botanical.petrol} strokeWidth={2.2} />
          </View>
          <Text style={styles.emptyTitle}>
            {searchQuery.trim()
              ? 'Ide tidak ditemukan'
              : activeFilter === 'ALL'
                ? 'Brankas idemu masih kosong'
                : 'Belum ada ide di kategori ini'}
          </Text>
          <Text style={styles.emptySub}>
            {searchQuery.trim()
              ? 'Coba kata kunci lain atau bersihkan pencarian.'
              : 'Gunakan kolom cepat di atas untuk mencatat satu kalimat ide kapan pun terlintas.'}
          </Text>
        </View>
      ) : (
        <View style={styles.notesList}>
          {visibleNotes.map((note) => {
            const catMeta = resolveNoteBadge(note);
            const showBodyPreview = note.body.trim() !== note.title.trim();
            return (
              <Pressable
                key={note.id}
                onPress={() => openEditEditor(note)}
                accessibilityRole="button"
                accessibilityLabel={`Buka catatan ide ${note.title}`}
                style={({ pressed }) => [
                  styles.noteCard,
                  note.isPinned && styles.noteCardPinned,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.noteTopRow}>
                  <View style={styles.noteBadgesLeft}>
                    <View style={[styles.catBadge, { backgroundColor: catMeta.bg }]}>
                      <Text style={[styles.catBadgeText, { color: catMeta.text }]}>
                        {catMeta.label}
                      </Text>
                    </View>
                    {note.isPinned ? (
                      <View style={styles.pinnedTag}>
                        <Pin size={10} color={botanical.citron} strokeWidth={2.6} />
                        <Text style={styles.pinnedTagText}>Disematkan</Text>
                      </View>
                    ) : null}
                  </View>

                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      void togglePin(note.id);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      note.isPinned ? `Lepas sematan ${note.title}` : `Sematkan ${note.title}`
                    }
                    hitSlop={10}
                    style={({ pressed }) => [styles.pinBtn, pressed && styles.pressed]}
                  >
                    <Pin
                      size={15}
                      color={note.isPinned ? botanical.tealInk : botanical.muted}
                      strokeWidth={2.3}
                    />
                  </Pressable>
                </View>

                <Text style={styles.noteTitle} numberOfLines={2}>
                  {note.title}
                </Text>

                {showBodyPreview ? (
                  <Text style={styles.noteBodyPreview} numberOfLines={3}>
                    {note.body}
                  </Text>
                ) : null}

                <View style={styles.noteFooterRow}>
                  <Text style={styles.noteDate}>{formatNoteDate(note.updatedAt)}</Text>

                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      handleConvertToTask(note);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Jadikan ${note.title} sebagai tugas`}
                    hitSlop={6}
                    style={({ pressed }) => [styles.cardConvertPill, pressed && styles.pressed]}
                  >
                    <Text style={styles.cardConvertText}>Jadikan tugas</Text>
                    <ArrowRight size={12} color={botanical.petrol} strokeWidth={2.5} />
                  </Pressable>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: botanical.ivory,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.965 }],
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
    marginTop: -4,
  },

  // Search Box
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1.2,
    borderColor: botanical.teal,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    color: botanical.ink,
    paddingVertical: 8,
  },

  // Quick Capture Bar
  quickCaptureBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: botanical.ivorySand,
    borderRadius: radius.pill,
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 6,
  },
  quickCaptureIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCaptureInput: {
    flex: 1,
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    color: botanical.ink,
    paddingVertical: 6,
  },
  quickSendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickSendBtnDisabled: {
    opacity: 0.42,
  },

  // Filter Pills
  filterWrap: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    height: 38,
    paddingHorizontal: 15,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  filterPillText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 17,
    color: botanical.ink,
  },
  filterPillTextActive: {
    fontFamily: botanicalFont.extrabold,
    color: botanical.citron,
  },

  // Empty State
  emptyBox: {
    alignItems: 'center',
    gap: 10,
    backgroundColor: botanical.ivoryCard,
    borderRadius: 28,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#C4BA9F',
    paddingHorizontal: 22,
    paddingVertical: 32,
  },
  emptyBadge: {
    width: 58,
    height: 58,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomRightRadius: 22,
    borderBottomLeftRadius: 8,
    backgroundColor: botanical.citron,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 19,
    lineHeight: 24,
    color: botanical.ink,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 19,
    color: botanical.muted,
    textAlign: 'center',
  },

  // Note Cards
  notesList: {
    gap: 12,
  },
  noteCard: {
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    borderRadius: 24,
    padding: 16,
    gap: 8,
  },
  noteCardPinned: {
    borderColor: botanical.teal,
    borderWidth: 1.5,
  },
  noteTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  noteBadgesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  catBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  catBadgeText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 11,
    lineHeight: 15,
  },
  pinnedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: botanical.petrol,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  pinnedTagText: {
    fontFamily: botanicalFont.bold,
    fontSize: 10,
    lineHeight: 14,
    color: botanical.citron,
  },
  pinBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: botanical.ivory,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 18,
    lineHeight: 23,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  noteBodyPreview: {
    fontFamily: botanicalFont.medium,
    fontSize: 14,
    lineHeight: 20,
    color: botanical.muted,
  },
  noteFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: botanical.ivoryLine,
  },
  noteDate: {
    fontFamily: botanicalFont.semibold,
    fontSize: 11,
    lineHeight: 15,
    color: botanical.muted,
    fontVariant: ['tabular-nums'],
  },
  cardConvertPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: botanical.tealSoft,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  cardConvertText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.petrol,
  },

  // Editor Sheet
  editorBody: {
    gap: space[3],
  },
  fieldGroup: {
    gap: 6,
  },
  fieldHeaderRow: {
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
    fontSize: 12,
    color: botanical.petrol,
  },
  fieldLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 17,
    color: botanical.muted,
  },
  titleInput: {
    fontFamily: botanicalFont.displayBold,
    fontSize: 16,
  },
  bodyInput: {
    minHeight: 136,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    flex: 1,
    minWidth: 74,
    minHeight: 40,
    borderRadius: radius.pill,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  catChipSelected: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  catChipText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 17,
    color: botanical.ink,
  },
  catChipTextSelected: {
    fontFamily: botanicalFont.extrabold,
    color: botanical.citron,
  },
  editorQuickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  pinTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radius.pill,
  },
  pinTogglePillActive: {
    backgroundColor: botanical.petrol,
    borderColor: botanical.petrol,
  },
  pinToggleText: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    color: botanical.petrol,
  },
  pinToggleTextActive: {
    color: botanical.citron,
  },
  convertPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: botanical.tealSoft,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
  },
  convertPillText: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 13,
    color: botanical.petrol,
  },
  sheetFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deleteIconBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: botanical.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSaveBtn: {
    flex: 1,
  },
});
