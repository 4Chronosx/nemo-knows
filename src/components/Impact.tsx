import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ImpactGroup } from '@/domain/impact';
import { SEA_GROUPS } from '@/domain/sea-groups';
import type { SeaGroupId } from '@/domain/types';
import { colors } from '@/theme/colors';

import { ConcernPill, PrimaryButton } from './ui';

const countLabel = (n: number) => `${n} ${n === 1 ? 'ingredient' : 'ingredients'}`;

/** The sea-life groups the product may affect, as tappable chips with a count. */
export function ImpactRow({
  groups,
  onSelect,
}: {
  groups: readonly ImpactGroup[];
  onSelect: (id: SeaGroupId) => void;
}) {
  return (
    <View style={s.row}>
      {groups.map(({ id, ingredients }) => {
        const { emoji, shortName } = SEA_GROUPS[id];
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${shortName}, ${countLabel(ingredients.length)}`}
            accessibilityHint="Opens details"
            onPress={() => onSelect(id)}
            style={({ pressed }) => [s.chip, pressed && s.pressed]}>
            <Text style={s.chipText}>
              {emoji} {shortName}
            </Text>
            <View style={s.count}>
              <Text style={s.countText}>{ingredients.length}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Bottom sheet with a group's explanation and the ingredients behind it.
 * Closes on a tap outside, the Done button, or the Android back button.
 * Give it the group even after it has closed, so its content doesn't blank mid-slide.
 */
export function ImpactSheet({
  group,
  visible,
  onClose,
}: {
  group: ImpactGroup | undefined;
  visible: boolean;
  onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  if (!group) return null;
  const { emoji, name, description } = SEA_GROUPS[group.id];

  return (
    <Modal
      transparent
      statusBarTranslucent
      animationType="slide"
      visible={visible}
      onRequestClose={onClose}>
      <View style={s.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close details"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          style={[s.sheet, { maxHeight: height * 0.75, paddingBottom: bottom + 16 }]}>
          <View style={s.handle} />
          <ScrollView>
            <Text accessibilityRole="header" style={s.title}>
              {emoji} {name}
            </Text>
            <Text style={s.description}>{description}</Text>
            <Text style={s.heading}>Ingredients involved</Text>
            {group.ingredients.map(({ ingredient }) => (
              <View key={ingredient.id} style={s.ingredient}>
                <Text style={s.ingredientName}>{ingredient.name}</Text>
                <View style={s.meta}>
                  <ConcernPill concern={ingredient.concern} />
                  {ingredient.estimated && (
                    <View style={s.tag}>
                      <Text style={s.tagText}>LIMITED DATA</Text>
                    </View>
                  )}
                </View>
                <Text style={s.note}>{ingredient.note}</Text>
              </View>
            ))}
          </ScrollView>
          <View style={s.done}>
            <PrimaryButton label="Done" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingLeft: 14,
    paddingRight: 8,
    backgroundColor: colors.soft,
    borderColor: colors.line,
    borderWidth: 2,
    borderRadius: 999,
  },
  chipText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  count: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: colors.sea,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  pressed: { opacity: 0.8 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.line,
    marginBottom: 12,
  },
  title: { color: colors.ink, fontSize: 20, fontWeight: '800' },
  description: { color: colors.ink, fontSize: 15, lineHeight: 22, marginTop: 8 },
  heading: { color: colors.ink, fontSize: 16, fontWeight: '800', marginTop: 18 },
  ingredient: { borderTopColor: colors.line, borderTopWidth: 1, paddingVertical: 12, marginTop: 8 },
  ingredientName: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginVertical: 6 },
  tag: { borderColor: colors.line, borderWidth: 2, borderRadius: 999, paddingHorizontal: 8 },
  tagText: { color: colors.mute, fontSize: 11, fontWeight: '700' },
  note: { color: colors.mute, fontSize: 14, lineHeight: 20 },
  done: { marginTop: 12 },
});
