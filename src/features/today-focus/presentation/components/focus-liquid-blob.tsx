import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';

export interface FocusLiquidBlobProps {
  size?: number;
  /** Fraksi tinggi cairan Citron (0 = kosong di bawah, 1 = penuh di atas). */
  liquidFraction: number;
  /** Label status di ruang gelap bagian atas, misal "Fokus berjalan". */
  statusLabel: string;
  /** Waktu utama besar, misal "26:40". */
  formattedTime: string;
  /** Keterangan kecil di bawah angka, misal "tersisa" atau "berjalan". */
  subLabel: string;
  isRunning: boolean;
}

const VIEW_SIZE = 300;
const CENTER = 150;
const BASE_R = 122;
const AMP = 11.5;
const LOBES = 10;

/**
 * Menghasilkan path SVG 10-kelopak bergelombang halus (scalloped botanical seal)
 * berpusat di (150, 150) dalam viewBox 300x300.
 */
function buildScallopedPath(): string {
  const steps = 120;
  const cmds: string[] = [];
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2 - Math.PI / 2;
    const r = BASE_R + AMP * Math.cos(LOBES * (theta + Math.PI / 2));
    const x = CENTER + r * Math.cos(theta);
    const y = CENTER + r * Math.sin(theta);
    cmds.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  cmds.push('Z');
  return cmds.join(' ');
}

const VESSEL_PATH = buildScallopedPath();

function buildWaveFillPath(surfaceY: number): string {
  // Gelombang sinus lembut selebar 600px (2 periode) agar bisa bergeser halus
  const a = 7.5;
  return [
    `M 0 ${surfaceY.toFixed(1)}`,
    `Q 75 ${(surfaceY - a).toFixed(1)} 150 ${surfaceY.toFixed(1)}`,
    `T 300 ${surfaceY.toFixed(1)}`,
    `T 450 ${surfaceY.toFixed(1)}`,
    `T 600 ${surfaceY.toFixed(1)}`,
    `L 600 ${VIEW_SIZE + 20}`,
    `L 0 ${VIEW_SIZE + 20}`,
    'Z',
  ].join(' ');
}

/**
 * Wadah Fokus Botanical Pop:
 * - Halo lingkaran Teal konsentris berlapis di belakang
 * - Bentuk wadah 10-kelopak halus dengan isi cairan Citron bergelombang
 * - Gelembung mikro lembut & tipografi kontras adaptif
 */
export function FocusLiquidBlob({
  size = 282,
  liquidFraction,
  statusLabel,
  formattedTime,
  subLabel,
  isRunning,
}: FocusLiquidBlobProps) {
  const reducedMotion = useReducedMotion();
  const [breathAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!isRunning || reducedMotion) {
      breathAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathAnim, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breathAnim, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isRunning, reducedMotion, breathAnim]);

  const haloScale = breathAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.985, 1.035],
  });

  // Pemetaan fraksi (0..1) ke koordinat Y permukaan cairan dalam wadah (batas dalam ~y=52..y=266)
  // Saat 0.59 (misal 26:40 dari 45:00), permukaan duduk manis di ~y=118 (tepat di bawah "Fokus berjalan" & di atas "26:40")
  const clamped = Math.max(0.06, Math.min(0.84, Number.isFinite(liquidFraction) ? liquidFraction : 0.62));
  const topBound = 56;
  const bottomBound = 264;
  const surfaceY = bottomBound - clamped * (bottomBound - topBound);
  const wavePath = buildWaveFillPath(surfaceY);

  // Kontras teks otomatis: angka di tengah (y ~ 155) memakai Petrol gelap saat tertutup cairan Citron,
  // dan beralih ke Ivory terang saat cairan menyusut melewati tengah.
  const digitsOnCitron = surfaceY < 156;
  const subOnCitron = surfaceY < 194;
  const showBubbles = surfaceY < 215;

  const haloOuterSize = Math.round(size * 1.56);
  const haloInnerSize = Math.round(size * 1.2);
  const digitSize = formattedTime.length > 5 ? 50 : 60;

  return (
    <View style={[styles.stage, { width: size, height: size }]}>
      {/* Halo konsentris lembut di belakang wadah */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.haloOuter,
          {
            width: haloOuterSize,
            height: haloOuterSize,
            borderRadius: haloOuterSize / 2,
            transform: [{ scale: haloScale }],
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.haloInner,
          {
            width: haloInnerSize,
            height: haloInnerSize,
            borderRadius: haloInnerSize / 2,
            transform: [{ scale: haloScale }],
          },
        ]}
      />

      {/* Wadah 10-kelopak + Cairan Citron bergelombang */}
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={styles.svgLayer}
      >
        <Svg width={size} height={size} viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}>
          <Defs>
            <ClipPath id="focusVesselClip">
              <Path d={VESSEL_PATH} />
            </ClipPath>
          </Defs>

          {/* Latar atas wadah (ruang teal-gelap transparan) */}
          <Path d={VESSEL_PATH} fill="rgba(246, 239, 223, 0.13)" />

          {/* Cairan Citron terklip di dalam kelopak */}
          <G clipPath="url(#focusVesselClip)">
            <Path d={wavePath} fill={botanical.citron} />
            {showBubbles ? (
              <>
                <Circle
                  cx={102}
                  cy={Math.max(surfaceY + 58, 178)}
                  r={6.5}
                  fill="rgba(246, 239, 223, 0.45)"
                />
                <Circle
                  cx={202}
                  cy={Math.max(surfaceY + 74, 198)}
                  r={5}
                  fill="rgba(246, 239, 223, 0.4)"
                />
                <Circle
                  cx={134}
                  cy={Math.max(surfaceY + 96, 228)}
                  r={3.5}
                  fill="rgba(246, 239, 223, 0.34)"
                />
              </>
            ) : null}
          </G>

          {/* Garis tepi halus mengelilingi kelopak */}
          <Path
            d={VESSEL_PATH}
            fill="none"
            stroke="rgba(246, 239, 223, 0.28)"
            strokeWidth={1.6}
          />
        </Svg>
      </View>

      {/* Tipografi Terpusat di Dalam Wadah */}
      <View style={styles.overlay} pointerEvents="none">
        <Text style={styles.statusText} numberOfLines={1}>
          {statusLabel}
        </Text>

        <Text
          style={[
            styles.digitsText,
            { fontSize: digitSize, lineHeight: Math.round(digitSize * 1.08) },
            !digitsOnCitron && styles.textOnDark,
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formattedTime}
        </Text>

        <Text
          style={[styles.subText, !subOnCitron && styles.textOnDarkMuted]}
          numberOfLines={1}
        >
          {subLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  haloOuter: {
    position: 'absolute',
    backgroundColor: 'rgba(30, 138, 140, 0.14)',
  },
  haloInner: {
    position: 'absolute',
    backgroundColor: 'rgba(30, 138, 140, 0.24)',
  },
  svgLayer: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
  },
  statusText: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.ivory,
    marginBottom: 22,
  },
  digitsText: {
    fontFamily: botanicalFont.displayExtraBold,
    color: botanical.petrol,
    letterSpacing: -1.6,
    fontVariant: ['tabular-nums'],
  },
  subText: {
    fontFamily: botanicalFont.bold,
    fontSize: 14,
    lineHeight: 18,
    color: botanical.petrol,
    marginTop: 4,
  },
  textOnDark: {
    color: botanical.ivory,
  },
  textOnDarkMuted: {
    color: 'rgba(246, 239, 223, 0.84)',
  },
});
