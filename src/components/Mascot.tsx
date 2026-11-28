import { useId } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Circle, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { Tier } from '@/domain/types';

const INK = '#3A1500';
const DROP = '#6EC6FF';
const PUPIL: Record<Tier, [number, number]> = {
  good: [31, 36],
  worried: [29, 36],
  upset: [30, 39],
};

/** The clownfish mascot. Its mood follows the score tier. */
export function Mascot({ mood, width = 112 }: { mood: Tier; width?: number }) {
  const clipId = `body${useId().replace(/\W/g, '')}`;
  const [px, py] = PUPIL[mood];

  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Clownfish mascot">
      <Svg viewBox="0 0 120 80" width={width} height={(width * 80) / 120}>
        <Defs>
          <ClipPath id={clipId}>
            <Ellipse cx={58} cy={42} rx={40} ry={26} />
          </ClipPath>
        </Defs>
        <Path d="M94 42L116 22V62Z" fill="#FF7A1F" />
        <Path d="M38 18Q58 2 80 18Z" fill="#FF9A4D" />
        <Path d="M62 66q8 10 18 8q-2 -8 -8 -10z" fill="#FF9A4D" />
        <Ellipse cx={58} cy={42} rx={40} ry={26} fill="#FF7A1F" />
        <G clipPath={`url(#${clipId})`} fill="#FFFFFF">
          <Rect x={42} y={0} width={9} height={80} />
          <Rect x={65} y={0} width={9} height={80} />
          <Rect x={86} y={0} width={5} height={80} />
        </G>
        <Ellipse cx={58} cy={42} rx={40} ry={26} fill="none" stroke={INK} strokeWidth={2} />
        <Circle cx={31} cy={36} r={7} fill="#FFFFFF" stroke={INK} strokeWidth={1.5} />
        <Circle cx={px} cy={py} r={3.5} fill={INK} />

        {mood === 'good' && (
          <>
            <Path d="M17 47q6 8 13 0" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
            <Circle cx={35} cy={46} r={4} fill="#FF9AA8" opacity={0.75} />
          </>
        )}
        {mood === 'worried' && (
          <>
            <Path d="M18 50h12" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
            <Path d="M26 10q5 7 0 11q-5 -4 0 -11z" fill={DROP} />
          </>
        )}
        {mood === 'upset' && (
          <>
            <Path d="M17 54q6 -7 13 0" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
            <Path d="M24 25l12 5" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
            <Path d="M26 8q5 7 0 11q-5 -4 0 -11z" fill={DROP} />
            <Path d="M42 12q4 6 0 9q-4 -3 0 -9z" fill={DROP} />
          </>
        )}
      </Svg>
    </View>
  );
}
