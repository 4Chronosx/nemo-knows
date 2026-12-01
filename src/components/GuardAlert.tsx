import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';

/** What the mascot says when a product holds something from the guard list. */
export const GUARD_SAY =
  'Intruder alert! This has something from your guard list. Keep it away from my anemone!';

/**
 * The banner on a result when the product holds ingredients from the person's guard list.
 * An alert only: it never changes the score, the ring or the verdict.
 */
export function GuardBanner({ names }: { names: readonly string[] }) {
  return (
    <View style={s.banner} accessible accessibilityRole="alert">
      <Text style={s.text}>
        <Text style={s.bold}>Guard list match: </Text>
        {names.join(', ')}
      </Text>
    </View>
  );
}

/** The small tag on an ingredient that is on the guard list. */
export function GuardTag() {
  return (
    <View style={s.tag}>
      <Text style={s.tagText}>On your guard list</Text>
    </View>
  );
}

const s = StyleSheet.create({
  banner: {
    backgroundColor: colors.concern.high.bg,
    borderColor: colors.concern.high.fg,
    borderWidth: 2,
    borderRadius: 18,
    padding: 12,
    marginBottom: 14,
  },
  text: { color: colors.ink, fontSize: 15, lineHeight: 21 },
  bold: { color: colors.concern.high.fg, fontWeight: '800' },
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.concern.high.bg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  tagText: { color: colors.concern.high.fg, fontSize: 12, fontWeight: '800' },
});
