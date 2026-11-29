import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { todayColors as c } from '@/theme/today';
import { space } from '@/theme/tokens';

const ticks = Array.from({ length: 12 }, (_, idx) => {
  const angle = idx * 30;
  const major = idx % 3 === 0;
  return (
    <Line
      key={idx}
      x1={60}
      y1={major ? 14 : 16}
      x2={60}
      y2={major ? 22 : 20}
      transform={`rotate(${angle} 60 60)`}
      stroke={major ? c.muted : c.line}
      strokeWidth={major ? 2.4 : 1.6}
      strokeLinecap="round"
    />
  );
});

/** Clean studio radial dial for compact focus previews. */
export function MinuteDial({ minutes, size = space[12] }: { minutes?: number; size?: number }) {
  const known = minutes != null && Number.isFinite(minutes) && minutes >= 0;
  const fraction = known && minutes > 0 ? Math.min(1, (minutes % 60 || 60) / 60) : 0;
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - fraction);

  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      pointerEvents="none"
    >
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Circle cx={60} cy={60} r={55} fill={c.paper} stroke={c.line} strokeWidth={2} />
        <Circle
          cx={60}
          cy={60}
          r={radius}
          fill="none"
          stroke={c.line}
          strokeWidth={6}
        />
        {fraction > 0 && (
          <Circle
            cx={60}
            cy={60}
            r={radius}
            fill="none"
            stroke={c.ink}
            strokeWidth={6}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            transform="rotate(-90 60 60)"
          />
        )}
        {ticks}
        <Circle cx={60} cy={60} r={6} fill={c.gold} stroke={c.ink} strokeWidth={2} />
      </Svg>
    </View>
  );
}
