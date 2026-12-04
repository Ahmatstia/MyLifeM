import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowUpRight, Lightbulb, Pin } from 'lucide-react-native';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { hapticSelection } from '@/shared/utils/haptics';
import { useNotes } from '../hooks/use-notes';

export const IdeaNotesWidget: React.FC = () => {
  const { notes = [] } = useNotes();
  const featuredNote = notes[0] ?? null;

  return (
    <Pressable
      onPress={() => {
        hapticSelection();
        router.push('/notes');
      }}
      accessibilityRole="button"
      accessibilityLabel={
        featuredNote
          ? `Catatan ide, ${notes.length} ide tersimpan. Terbaru: ${featuredNote.title}. Ketuk untuk membuka Catatan Ide.`
          : 'Catatan ide, belum ada ide tersimpan. Ketuk untuk mencatat ide baru.'
      }
      style={({ pressed }) => [styles.blob, pressed && styles.pressed]}
    >
      <View style={styles.blobHeader}>
        <View style={styles.headerLeft}>
          <Lightbulb size={16} color={botanical.petrol} strokeWidth={2.3} />
          <Text style={styles.blobTitle} numberOfLines={1}>
            Catatan ide
          </Text>
        </View>
        <ArrowUpRight size={15} color={botanical.petrol} strokeWidth={2.4} />
      </View>

      <View style={styles.metricRow}>
        <Text style={styles.metricNumber} numberOfLines={1} adjustsFontSizeToFit>
          {notes.length}
        </Text>
        <Text style={styles.metricUnit} numberOfLines={1}>
          {' ide'}
        </Text>
      </View>

      <View style={styles.previewRow}>
        {featuredNote?.isPinned ? (
          <Pin size={11} color={botanical.petrol} strokeWidth={2.5} />
        ) : null}
        <Text style={styles.previewText} numberOfLines={1}>
          {featuredNote ? featuredNote.title : 'Catat ide sebelum lupa'}
        </Text>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  blob: {
    flex: 1,
    minWidth: 0,
    minHeight: 126,
    backgroundColor: botanical.citron,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    justifyContent: 'space-between',
    gap: 6,
  },
  blobHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  blobTitle: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.ink,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'nowrap',
  },
  metricNumber: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 34,
    lineHeight: 38,
    color: botanical.petrol,
    letterSpacing: -0.7,
    fontVariant: ['tabular-nums'],
  },
  metricUnit: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.petrol,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  previewText: {
    flex: 1,
    fontFamily: botanicalFont.semibold,
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(18, 61, 74, 0.78)',
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.97 }],
  },
});
