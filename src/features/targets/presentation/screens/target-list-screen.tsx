import React, { useState } from 'react';
import { View, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Plus, Flag, Clock, CheckCircle2 } from 'lucide-react-native';
import { todayColors as c } from '@/theme/today';
import { fontFamily, radius, space } from '@/theme/tokens';
import {
  Screen,
  AppText,
  Banner,
  EmptyState,
  ProgressRing,
} from '@/shared/ui';
import { useTargets } from '../hooks/use-targets';
import { CategoryFilterChips } from '../components/category-filter-chips';
import { TargetCard } from '../components/target-card';
import { AddTargetModal } from '../components/add-target-modal';
import { useOpenAddFromParam } from '@/shared/hooks/use-open-add-from-param';

export const TargetListScreen: React.FC = () => {
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.5;

  const {
    targets,
    categories,
    selectedCategoryId,
    setSelectedCategoryId,
    isLoading,
    error,
    refresh,
    addTarget,
  } = useTargets();

  const [isModalVisible, setIsModalVisible] = useState(false);
  useOpenAddFromParam(() => router.push('/targets/new'));

  const totalTasks = targets.reduce((sum, target) => sum + target.totalTasks, 0);
  const completedTasks = targets.reduce((sum, target) => sum + target.completedTasks, 0);
  const totalEstimatedHours = targets.reduce(
    (sum, target) => sum + (target.totalEstimatedHours || 0),
    0
  );
  const activeTargetCount = targets.filter((t) => t.status === 'ACTIVE').length;
  const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <Screen
      scrollable
      insideTabs
      style={styles.screenBg}
      floatingAction={
        <Pressable
          onPress={() => router.push('/targets/new')}
          accessibilityRole="button"
          accessibilityLabel="Tambah Target Baru"
          style={({ pressed }) => [styles.fabSquare, pressed && styles.pressed]}
        >
          <Plus size={space[6]} color={c.card} />
        </Pressable>
      }
      overlay={
        <AddTargetModal
          visible={isModalVisible}
          categories={categories}
          onClose={() => setIsModalVisible(false)}
          onSubmit={addTarget}
        />
      }
    >
      {/* Editorial Header */}
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <AppText variant="labelSmall" style={styles.eyebrow}>
            PETA JALAN
          </AppText>
          <AppText variant="displayMedium" accessibilityRole="header" style={styles.heading}>
            Target hidup
          </AppText>
        </View>
        {targets.length > 0 && (
          <View style={styles.countBadge}>
            <AppText variant="labelSmall" tabularNums color={c.peachInk} style={{ fontFamily: fontFamily.semibold }}>
              {targets.length} target
            </AppText>
          </View>
        )}
      </View>

      <CategoryFilterChips
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={setSelectedCategoryId}
      />

      {error && (
        <Banner
          variant="error"
          message={error}
          actionText="Coba lagi"
          onActionPress={refresh}
          style={styles.notice}
        />
      )}

      {isLoading ? (
        <View style={styles.loading} accessibilityState={{ busy: true }}>
          <AppText variant="bodyMedium" color={c.muted}>Memuat target…</AppText>
          <View style={styles.placeholderLong} />
          <View style={styles.placeholderShort} />
        </View>
      ) : (
        !error && (
          <>
            {/* 2-Column Bento Summary */}
            {targets.length > 0 && (
              <View style={[styles.bentoGrid, largeText && styles.bentoStacked]}>
                <View style={styles.bentoTile}>
                  <View style={styles.bentoTop}>
                    <View style={[styles.bentoIcon, { backgroundColor: c.mint }]}>
                      <CheckCircle2 size={14} color={c.mintInk} />
                    </View>
                    <ProgressRing
                      value={progress}
                      total={100}
                      size={44}
                      strokeWidth={4}
                      label="Progres"
                    />
                  </View>
                  <AppText variant="labelSmall" color={c.muted}>
                    Progres tugas
                  </AppText>
                  <AppText variant="titleSmall" tabularNums style={styles.bentoValue}>
                    {totalTasks > 0 ? `${completedTasks}/${totalTasks} selesai` : 'Belum ada tugas'}
                  </AppText>
                </View>

                <View style={styles.bentoTile}>
                  <View style={styles.bentoTop}>
                    <View style={[styles.bentoIcon, { backgroundColor: c.peach }]}>
                      <Clock size={14} color={c.peachInk} />
                    </View>
                    <View style={styles.activePill}>
                      <AppText variant="labelSmall" tabularNums color={c.peachInk} style={{ fontFamily: fontFamily.semibold }}>
                        {activeTargetCount} aktif
                      </AppText>
                    </View>
                  </View>
                  <AppText variant="labelSmall" color={c.muted}>
                    Total investasi
                  </AppText>
                  <AppText variant="titleSmall" tabularNums style={styles.bentoValue}>
                    {totalEstimatedHours > 0 ? `± ${totalEstimatedHours} jam` : 'Fleksibel'}
                  </AppText>
                </View>
              </View>
            )}

            {targets.length === 0 ? (
              <EmptyState
                title={selectedCategoryId ? 'Belum ada target di kategori ini' : 'Belum ada target'}
                description="Buat satu target, lalu tambahkan tahap pertamanya."
                customIcon={<Flag size={space[6]} color={c.peachInk} />}
                actionTitle="Buat target"
                onActionPress={() => router.push('/targets/new')}
              />
            ) : (
              <View style={styles.trailListWrap}>
                {targets.map((target) => (
                  <TargetCard
                    key={target.id}
                    target={target}
                    onPress={() =>
                      router.push({
                        pathname: '/targets/[id]',
                        params: { id: target.id },
                      })
                    }
                  />
                ))}
              </View>
            )}
          </>
        )
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: { backgroundColor: c.paper },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    color: c.muted,
    letterSpacing: 0.9,
    fontFamily: fontFamily.semibold,
  },
  heading: { fontFamily: fontFamily.display, color: c.ink },
  countBadge: {
    backgroundColor: c.peach,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  notice: { marginBottom: space[2] },
  loading: { gap: space[3], paddingVertical: space[4] },
  placeholderLong: { width: '70%', height: space[3], borderRadius: radius.sm, backgroundColor: c.line },
  placeholderShort: { width: '45%', height: space[2], borderRadius: radius.sm, backgroundColor: c.line },
  bentoGrid: {
    flexDirection: 'row',
    gap: space[3],
  },
  bentoStacked: {
    flexDirection: 'column',
  },
  bentoTile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 20,
    padding: 14,
    gap: 4,
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  bentoIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activePill: {
    backgroundColor: c.peach,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  bentoValue: {
    fontFamily: fontFamily.display,
    color: c.ink,
  },
  trailListWrap: { gap: space[3] },
  fabSquare: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
  pressed: { opacity: 0.78 },
});
