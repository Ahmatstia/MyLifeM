import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line } from 'react-native-svg';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';

export interface FocusHeroDialProps {
  size?: number;
  /** Rasio busur Citron 0..1 */
  ratio: number;
  /** Angka/waktu besar di tengah, misal "25" atau "24:31" */
  mainLabel: string;
  /** Keterangan kecil di bawah angka, misal "menit" atau "fokus" */
  subLabel: string;
  compactText?: boolean;
}

/**
 * Dial Fokus bergaya Botanical Pop untuk kartu panggung Petrol Hari Ini:
 * 12 garis skala halus di tepi luar + cincin lintasan transparan + busur progres Citron.
 */
export function FocusHeroDial({
  size = 96,
  ratio,
  mainLabel,
  subLabel,
  compactText = false,
}: FocusHeroDialProps) {
  const clamped = Math.max(0.06, Math.min(1, Number.isFinite(ratio) ? ratio : 0.42));
  const r = 36;
  const circumference = 2 * Math.PI * r;
  const strokeDashoffset = circumference * (1 - clamped);

  return (
    <View style={[styles.container, { width: size, height: size }]} accessible={false}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* 12 garis skala jam */}
        <G>
          {Array.from({ length: 12 }, (_, idx) => {
            const rad = ((idx * 30 - 90) * Math.PI) / 180;
            const inner = 42.5;
            const outer = 47.5;
            return (
              <Line
                key={idx}
                x1={50 + Math.cos(rad) * inner}
                y1={50 + Math.sin(rad) * inner}
                x2={50 + Math.cos(rad) * outer}
                y2={50 + Math.sin(rad) * outer}
                stroke="rgba(246, 239, 223, 0.34)"
                strokeWidth={2}
                strokeLinecap="round"
              />
            );
          })}
        </G>

        {/* Lintasan cincin lembut */}
        <Circle
          cx={50}
          cy={50}
          r={r}
          fill="none"
          stroke="rgba(246, 239, 223, 0.16)"
          strokeWidth={7.5}
        />

        {/* Busur progres Citron dari jam 12 searah jarum jam */}
        <G transform="rotate(-90 50 50)">
          <Circle
            cx={50}
            cy={50}
            r={r}
            fill="none"
            stroke={botanical.citron}
            strokeWidth={7.5}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
          />
        </G>
      </Svg>

      <View style={styles.centerOverlay} pointerEvents="none">
        <Text
          style={[styles.mainText, compactText && styles.mainTextCompact]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {mainLabel}
        </Text>
        <Text style={styles.subText} numberOfLines={1}>
          {subLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  mainText: {
    fontFamily: botanicalFont.displayExtraBold,
    fontSize: 24,
    lineHeight: 26,
    color: botanical.ivory,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  mainTextCompact: {
    fontSize: 18,
    lineHeight: 21,
  },
  subText: {
    fontFamily: botanicalFont.medium,
    fontSize: 11,
    lineHeight: 14,
    color: 'rgba(246, 239, 223, 0.82)',
  },
});
