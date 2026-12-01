import type { ReactNode } from 'react';
import { type ColorValue, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Concern, RatedIngredient, Tier } from '@/domain/types';
import { colors } from '@/theme/colors';

import { GuardTag } from './GuardAlert';
import { Mascot } from './Mascot';

export const DISCLAIMER =
  'Nemo-Knows gives an educational estimate. Research on some ingredients is still developing, and effects depend on concentration and local conditions. Ratings show how much concern the science currently raises, not a ban or a final verdict.';

const CONCERN_LABEL: Record<Concern, string> = {
  high: 'High concern',
  moderate: 'Moderate',
  low: 'Low concern',
};

const TIER_CONCERN: Record<Tier, Concern> = { good: 'low', worried: 'moderate', upset: 'high' };

export function Banner() {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[s.banner, { paddingTop: top + 14 }]}>
      <Mascot mood="good" width={54} />
      <View style={s.bannerText}>
        <Text style={s.bannerTitle}>Nemo-Knows</Text>
        <Text style={s.bannerSub}>Your label-reading fish friend</Text>
      </View>
    </View>
  );
}

/** Mascot with a speech bubble. */
export function Hero({ mood, children }: { mood: Tier; children: ReactNode }) {
  return (
    <View style={s.hero}>
      <Mascot mood={mood} />
      <View style={s.bubble}>
        <Text style={s.bubbleText}>{children}</Text>
      </View>
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={s.card}>{children}</View>;
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** Greyed out and not tappable, e.g. for a feature that isn't built yet. */
  disabled?: boolean;
}

export function PrimaryButton({ label, onPress, disabled = false }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.primary, pressed && s.pressed, disabled && s.disabled]}>
      <Text style={s.primaryText}>{label}</Text>
    </Pressable>
  );
}

export function ChipButton({
  label,
  onPress,
  disabled = false,
  selected,
}: ButtonProps & {
  /** For a choice among several chips: true for the current one. Leave unset for a plain button. */
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, ...(selected !== undefined && { selected }) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.chip,
        selected && s.chipSelected,
        pressed && s.pressed,
        disabled && s.disabled,
      ]}>
      <Text style={[s.chipText, selected && s.chipSelectedText]}>{label}</Text>
    </Pressable>
  );
}

/** One "what to look for" tip. */
export function TipRow({ children }: { children: string }) {
  return (
    <View style={s.tip}>
      <Text style={s.tipBullet}>•</Text>
      <Text style={s.tipText}>{children}</Text>
    </View>
  );
}

/** Full-width button that shows or hides a section. */
export function ExpanderButton({
  label,
  expanded,
  onPress,
}: {
  label: string;
  expanded: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={({ pressed }) => [s.expander, pressed && s.pressed]}>
      <Text style={s.expanderText}>{label}</Text>
      <Text style={s.expanderText}>{expanded ? '▲' : '▼'}</Text>
    </Pressable>
  );
}

export function ScoreRing({
  score,
  tier,
  pending = false,
  size = 76,
}: {
  score: number | null;
  tier: Tier | null;
  /** True while ingredients are still being looked up and the score isn't final. */
  pending?: boolean;
  /** Width and height in points. The default suits the result screen; lists use a smaller one. */
  size?: number;
}) {
  const color = tier && !pending ? colors.concern[TIER_CONCERN[tier]].fg : colors.mute;
  const label = pending
    ? 'Calculating score'
    : score === null
      ? 'No score'
      : `Score ${score} out of 100`;
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        s.ring,
        { borderColor: color, width: size, height: size, borderRadius: size / 2 },
      ]}>
      <Text style={[s.ringText, { color, fontSize: Math.round(size * 0.34) }]}>
        {pending ? '…' : score === null ? '–' : score}
      </Text>
    </View>
  );
}

export function ConcernPill({ concern }: { concern: Concern }) {
  const { fg, bg } = colors.concern[concern];
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[s.pillText, { color: fg }]}>{CONCERN_LABEL[concern]}</Text>
    </View>
  );
}

export function IngredientRow({
  item,
  guarded = false,
}: {
  item: RatedIngredient;
  /** True when the ingredient is on the person's guard list. Shows a tag and changes nothing else. */
  guarded?: boolean;
}) {
  const { ingredient, kind } = item;
  return (
    <View style={s.ingredient}>
      <Text style={s.ingredientName}>{ingredient.name}</Text>
      <View style={s.meta}>
        {guarded && <GuardTag />}
        <View style={[s.tag, kind === 'active' && s.tagActive]}>
          <Text style={[s.tagText, kind === 'active' && s.tagActiveText]}>
            {kind === 'active' ? 'ACTIVE' : 'INACTIVE'}
          </Text>
        </View>
        <ConcernPill concern={ingredient.concern} />
        {ingredient.estimated && (
          <View style={s.tag}>
            <Text style={s.tagText}>LIMITED DATA</Text>
          </View>
        )}
      </View>
      <Text style={s.detail}>
        <Text style={s.bold}>Purpose: </Text>
        {ingredient.purpose}
      </Text>
      <Text style={s.detail}>
        <Text style={s.bold}>Why it matters: </Text>
        {ingredient.note}
      </Text>
    </View>
  );
}

