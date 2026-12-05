import React from 'react';
import Svg, { Circle, Line, Rect } from 'react-native-svg';

interface MyLifeLogoProps {
  size?: number;
}

export const MyLifeLogo: React.FC<MyLifeLogoProps> = ({ size = 64 }) => (
  <Svg width={size} height={size} viewBox="0 0 512 512" accessible={false}>
    <Rect x="8" y="8" width="496" height="496" rx="118" fill="#3F3122" />
    <Line x1="138" y1="348" x2="138" y2="176" stroke="#FFFDF9" strokeWidth="52" strokeLinecap="round" />
    <Line x1="138" y1="176" x2="246" y2="306" stroke="#B3D6E0" strokeWidth="52" strokeLinecap="round" />
    <Line x1="246" y1="306" x2="374" y2="168" stroke="#E7AF8A" strokeWidth="52" strokeLinecap="round" />
    <Circle cx="372" cy="322" r="30" fill="#EAC272" />
  </Svg>
);
