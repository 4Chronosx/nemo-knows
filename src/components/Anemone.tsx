import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import type { HealthState } from '@/domain/home-health';
import type { Tier } from '@/domain/types';
import { colors } from '@/theme/colors';

import { Mascot } from './Mascot';

/** What the home looks like with no scans yet: not a health reading, so not one of the three. */
export type AnemoneState = HealthState | 'unknown';

interface Look {
  /** How tall the tentacles stand, and how far they lean. Less of both reads as drooping. */
  length: number;
  bend: number;
  body: string;
  tip: string;
  opacity: number;
  mood: Tier;
  label: string;
}

// Retinted from the dark mockup for the light palette, using only theme colours.
const LOOKS: Record<AnemoneState, Look> = {
  healthy: {
    length: 64,
    bend: 10,
    body: colors.sea,
    tip: colors.orange,
    opacity: 1,
    mood: 'good',
    label: 'Nemo guarding his anemone home. The anemone is bright and healthy.',
  },
  worried: {
    length: 54,
    bend: 14,
    body: colors.mute,
    tip: colors.concern.moderate.fg,
    opacity: 1,
    mood: 'worried',
    label: 'Nemo guarding his anemone home. The anemone is a little faded and Nemo looks worried.',
  },
  bleaching: {
    length: 44,
    bend: 18,
    body: colors.line,
    tip: colors.card,
    opacity: 1,
    mood: 'upset',
    label: 'Nemo guarding his anemone home. The anemone is pale and bleaching and Nemo looks upset.',
  },
  unknown: {
    length: 60,
    bend: 10,
    body: colors.sea,
    tip: colors.line,
    opacity: 0.55,
    mood: 'good',
    label: 'Nemo guarding his anemone home. There are no scans yet, so its health is not known.',
  },
};

// The art is drawn on a 300 by 180 canvas.
const WIDTH = 300;
const HEIGHT = 180;
const TENTACLES = 18;
// Where the tentacles meet the rocks. They start a little lower, hidden behind the rocks.
const BASE = 160;
const ROOT = 178;

/** The fish sits among the tentacles: this is its box on the canvas. */
const FISH = { x: 80, y: 56, width: 114 };

function tentacles({ length, bend, body, tip }: Look) {
  return Array.from({ length: TENTACLES }, (_, i) => {
    const x = 40 + i * 13.5;
    const lean = (i - 8.5) * 5.5 * 1.2;
    const sway = (i % 2 ? 1 : -1) * bend;
    const tipX = x + lean;
    const tipY = BASE - length;
    return (
      <G key={i}>
        <Path
          d={`M${x} ${ROOT}L${x} ${BASE}Q${x + sway} ${BASE - length * 0.6} ${tipX} ${tipY}`}
          fill="none"
          stroke={body}
          strokeWidth={7}
          strokeLinecap="round"
        />
        <Circle cx={tipX} cy={tipY} r={4.5} fill={tip} />
      </G>
    );
  });
}

/**
 * Nemo guarding his anemone. How the anemone looks follows the home health: bright when
 * healthy, faded and shorter when worried, pale and drooping when bleaching.
 */
export function Anemone({ state }: { state: AnemoneState }) {
  const look = LOOKS[state];
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const scale = width / WIDTH;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={look.label}
      onLayout={onLayout}
      style={s.scene}>
      <Svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width="100%" height="100%">
        <G opacity={look.opacity}>{tentacles(look)}</G>
        <Path d="M20 180Q150 142 280 180Z" fill={colors.mute} />
        <Path d="M20 180Q150 156 280 180Z" fill={colors.ink} />
      </Svg>
      {width > 0 && (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[s.fish, { left: FISH.x * scale, top: FISH.y * scale }]}>
          <Mascot mood={look.mood} width={FISH.width * scale} />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  scene: {
    width: '100%',
    aspectRatio: WIDTH / HEIGHT,
    backgroundColor: colors.soft,
    borderRadius: 16,
    overflow: 'hidden',
  },
  fish: { position: 'absolute' },
});