export type PendingStatus =
  | 'checking'
  | 'offline'
  | 'rate_limited'
  | 'not_found'
  | 'failed'
  | 'skipped';

const PENDING_MESSAGE: Record<PendingStatus, string> = {
  checking: 'Checking…',
  offline: 'Needs a connection to check this one.',
  rate_limited: 'I’ve looked up a lot for now. Try again in a little while.',
  not_found: 'I couldn’t rate this one.',
  failed: 'I couldn’t check this one right now.',
  skipped: 'Not checked, because this list is long.',
};

/** An ingredient the on-device database doesn't know, while it's looked up or if it can't be. */
export function PendingRow({ name, status }: { name: string; status: PendingStatus }) {
  return (
    <View
      style={s.ingredient}
      accessibilityLiveRegion={status === 'checking' ? 'none' : 'polite'}>
      <Text style={s.ingredientName}>{name}</Text>
      <Text style={s.detail}>{PENDING_MESSAGE[status]}</Text>
    </View>
  );
}

export function Disclaimer() {
  return <Text style={s.disclaimer}>{DISCLAIMER}</Text>;
}

/** Credit the Open Database License asks for when a product came from Open Beauty Facts. */
export function Attribution() {
  return (
    <Text style={s.disclaimer}>
      Contains data from{' '}
      <Text
        accessibilityRole="link"
        style={s.link}
        onPress={() => void Linking.openURL('https://world.openbeautyfacts.org')}>
        Open Beauty Facts
      </Text>
      , available under the Open Database License.
    </Text>
  );
}

export type TabIconName = 'scan' | 'history' | 'life' | 'home' | 'me';

/** Line icons for the tab bar. They take the tab's tint, so the active and inactive colours apply. */
export function TabIcon({ name, color }: { name: TabIconName; color: ColorValue }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {name === 'scan' && (
        <>
          <Path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
          <Path d="M4 12h16" />
        </>
      )}
      {name === 'history' && (
        <>
          <Circle cx={12} cy={12} r={8} />
          <Path d="M12 8v4l3 2" />
        </>
      )}
      {name === 'life' && (
        // A fish: body, tail and eye.
        <>
          <Path d="M3 12c2.5-4.5 8.5-6 13-2.5l5-3v11l-5-3C11.5 18 5.5 16.5 3 12z" />
          <Circle cx={8} cy={11.5} r={0.6} />
        </>
      )}
      {name === 'home' && (
        // A branching coral on a base.
        <Path d="M12 20v-9M12 15l-5-5V6M12 13l4-4V5M5 20h14" />
      )}
      {name === 'me' && (
        // A shield, for the guard list.
        <Path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" />
      )}
    </Svg>
  );
}

const s = StyleSheet.create({
  banner: {
    backgroundColor: colors.sea,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 16,
    paddingBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerText: { flex: 1 },
  bannerTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  bannerSub: { color: '#FFFFFF', fontSize: 13, opacity: 0.92 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  bubble: {
    flex: 1,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 2,
    borderRadius: 18,
    padding: 12,
  },
  bubbleText: { color: colors.ink, fontSize: 15, fontWeight: '700', lineHeight: 21 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 2,
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
  },
  primary: {
    backgroundColor: colors.orange,
    borderBottomColor: colors.orangeEdge,
    borderBottomWidth: 4,
    borderRadius: 999,
    minHeight: 52,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: colors.orangeInk, fontSize: 16, fontWeight: '800' },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.soft,
    borderColor: colors.line,
    borderWidth: 2,
    borderRadius: 999,
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  chipText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  chipSelected: { backgroundColor: colors.sea, borderColor: colors.sea },
  chipSelectedText: { color: '#FFFFFF' },
  tip: { flexDirection: 'row', gap: 8, marginTop: 6 },
  tipBullet: { color: colors.orangeEdge, fontSize: 15, lineHeight: 21, fontWeight: '800' },
  tipText: { flex: 1, color: colors.ink, fontSize: 15, lineHeight: 21 },
  expander: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 4,
  },
  expanderText: { color: colors.sea, fontSize: 16, fontWeight: '800' },  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.45 },
  link: { color: colors.sea, textDecorationLine: 'underline' },
  ring: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: { fontSize: 26, fontWeight: '800' },
  pill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  pillText: { fontSize: 12, fontWeight: '800' },
  ingredient: { borderTopColor: colors.line, borderTopWidth: 1, paddingVertical: 12 },
  ingredientName: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginVertical: 6 },
  tag: { borderColor: colors.line, borderWidth: 2, borderRadius: 999, paddingHorizontal: 8 },
  tagText: { color: colors.mute, fontSize: 11, fontWeight: '700' },
  tagActive: { backgroundColor: colors.orange, borderColor: colors.orange },
  tagActiveText: { color: colors.orangeInk },
  detail: { color: colors.mute, fontSize: 14, lineHeight: 20, marginTop: 2 },
  bold: { color: colors.ink, fontWeight: '700' },
  disclaimer: { color: colors.mute, fontSize: 12, lineHeight: 17, marginTop: 4 },
});
