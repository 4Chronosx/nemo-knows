import { CameraView, PermissionStatus, useCameraPermissions } from 'expo-camera';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, ChipButton, Hero, PrimaryButton } from '@/components/ui';
import { analyzeLabel } from '@/domain/analyze';
import { discardPhoto, readLabelPhoto } from '@/services/label-ocr';
import { cleanLabel } from '@/services/label-service';
import { colors } from '@/theme/colors';

type Phase = 'ready' | 'reading' | 'cleaning';
type Problem =
  | 'unreadable'
  | 'no_ingredients'
  | 'offline'
  | 'rate_limited'
  | 'failed'
  | 'unsupported';

/** What the mascot says for each way a photo can fail. Each one ends with paste as the way forward. */
const PROBLEM_TEXT: Record<Problem, string> = {
  unreadable:
    'I couldn’t read that photo. Try again in good light with the ingredient list filling the frame, or paste it instead.',
  no_ingredients:
    'I couldn’t find an ingredient list in that photo. Try again, or paste the ingredients instead.',
  offline:
    'I need a connection to tidy up the label. Check your signal and try again, or paste the ingredients.',
  rate_limited:
    'That’s a lot of photos in a short time! Give me a little while, or paste the ingredients instead.',
  failed:
    'Something went wrong while reading that label. Try again, or paste the ingredients instead.',
  unsupported: 'This phone can’t read text from photos, but you can still paste the ingredients.',
};

type Attempt = { problem: Problem } | { text: string };

export default function LabelPhotoScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const camera = useRef<CameraView>(null);
  // False while this screen is covered or closed, so a slow read never navigates from behind.
  const active = useRef(true);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>('ready');
  const [cameraReady, setCameraReady] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  // Arriving, or coming back from the result: ready for a fresh photo.
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      setPhase('ready');
      setProblem(null);
      return () => {
        active.current = false;
      };
    }, []),
  );

  // Camera-first: ask straight away rather than behind a button.
  useEffect(() => {
    if (permission?.status === PermissionStatus.UNDETERMINED && permission.canAskAgain) {
      void requestPermission();
    }
  }, [permission, requestPermission]);

  // Coming back from system settings after changing the permission.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getPermission();
    });
    return () => subscription.remove();
  }, [getPermission]);

  /** Takes the photo, reads it on the phone, then sends only the text to be tidied. */
  const attempt = async (): Promise<Attempt> => {
    const picture = await camera.current!.takePictureAsync({ quality: 0.8 });
    try {
      const read = await readLabelPhoto(picture.uri);
      if (read.status !== 'read') return { problem: read.status };

      setPhase('cleaning');
      const cleaned = await cleanLabel(read.text);
      if (cleaned.status !== 'cleaned') return { problem: cleaned.status };
      // The backend can answer with a list the app still can't use; treat that as nothing found.
      return analyzeLabel(cleaned.text).isEmpty
        ? { problem: 'no_ingredients' }
        : { text: cleaned.text };
    } finally {
      // The photo has done its job. It never left the phone, and it doesn't stay on it.
      await discardPhoto(picture.uri);
    }
  };

  const capture = async () => {
    if (phase !== 'ready' || !cameraReady || !camera.current) return;
    setPhase('reading');

    let result: Attempt;
    try {
      result = await attempt();
    } catch {
      result = { problem: 'failed' };
    }
    if (!active.current) return;

    if ('text' in result) {
      router.push({ pathname: '/result', params: { text: result.text, source: 'label' } });
    } else {
      setProblem(result.problem);
      setPhase('ready');
    }
  };

  const tryAgain = () => {
    setCameraReady(false);
    setProblem(null);
    setPhase('ready');
  };

  // Replace, so going back from the paste screen returns to where the user started, not here.
  const paste = () => router.replace('/paste');

  if (!permission) {
    return (
      <View style={s.screen}>
        <ScrollView contentContainerStyle={s.content}>
          <Hero mood="good">Getting the camera ready…</Hero>
        </ScrollView>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={s.screen}>
        <ScrollView contentContainerStyle={s.content}>
          <Hero mood="worried">
            I can’t photograph the label without the camera, but you can still paste a list.
          </Hero>
          <Card>
            <Text style={s.title}>Camera access is off</Text>
            <Text style={s.sub}>
              Nemo-Knows only uses the camera to read barcodes and ingredient lists. Photos stay on
              your phone, and I delete each one as soon as I’ve read it.
            </Text>
            <PrimaryButton label="Type or paste ingredients" onPress={paste} />
            <View style={s.gap} />
            {permission.canAskAgain ? (
              <ChipButton label="Allow camera" onPress={() => void requestPermission()} />
            ) : (
              <ChipButton label="Open settings" onPress={() => void Linking.openSettings()} />
            )}
          </Card>
        </ScrollView>
      </View>
    );
  }

  if (problem) {
    return (
      <View style={s.screen}>
        <ScrollView contentContainerStyle={s.content}>
          <View accessibilityLiveRegion="polite">
            <Hero mood="worried">{PROBLEM_TEXT[problem]}</Hero>
          </View>
          <Card>
            {problem === 'unsupported' ? (
              <PrimaryButton label="Type or paste ingredients" onPress={paste} />
            ) : (
              <>
                <PrimaryButton label="Try another photo" onPress={tryAgain} />
                <View style={s.gap} />
                <ChipButton label="Type or paste ingredients" onPress={paste} />
              </>
            )}
          </Card>
        </ScrollView>
      </View>
    );
  }

  const busy = phase !== 'ready';
  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood="good">Hold the back label steady so the ingredient list fills the frame.</Hero>

        <View
          style={s.camera}
          accessible
          accessibilityLabel="Camera view. Point it at the ingredient list on the label.">
          {/* Only one camera preview may be live at a time, so it's unmounted whenever another screen is on top. */}
          {focused && (
            <CameraView
              ref={camera}
              style={StyleSheet.absoluteFill}
              facing="back"
              onCameraReady={() => setCameraReady(true)}
            />
          )}
          <View pointerEvents="none" style={s.frame} />
        </View>

        <Text style={s.status} accessibilityLiveRegion="polite">
          {phase === 'reading'
            ? 'Reading the label…'
            : phase === 'cleaning'
              ? 'Tidying up the ingredient list…'
              : 'The photo is read on your phone and deleted straight after.'}
        </Text>

        <PrimaryButton
          label="Take photo"
          onPress={() => void capture()}
          disabled={busy || !cameraReady}
        />
        <View style={s.gap} />
        <ChipButton label="Type or paste ingredients" onPress={paste} disabled={busy} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { color: colors.ink, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  sub: { color: colors.mute, fontSize: 14, lineHeight: 20, marginBottom: 14 },
  gap: { height: 12 },
  camera: {
    height: 340,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.ink,
    borderColor: colors.line,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: '86%',
    height: '78%',
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  status: { color: colors.mute, fontSize: 14, textAlign: 'center', marginVertical: 14 },
});
