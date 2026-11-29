import {
  type BarcodeScanningResult,
  type BarcodeType,
  CameraView,
  PermissionStatus,
  useCameraPermissions,
} from 'expo-camera';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Banner, Card, ChipButton, Hero, PrimaryButton } from '@/components/ui';
import { analyzeLabel } from '@/domain/analyze';
import { lookupProduct } from '@/services/product-lookup';
import { colors } from '@/theme/colors';

/** The retail barcodes on cosmetics. QR and the rest would only produce false hits. */
const BARCODE_TYPES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e'];
const SCANNER_SETTINGS = { barcodeTypes: BARCODE_TYPES };

type Phase = 'idle' | 'looking' | 'unavailable';

export default function ScanScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>('idle');
  // The camera reports the same barcode many times a second. Only the first one counts,
  // because the lookup service asks for one request per real scan.
  const locked = useRef(false);
  const lookup = useRef<AbortController | null>(null);

  // Arriving at (or coming back to) the tab: ready for a fresh scan. Leaving: drop any lookup.
  useFocusEffect(
    useCallback(() => {
      locked.current = false;
      setPhase('idle');
      return () => lookup.current?.abort();
    }, []),
  );

  // Camera-first: ask straight away on first launch rather than behind a button.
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

  const onScanned = useCallback(
    async ({ data }: BarcodeScanningResult) => {
      if (locked.current) return;
      locked.current = true;
      setPhase('looking');

      const controller = new AbortController();
      lookup.current = controller;
      const outcome = await lookupProduct(data, { signal: controller.signal });
      if (controller.signal.aborted) return;

      if (outcome.status === 'found' && !analyzeLabel(outcome.ingredients).isEmpty) {
        router.push({
          pathname: '/result',
          params: {
            text: outcome.ingredients,
            ...(outcome.name && { name: outcome.name }),
            source: 'barcode',
          },
        });
      } else if (outcome.status === 'found' || outcome.status === 'not_found') {
        router.push('/barcode-not-found');
      } else {
        setPhase('unavailable');
      }
    },
    [router],
  );

  const tryAgain = () => {
    locked.current = false;
    setPhase('idle');
  };

  const paste = () => router.push('/paste');

  if (!permission) {
    return (
      <View style={s.screen}>
        <Banner />
        <ScrollView contentContainerStyle={s.content}>
          <Hero mood="good">Getting the camera ready…</Hero>
        </ScrollView>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={s.screen}>
        <Banner />
        <ScrollView contentContainerStyle={s.content}>
          <Hero mood="worried">I can’t scan barcodes without the camera, but you can still paste a list.</Hero>
          <Card>
            <Text style={s.title}>Camera access is off</Text>
            <Text style={s.sub}>
              Nemo-Knows only uses the camera to read barcodes and ingredient lists. Type or paste the
              ingredients and I’ll check them just the same.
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

  return (
    <View style={s.screen}>
      <Banner />
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood="good">Hi! Point me at a barcode and I’ll tell you what’s heading down the drain.</Hero>

        <View
          style={s.camera}
          accessible
          accessibilityLabel="Camera view. Point it at a product barcode.">
          {/* Only one camera preview may be live at a time, so it's unmounted whenever another screen is on top. */}
          {focused && (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={SCANNER_SETTINGS}
              onBarcodeScanned={phase === 'idle' ? onScanned : undefined}
            />
          )}
          <View pointerEvents="none" style={s.frame} />
        </View>

        {phase === 'unavailable' ? (
          <Card>
            <Text style={s.title}>I couldn’t look that one up</Text>
            <Text style={s.sub}>Check your connection and try scanning again, or paste the ingredients.</Text>
            <PrimaryButton label="Try again" onPress={tryAgain} />
          </Card>
        ) : (
          <Text style={s.status} accessibilityLiveRegion="polite">
            {phase === 'looking' ? 'Looking it up…' : 'Hold a barcode inside the frame. I’ll scan it by myself.'}
          </Text>
        )}

        <ChipButton label="Photo of ingredients" onPress={() => router.push('/label-photo')} />
        <View style={s.gap} />
        <PrimaryButton label="Type or paste ingredients" onPress={paste} />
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
    height: 260,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.ink,
    borderColor: colors.line,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: '78%',
    height: '52%',
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  status: { color: colors.mute, fontSize: 14, textAlign: 'center', marginVertical: 14 },
});
