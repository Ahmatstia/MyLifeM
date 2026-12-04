import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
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
 * Path SVG 10-kelopak bergelombang halus (scalloped botanical seal)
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

/**
 * Membangun kurva permukaan air sinusoidal dengan fase, amplitudo, dan kemiringan (slosh tilt).
 */
function buildDynamicWavePath(
  surfaceY: number,
  phase: number,
  amplitude: number,
  tiltPx: number,
  wavelength: number,
  harmonicBoost = 0
): string {
  const samples = 24;
  const parts: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = t * VIEW_SIZE;
    const tiltOffset = (t - 0.5) * 2 * tiltPx;
    const primary = Math.sin((x / wavelength) * Math.PI * 2 + phase) * amplitude;
    const secondary =
      harmonicBoost > 0
        ? Math.sin((x / (wavelength * 0.55)) * Math.PI * 2 - phase * 1.45) * harmonicBoost
        : 0;
    const y = surfaceY + tiltOffset + primary + secondary;
    parts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  parts.push(`L ${VIEW_SIZE} ${VIEW_SIZE + 20}`, `L 0 ${VIEW_SIZE + 20}`, 'Z');
  return parts.join(' ');
}

interface WaveFrame {
  phase1: number;
  phase2: number;
  ampBoost: number;
  tiltPx: number;
  bubbleTick: number;
  rippleRadius: number;
  rippleOpacity: number;
  rippleX: number;
  rippleY: number;
}

const INITIAL_FRAME: WaveFrame = {
  phase1: 0.4,
  phase2: 2.1,
  ampBoost: 0,
  tiltPx: 0,
  bubbleTick: 0,
  rippleRadius: 0,
  rippleOpacity: 0,
  rippleX: CENTER,
  rippleY: CENTER,
};

const BUBBLE_SEEDS = [
  { baseX: 98, r: 6.2, speed: 0.24, phase: 0.12, wobble: 6, opacity: 0.44 },
  { baseX: 202, r: 4.8, speed: 0.31, phase: 0.55, wobble: 5, opacity: 0.4 },
  { baseX: 142, r: 3.6, speed: 0.37, phase: 0.82, wobble: 4, opacity: 0.34 },
  { baseX: 174, r: 5.2, speed: 0.21, phase: 0.33, wobble: 6, opacity: 0.32 },
] as const;

