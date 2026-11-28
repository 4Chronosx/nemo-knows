import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Card, ChipButton, Hero, PrimaryButton } from '@/components/ui';
import { SAMPLE_LABELS } from '@/data/samples';
import { analyzeLabel } from '@/domain/analyze';
import { colors } from '@/theme/colors';

export default function PasteScreen() {
  const router = useRouter();
  const [text, setText] = useState('');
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
    setText(SAMPLE_LABELS[0].ingredients);
    setShowPrompt(false);
  };

  return (
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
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
              setText(value);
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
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
