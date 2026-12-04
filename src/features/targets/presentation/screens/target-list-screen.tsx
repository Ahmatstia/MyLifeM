import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { Plus, Flag } from 'lucide-react-native';
import { radius, space } from '@/theme/tokens';
import {
  Screen,
  AppText,
  Banner,
  EmptyState,
} from '@/shared/ui';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { useTargets } from '../hooks/use-targets';
import { CategoryFilterChips } from '../components/category-filter-chips';
import { TargetCard } from '../components/target-card';
import { AddTargetModal } from '../components/add-target-modal';
import { useOpenAddFromParam } from '@/shared/hooks/use-open-add-from-param';

const BENTO_RING_SIZE = 56;
const BENTO_RING_STROKE = 6;
const BENTO_RING_RADIUS = (BENTO_RING_SIZE - BENTO_RING_STROKE) / 2;
const BENTO_RING_CIRCUMFERENCE = 2 * Math.PI * BENTO_RING_RADIUS;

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
  const totalEstimatedHours = Math.round(
    targets.reduce((sum, target) => sum + (target.totalEstimatedHours || 0), 0) * 10
  ) / 10;

  const activeTargets = targets.filter((t) => t.status === 'ACTIVE');
  const otherTargets = targets.filter((t) => t.status !== 'ACTIVE');
  const activeTargetCount = activeTargets.length;
  const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const dashOffset = BENTO_RING_CIRCUMFERENCE * (1 - progress / 100);

  const headerSubtitle =
    targets.length === 0
      ? 'Mulai dari satu target bermakna'
      : `${activeTargetCount} target berjalan, ${
          totalTasks > 0 ? `${completedTasks}/${totalTasks} tugas` : 'belum ada tugas'
        }`;

  return (
    <Screen
      scrollable
      insideTabs
      style={styles.screenBg}
      overlay={
        <AddTargetModal
          visible={isModalVisible}
          categories={categories}
          onClose={() => setIsModalVisible(false)}
          onSubmit={addTarget}
        />
      }
    >
      {/* Header Botanical Pop */}
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text accessibilityRole="header" style={styles.heading}>
            Target hidup
          </Text>
          <Text style={styles.headerSubtitle}>{headerSubtitle}</Text>
        </View>

        <Pressable
          onPress={() => router.push('/targets/new')}
          accessibilityRole="button"
          accessibilityLabel="Tambah Target Baru"
          style={({ pressed }) => [styles.headerAddBtn, pressed && styles.pressed]}
        >
          <Plus size={22} color={botanical.ivory} strokeWidth={2.5} />
        </Pressable>
      </View>

      {/* Filter Kategori */}
      <CategoryFilterChips
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={setSelectedCategoryId}
      />

      {error ? (
        <Banner
          variant="error"
          message={error}
          actionText="Coba lagi"
          onActionPress={refresh}
          style={styles.notice}
        />
      ) : null}

      {isLoading ? (
        <View style={styles.loading} accessibilityState={{ busy: true }}>
          <AppText variant="bodyMedium" color={botanical.muted}>
            Memuat target…
          </AppText>
          <View style={styles.placeholderLong} />
          <View style={styles.placeholderShort} />
        </View>
      ) : (
        !error && (
          <>
            {/* 2-Column Botanical Bento Summary */}
            {targets.length > 0 ? (
              <View style={[styles.bentoGrid, largeText && styles.bentoStacked]}>
                {/* Kartu Kiri: Citron — Progres tugas */}
                <View style={styles.bentoCitron}>
                  <View style={styles.bentoRingRow}>
                    <View style={styles.bentoRingWrap}>
                      <Svg width={BENTO_RING_SIZE} height={BENTO_RING_SIZE}>
                        <Circle
                          cx={BENTO_RING_SIZE / 2}
                          cy={BENTO_RING_SIZE / 2}
                          r={BENTO_RING_RADIUS}
                          stroke="rgba(18, 61, 74, 0.16)"
                          strokeWidth={BENTO_RING_STROKE}
                          fill="none"
                        />
                        {progress > 0 ? (
                          <Circle
                            cx={BENTO_RING_SIZE / 2}
                            cy={BENTO_RING_SIZE / 2}
                            r={BENTO_RING_RADIUS}
                            stroke={botanical.petrol}
                            strokeWidth={BENTO_RING_STROKE}
                            strokeDasharray={`${BENTO_RING_CIRCUMFERENCE} ${BENTO_RING_CIRCUMFERENCE}`}
                            strokeDashoffset={dashOffset}
                            strokeLinecap="round"
                            fill="none"
                            rotation={-90}
                            origin={`${BENTO_RING_SIZE / 2}, ${BENTO_RING_SIZE / 2}`}
                          />
                        ) : (
                          <Circle
                            cx={BENTO_RING_SIZE / 2}
                            cy={BENTO_RING_STROKE / 2}
                            r={3.2}
                            fill={botanical.petrol}
                          />
                        )}
                      </Svg>
                      <View style={styles.bentoRingCenter} pointerEvents="none">
                        <Text style={styles.bentoRingValue}>{`${progress}%`}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.bentoCitronCopy}>
                    <Text style={styles.bentoCitronTitle}>Progres tugas</Text>
                    <Text style={styles.bentoCitronSub} numberOfLines={1}>
                      {totalTasks > 0 ? `${completedTasks}/${totalTasks} selesai` : 'Belum ada tugas'}
                    </Text>
                  </View>
                </View>

                {/* Kartu Kanan: Peach — Total investasi */}
                <View style={styles.bentoPeach}>
                  <View style={styles.bentoPeachTop}>
                    <Text style={styles.bentoPeachLabel}>Total investasi</Text>
                    <Text style={styles.bentoPeachValue} numberOfLines={1}>
                      {totalEstimatedHours > 0 ? `${totalEstimatedHours} jam` : 'Fleksibel'}
                    </Text>
                  </View>

                  <View style={styles.activeBadgePill}>
                    <Text style={styles.activeBadgeText}>{`${activeTargetCount} aktif`}</Text>
                  </View>
                </View>
              </View>
            ) : null}

            {targets.length === 0 ? (
              <EmptyState
                title={selectedCategoryId ? 'Belum ada target di kategori ini' : 'Belum ada target'}
                description="Buat satu target, lalu tambahkan tahap pertamanya."
                customIcon={<Flag size={space[6]} color={botanical.peachInk} />}
                actionTitle="Buat target"
                onActionPress={() => router.push('/targets/new')}
              />
            ) : (
              <View style={styles.sectionsWrap}>
                {activeTargets.length > 0 ? (
                  <View style={styles.sectionBlock}>
                    <Text accessibilityRole="header" style={styles.sectionTitle}>
                      Target berjalan
                    </Text>
                    <View style={styles.trailListWrap}>
                      {activeTargets.map((target) => (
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
                  </View>
                ) : null}

                {otherTargets.length > 0 ? (
                  <View style={styles.sectionBlock}>
                    <Text accessibilityRole="header" style={styles.sectionTitle}>
                      {activeTargets.length > 0 ? 'Selesai & lainnya' : 'Daftar target'}
                    </Text>
                    <View style={styles.trailListWrap}>
                      {otherTargets.map((target) => (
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
                  </View>
                ) : null}

                {/* Tombol Dashed Tambah Target Baru */}
                <Pressable
                  onPress={() => router.push('/targets/new')}
                  accessibilityRole="button"
                  accessibilityLabel="Tambah target baru"
                  style={({ pressed }) => [styles.addDashedBtn, pressed && styles.pressed]}
                >
                  <Plus size={16} color={botanical.petrol} strokeWidth={2.6} />
                  <Text style={styles.addDashedText}>Tambah target baru</Text>
                </Pressable>
              </View>
            )}
          </>
        )
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  screenBg: {
    backgroundColor: botanical.ivory,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  heading: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 34,
    lineHeight: 38,
    color: botanical.ink,
    letterSpacing: -0.8,
  },
  headerSubtitle: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.muted,
  },
  headerAddBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: botanical.petrol,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: {
    marginBottom: space[2],
  },
  loading: {
    gap: space[3],
    paddingVertical: space[4],
  },
  placeholderLong: {
    width: '70%',
    height: space[3],
    borderRadius: radius.sm,
    backgroundColor: botanical.ivoryLine,
  },
  placeholderShort: {
    width: '45%',
    height: space[2],
    borderRadius: radius.sm,
    backgroundColor: botanical.ivoryLine,
  },

  // 2-Column Botanical Bento
  bentoGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  bentoStacked: {
    flexDirection: 'column',
  },
  bentoCitron: {
    flex: 1,
    minWidth: 0,
    minHeight: 146,
    backgroundColor: botanical.citron,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomLeftRadius: 10,
    padding: 16,
    justifyContent: 'space-between',
    gap: 12,
  },
  bentoRingRow: {
    alignItems: 'flex-end',
  },
  bentoRingWrap: {
    width: BENTO_RING_SIZE,
    height: BENTO_RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoRingCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoRingValue: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.petrol,
    fontVariant: ['tabular-nums'],
  },
  bentoCitronCopy: {
    gap: 2,
  },
  bentoCitronTitle: {
    fontFamily: botanicalFont.extrabold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.petrol,
  },
  bentoCitronSub: {
    fontFamily: botanicalFont.medium,
    fontSize: 13,
    lineHeight: 17,
    color: 'rgba(18, 61, 74, 0.78)',
  },
  bentoPeach: {
    flex: 1,
    minWidth: 0,
    minHeight: 146,
    backgroundColor: botanical.peach,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 10,
    padding: 16,
    justifyContent: 'space-between',
    gap: 12,
  },
  bentoPeachTop: {
    gap: 4,
  },
  bentoPeachLabel: {
    fontFamily: botanicalFont.bold,
    fontSize: 13,
    lineHeight: 18,
    color: botanical.petrol,
  },
  bentoPeachValue: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 28,
    lineHeight: 33,
    color: botanical.petrol,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  activeBadgePill: {
    alignSelf: 'flex-start',
    backgroundColor: botanical.petrol,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  activeBadgeText: {
    fontFamily: botanicalFont.bold,
    fontSize: 12,
    lineHeight: 16,
    color: botanical.ivory,
    fontVariant: ['tabular-nums'],
  },

  // Sections & Dashed Add CTA
  sectionsWrap: {
    gap: 16,
  },
  sectionBlock: {
    gap: 12,
  },
  sectionTitle: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 20,
    lineHeight: 24,
    color: botanical.ink,
    letterSpacing: -0.3,
  },
  trailListWrap: {
    gap: 14,
  },
  addDashedBtn: {
    minHeight: 54,
    borderRadius: 26,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: botanical.teal,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  addDashedText: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.petrol,
  },
  pressed: {
    opacity: 0.8,
  },
});
