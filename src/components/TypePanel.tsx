import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { SAMPLE_LABELS } from '@/data/samples';
import { analyzeLabel } from '@/domain/analyze';
import { colors } from '@/theme/colors';

import { Card, ChipButton, Hero, PrimaryButton } from './ui';

/**
 * Type or paste an ingredient list. The text is held by the screen, so it survives a peek at
 * another mode and back.
 */
export function TypePanel({
  text,
  onChangeText,
}: {
  text: string;
  onChangeText: (text: string) => void;
}) {
  const router = useRouter();
  const [showPrompt, setShowPrompt] = useState(false);

  const submit = () => {
    if (analyzeLabel(text).isEmpty) {
      setShowPrompt(true);
      return;
    }
    setShowPrompt(false);
    router.push({ pathname: '/result', params: { text } });
  };

  const fillExample = () => {
    onChangeText(SAMPLE_LABELS[0].ingredients);
    setShowPrompt(false);
  };

  return (
    <>
      {showPrompt && (
        <View accessibilityLiveRegion="polite">
          <Hero mood="worried">Add some ingredients first, then I can take a look!</Hero>
        </View>
      )}
      <Card>
        <Text style={s.title}>Type or paste ingredients</Text>
        <Text style={s.sub}>Copy the list from a label or website, separated by commas.</Text>
        <TextInput
          style={s.input}
          value={text}
          onChangeText={(value) => {
            onChangeText(value);
            if (showPrompt) setShowPrompt(false);
          }}
          multiline
          textAlignVertical="top"
          placeholder="e.g. Water, Zinc Oxide, Glycerin, Dimethicone, Fragrance"
          placeholderTextColor={colors.mute}
          accessibilityLabel="Ingredient list"
        />
        <ChipButton label="Fill in an example" onPress={fillExample} />
      </Card>
      <PrimaryButton label="Ask Nemo-Knows" onPress={submit} />
    </>
  );
}

const s = StyleSheet.create({
  title: { color: colors.ink, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  sub: { color: colors.mute, fontSize: 14, marginBottom: 12 },
  input: {
    minHeight: 140,
    backgroundColor: colors.bg,
    borderColor: colors.line,
    borderWidth: 2,
    borderRadius: 16,
    padding: 12,
    color: colors.ink,
    fontSize: 16,
    marginBottom: 12,
  },
});
