import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';
import { botanical, botanicalFont } from './botanical-tokens';

export interface KelopakProgresProps {
  completed: number;
  total: number;
  size?: number;
  mini?: boolean;
  onPress?: () => void;
}

function buildSlenderPetalPath(rx: number, len: number): string {
  const w1 = rx;
  const w2 = rx * 1.05;
  const y1 = -len * 0.30;
  const y2 = -len * 0.96;
  return `M 0 0 C ${-w1} ${y1}, ${-w2} ${y2}, 0 ${-len} C ${w2} ${y2}, ${w1} ${y1}, 0 0 Z`;
}

function getPetalSpec(count: number): {
  mode: 'ellipse' | 'path';
  rx: number;
  ry: number;
  cy: number;
  len: number;
} {
  if (count <= 1) return { mode: 'ellipse', rx: 24, ry: 28, cy: -20, len: 48 };
  if (count === 2) return { mode: 'ellipse', rx: 23, ry: 27, cy: -21, len: 48 };
  if (count === 3) return { mode: 'ellipse', rx: 21.5, ry: 26.5, cy: -21, len: 49 };
  if (count === 4) return { mode: 'ellipse', rx: 17.5, ry: 26, cy: -22, len: 49 };
  if (count === 5) return { mode: 'path', rx: 14, ry: 26, cy: -24, len: 51 };
  if (count === 6) return { mode: 'path', rx: 12, ry: 26, cy: -24, len: 51 };
  return { mode: 'path', rx: 10.5, ry: 26, cy: -24, len: 51 };
}

/**
 * Kelopak Progres — komponen khas MyLife Botanical Pop.
 * Setiap langkah kecil = satu kelopak. Selesai satu = satu kelopak terisi Citron.
 */
export function KelopakProgres({
  completed,
  total,
  size = 114,
  mini = false,
  onPress,
}: KelopakProgresProps) {
  const safeTotal = Math.max(0, total);
  const safeCompleted = Math.min(Math.max(0, completed), safeTotal);
  const petalCount = safeTotal === 0 ? 3 : Math.min(safeTotal, 8);
  const filledCount =
    safeTotal === 0
      ? 0
      : safeTotal <= 8
        ? safeCompleted
        : Math.round((safeCompleted / safeTotal) * petalCount);
  const allDone = safeTotal > 0 && safeCompleted >= safeTotal;

  const spec = getPetalSpec(petalCount);
  const slenderPath = spec.mode === 'path' ? buildSlenderPetalPath(spec.rx, spec.len) : '';
  const strokeWidth = mini ? 4.2 : 2.6;
  const hubRadius = mini ? 15 : 18.5;
  const stepAngle = 360 / petalCount;

  // Render kelopak kosong dahulu lalu kelopak terisi agar tepi Citron tampil bersih
  const indices = Array.from({ length: petalCount }, (_, i) => i);
  const orderedIndices = [
    ...indices.filter((i) => i >= filledCount),
    ...indices.filter((i) => i < filledCount),
  ];

  const svg = (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <G transform="translate(60, 62)">
        {orderedIndices.map((idx) => {
          const filled = idx < filledCount;
          const angle = idx * stepAngle;
          const fill = filled ? botanical.citron : botanical.white;
          return (
            <G key={idx} transform={`rotate(${angle})`}>
              {spec.mode === 'ellipse' ? (
                <Ellipse
                  cx={0}
                  cy={spec.cy}
                  rx={spec.rx}
                  ry={spec.ry}
                  fill={fill}
                  stroke={botanical.petrol}
                  strokeWidth={strokeWidth}
                />
              ) : (
                <Path
                  d={slenderPath}
                  fill={fill}
                  stroke={botanical.petrol}
                  strokeWidth={strokeWidth}
                  strokeLinejoin="round"
                />
              )}
            </G>
          );
        })}

        {/* Pusat bunga Petrol */}
        <Circle cx={0} cy={0} r={hubRadius} fill={botanical.petrol} />

        {!mini && allDone ? (
          <Path
            d="M -8 0.5 L -2.5 6 L 8.5 -5.5"
            fill="none"
            stroke={botanical.citron}
            strokeWidth={4.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : !mini ? (
          <SvgText
            x={0}
            y={5}
            fill={botanical.ivory}
            fontSize={safeTotal >= 10 ? 12 : 14}
            fontWeight="800"
            fontFamily={botanicalFont.displayExtraBold}
            textAnchor="middle"
          >
            {`${safeCompleted}/${safeTotal}`}
          </SvgText>
        ) : null}
      </G>
    </Svg>
  );

  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={`Progres langkah kecil ${safeCompleted} dari ${safeTotal} selesai`}
        style={styles.center}
      >
        {svg}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Progres langkah kecil ${safeCompleted} dari ${safeTotal} selesai. Ketuk untuk lompat ke daftar langkah.`}
      hitSlop={6}
      style={({ pressed }) => [styles.center, pressed && styles.pressed]}
    >
      {svg}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
});