/**
 * Wadah Fokus Botanical Pop dengan simulasi air interaktif:
 * - Dua lapis ombak Citron yang mengalir lembut terus-menerus
 * - Ketuk wadah untuk memicu riak & cipratan pegas (splash)
 * - Geser jari ke kiri/kanan pada wadah untuk menggoyangkan permukaan air (slosh)
 * - Gelembung mikro naik perlahan di dalam cairan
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
  const [frame, setFrame] = useState<WaveFrame>(INITIAL_FRAME);

  // Fisika pegas interaktif (hanya diakses di effect & event handler)
  const physicsRef = useRef({
    phase1: INITIAL_FRAME.phase1,
    phase2: INITIAL_FRAME.phase2,
    ampBoost: 0,
    ampVel: 0,
    tilt: 0,
    tiltVel: 0,
    bubbleTick: 0,
    rippleProgress: 1,
    rippleX: CENTER,
    rippleY: CENTER,
    lastTouchX: 0,
    isRunning,
  });

  useEffect(() => {
    physicsRef.current.isRunning = isRunning;
  }, [isRunning]);

  // Animasi napas lembut pada halo lingkaran Teal saat fokus berjalan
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

  // Loop animasi ombak air + fisika pegas slosh (~36-40fps agar ringan & mulus di semua perangkat)
  useEffect(() => {
    if (reducedMotion) return;

    let rafId = 0;
    let lastTime = Date.now();
    let lastCommit = 0;

    const tick = () => {
      const now = Date.now();
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;

      const p = physicsRef.current;
      const speedMul = p.isRunning ? 1.0 : 0.45;

      // Gerakan ombak kontinyu berlawanan arah (depan & belakang)
      p.phase1 = (p.phase1 + dt * 2.15 * speedMul) % (Math.PI * 2);
      p.phase2 = (p.phase2 - dt * 1.35 * speedMul + Math.PI * 2) % (Math.PI * 2);
      p.bubbleTick = (p.bubbleTick + dt * speedMul) % 1000;

      // Redaman pegas untuk kemiringan air (slosh)
      const springK = 26;
      const damping = 3.4;
      const tiltAcc = -springK * p.tilt - damping * p.tiltVel;
      p.tiltVel += tiltAcc * dt;
      p.tilt += p.tiltVel * dt;
      if (Math.abs(p.tilt) < 0.05 && Math.abs(p.tiltVel) < 0.05) {
        p.tilt = 0;
        p.tiltVel = 0;
      }

      // Redaman pegas untuk lonjakan amplitudo saat disentuh (splash)
      const ampAcc = -18 * p.ampBoost - 4.2 * p.ampVel;
      p.ampVel += ampAcc * dt;
      p.ampBoost = Math.max(0, p.ampBoost + p.ampVel * dt);
      if (p.ampBoost < 0.05 && Math.abs(p.ampVel) < 0.05) {
        p.ampBoost = 0;
        p.ampVel = 0;
      }

      // Riak lingkaran menyebar saat disentuh
      if (p.rippleProgress < 1) {
        p.rippleProgress = Math.min(1, p.rippleProgress + dt * 1.9);
      }

      if (now - lastCommit >= 26) {
        lastCommit = now;
        setFrame({
          phase1: p.phase1,
          phase2: p.phase2,
          ampBoost: p.ampBoost,
          tiltPx: Math.max(-28, Math.min(28, p.tilt)),
          bubbleTick: p.bubbleTick,
          rippleRadius: p.rippleProgress < 1 ? 8 + p.rippleProgress * 56 : 0,
          rippleOpacity: p.rippleProgress < 1 ? (1 - p.rippleProgress) * 0.45 : 0,
          rippleX: p.rippleX,
          rippleY: p.rippleY,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  const handleTouchStart = (e: GestureResponderEvent) => {
    if (reducedMotion) return;
    const { locationX, locationY } = e.nativeEvent;
    const svgX = Math.max(40, Math.min(260, (locationX / Math.max(1, size)) * VIEW_SIZE));
    const svgY = Math.max(40, Math.min(260, (locationY / Math.max(1, size)) * VIEW_SIZE));

    const p = physicsRef.current;
    p.lastTouchX = locationX;
    // Cipratan lembut & dorongan miring sesuai sisi kiri/kanan yang diketuk
    const sideDir = svgX < CENTER ? -1 : 1;
    p.ampVel += 42;
    p.ampBoost = Math.min(11, p.ampBoost + 4.5);
    p.tiltVel += sideDir * 72;
    p.rippleX = svgX;
    p.rippleY = svgY;
    p.rippleProgress = 0;

    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch {
      // Haptics opsional
    }
  };

  const handleTouchMove = (e: GestureResponderEvent) => {
    if (reducedMotion) return;
    const { locationX } = e.nativeEvent;
    const p = physicsRef.current;
    const dx = locationX - p.lastTouchX;
    p.lastTouchX = locationX;
    if (Math.abs(dx) > 0.5) {
      p.tiltVel = Math.max(-180, Math.min(180, p.tiltVel + dx * 4.2));
      p.ampBoost = Math.min(12, p.ampBoost + Math.min(2.2, Math.abs(dx) * 0.12));
    }
  };

  const haloScale = breathAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.985, 1.035],
  });

  // Pemetaan fraksi (0..1) ke koordinat Y permukaan cairan dalam wadah
  const clamped = Math.max(
    0.06,
    Math.min(0.84, Number.isFinite(liquidFraction) ? liquidFraction : 0.62)
  );
  const topBound = 56;
  const bottomBound = 264;
  const surfaceY = bottomBound - clamped * (bottomBound - topBound);

  const baseAmp = isRunning ? 6.5 : 4.2;
  const frontAmp = baseAmp + frame.ampBoost;
  const backAmp = baseAmp * 0.8 + frame.ampBoost * 0.65;

  const backWavePath = buildDynamicWavePath(
    surfaceY - 3,
    frame.phase2,
    backAmp,
    -frame.tiltPx * 0.55,
    240,
    frame.ampBoost * 0.25
  );
  const frontWavePath = buildDynamicWavePath(
    surfaceY,
    frame.phase1,
    frontAmp,
    frame.tiltPx,
    210,
    frame.ampBoost * 0.35
  );

  // Kontras teks otomatis mengikuti posisi permukaan air
  const digitsOnCitron = surfaceY < 156;
  const subOnCitron = surfaceY < 194;
  const showBubbles = surfaceY < 224;

  const haloOuterSize = Math.round(size * 1.56);
  const haloInnerSize = Math.round(size * 1.2);
  const digitSize = formattedTime.length > 5 ? 50 : 60;
  const liquidDepth = Math.max(24, bottomBound - surfaceY);

  return (
    <View
      style={[styles.stage, { width: size, height: size }]}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={handleTouchStart}
      onResponderMove={handleTouchMove}
      accessible
      accessibilityLabel={`${statusLabel}, ${formattedTime} ${subLabel}. Ketuk atau geser untuk menggerakkan air.`}
    >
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

      {/* Wadah 10-kelopak + Cairan Citron 2-Lapis Interaktif */}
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

          {/* Cairan Citron 2-lapis terklip di dalam kelopak */}
          <G clipPath="url(#focusVesselClip)">
            {/* Lapisan ombak belakang (kedalaman air lembut) */}
            <Path d={backWavePath} fill="#C6D04A" opacity={0.55} />

            {/* Lapisan ombak depan utama (Citron cerah) */}
            <Path d={frontWavePath} fill={botanical.citron} />

            {/* Gelembung mikro naik lembut di dalam cairan */}
            {showBubbles
              ? BUBBLE_SEEDS.map((b, idx) => {
                  const prog = (frame.bubbleTick * b.speed + b.phase) % 1;
                  const cy = bottomBound - prog * Math.max(18, liquidDepth - 14);
                  const cx = b.baseX + Math.sin(prog * Math.PI * 2 + idx) * b.wobble;
                  const fade = prog < 0.15 ? prog / 0.15 : prog > 0.8 ? (1 - prog) / 0.2 : 1;
                  return (
                    <Circle
                      key={idx}
                      cx={cx}
                      cy={cy}
                      r={b.r}
                      fill="rgba(246, 239, 223, 0.52)"
                      opacity={b.opacity * fade}
                    />
                  );
                })
              : null}

            {/* Riak sentuhan interaktif */}
            {frame.rippleOpacity > 0.01 ? (
              <Circle
                cx={frame.rippleX}
                cy={Math.max(surfaceY + 6, frame.rippleY)}
                r={frame.rippleRadius}
                fill="none"
                stroke={botanical.ivory}
                strokeWidth={2}
                opacity={frame.rippleOpacity}
              />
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
