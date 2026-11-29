import {
  type BarcodeType,
  CameraView,
  PermissionStatus,
  useCameraPermissions,
} from 'expo-camera';
import { useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { FadeIn } from '@/components/FadeIn';
import { ModeSwitch } from '@/components/ModeSwitch';
import { TypePanel } from '@/components/TypePanel';
import { Banner, Card, ChipButton, Hero, PrimaryButton } from '@/components/ui';
import { fitPreview, PREVIEW_ASPECT } from '@/domain/preview-fit';
import { initialScanMode, parseScanMode, type ScanMode } from '@/domain/scan-mode';
import { useBarcodeLookup } from '@/hooks/useBarcodeLookup';
import { PHOTO_PROBLEM_TEXT, useLabelPhoto } from '@/hooks/useLabelPhoto';
import { colors } from '@/theme/colors';

/** The retail barcodes on cosmetics. QR and the rest would only produce false hits. */
const BARCODE_TYPES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e'];
const SCANNER_SETTINGS = { barcodeTypes: BARCODE_TYPES };

const CAMERA_LABEL: Record<Exclude<ScanMode, 'type'>, string> = {
  barcode: 'Camera view. Point it at a product barcode.',
  photo: 'Camera view. Point it at the ingredient list on the label.',
};

const BLOCKED_TEXT: Record<Exclude<ScanMode, 'type'>, string> = {
  barcode: 'I can’t scan barcodes without the camera, but you can still type a list.',
  photo: 'I can’t photograph the label without the camera, but you can still type a list.',
};

export default function ScanScreen() {
  const focused = useIsFocused();
  // Other screens can ask for a mode, e.g. "not found" offering a photo. `n` changes with each
  // request, so asking for the same mode twice still counts as a new request.
  const { mode: modeParam, n: requestId } = useLocalSearchParams<{ mode?: string; n?: string }>();
  const requested = parseScanMode(modeParam);

  const camera = useRef<CameraView>(null);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  // Opens on barcode. Once the person picks a mode it stays for the session, so coming back from
  // a result lands where they were.
  const [chosen, setChosen] = useState<ScanMode | null>(null);
  const [seenRequest, setSeenRequest] = useState(requestId);
  const [typed, setTyped] = useState('');
  // The room the camera has to fit in, measured. The camera box is cut to the camera's own shape
  // inside it, so the preview is never stretched, and never cropped to a shape the photo isn't.
  const [stage, setStage] = useState<{ width: number; height: number } | null>(null);
  const onStageLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setStage((previous) =>
      previous && previous.width === width && previous.height === height
        ? previous
        : { width, height },
    );
  };
  const previewSize = stage ? fitPreview(stage.width, stage.height, PREVIEW_ASPECT) : null;

  if (requestId !== seenRequest) {
    setSeenRequest(requestId);
    if (requested) setChosen(requested);
  }
  const mode = chosen ?? requested ?? initialScanMode(permission);

  const barcode = useBarcodeLookup();
  const photo = useLabelPhoto(camera, cameraReady);
  const busy = photo.phase !== 'ready';

  // Camera-first: ask straight away on first launch rather than behind a button.
  useEffect(() => {
    if (
      mode !== 'type' &&
      permission?.status === PermissionStatus.UNDETERMINED &&
      permission.canAskAgain
    ) {
      void requestPermission();
    }
  }, [mode, permission, requestPermission]);

  // Coming back from system settings after changing the permission.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getPermission();
    });
    return () => subscription.remove();
  }, [getPermission]);

  // The preview is unmounted while another screen is on top, so it isn't ready when we return.
  useFocusEffect(useCallback(() => () => setCameraReady(false), []));

  const selectMode = (next: ScanMode) => {
    if (next === mode) return;
    barcode.reset();
    photo.reset();
    // Barcode and photo share one live preview. Type lets it go, and so does a failed photo, which
    // replaces the camera. Either way a fresh preview has to report ready again.
    if (next === 'type' || photo.problem) setCameraReady(false);
    setChosen(next);
  };

  const typeInstead = () => selectMode('type');

  const tryAnotherPhoto = () => {
    setCameraReady(false);
    photo.reset();
  };

  let panel;
  if (mode === 'type') {
    panel = (
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <TypePanel text={typed} onChangeText={setTyped} />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  } else if (!permission) {
    panel = (
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood="good">Getting the camera ready…</Hero>
      </ScrollView>
    );
  } else if (!permission.granted) {
    panel = (
      <ScrollView contentContainerStyle={s.content}>
        <Hero mood="worried">{BLOCKED_TEXT[mode]}</Hero>
        <Card>
          <Text style={s.title}>Camera access is off</Text>
          <Text style={s.sub}>
            Nemo-Knows only uses the camera to read barcodes and ingredient lists. Type or paste the
            ingredients and I’ll check them just the same.
          </Text>
          <PrimaryButton label="Type instead" onPress={typeInstead} />
          <View style={s.gap} />
          {permission.canAskAgain ? (
            <ChipButton label="Allow camera" onPress={() => void requestPermission()} />
          ) : (
            <ChipButton label="Open settings" onPress={() => void Linking.openSettings()} />
          )}
        </Card>
      </ScrollView>
    );
  } else if (mode === 'photo' && photo.problem) {
    // A failed photo replaces the camera, so a live preview is never squeezed to make room for it.
    panel = (
      <ScrollView contentContainerStyle={s.content}>
        <View accessibilityLiveRegion="polite">
          <Hero mood="worried">{PHOTO_PROBLEM_TEXT[photo.problem]}</Hero>
        </View>
        <Card>
          {photo.problem === 'unsupported' ? (
            <PrimaryButton label="Type instead" onPress={typeInstead} />
          ) : (
            <>
              <PrimaryButton label="Try another photo" onPress={tryAnotherPhoto} />
              <View style={s.gap} />
              <ChipButton label="Type instead" onPress={typeInstead} />
            </>
          )}
        </Card>
      </ScrollView>
    );
  } else {
    panel = (
      <View style={s.panel}>
        <View style={s.stage} onLayout={onStageLayout}>
          {previewSize && (
            <View style={[s.camera, previewSize]} accessible accessibilityLabel={CAMERA_LABEL[mode]}>
              {/* Only one camera preview may be live at a time, so it's unmounted whenever another screen is on top. */}
              {focused && (
                <CameraView
                  ref={camera}
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  // Asks for the same 4:3 picture the box is cut to, and shows all of it (Android).
                  ratio="4:3"
                  barcodeScannerSettings={mode === 'barcode' ? SCANNER_SETTINGS : undefined}
                  onBarcodeScanned={
                    mode === 'barcode' && barcode.phase === 'idle' ? barcode.onScanned : undefined
                  }
                  onCameraReady={() => setCameraReady(true)}
                />
              )}
              <FadeIn key={mode} style={s.frameLayer}>
                <View
                  pointerEvents="none"
                  style={[s.frame, mode === 'barcode' ? s.barcodeFrame : s.labelFrame]}
                />
              </FadeIn>
            </View>
          )}
        </View>

        <FadeIn key={`actions-${mode}`} style={s.actions}>
          {mode === 'barcode' ? (
            barcode.phase === 'unavailable' ? (
              <Card>
                <Text style={s.title}>I couldn’t look that one up</Text>
                <Text style={s.sub}>
                  Check your connection and try scanning again, or type the ingredients.
                </Text>
                <PrimaryButton label="Try again" onPress={barcode.reset} />
                <View style={s.gap} />
                <ChipButton label="Type instead" onPress={typeInstead} />
              </Card>
            ) : (
              <Text style={s.status} accessibilityLiveRegion="polite">
                {barcode.phase === 'looking'
                  ? 'Looking it up…'
                  : 'Hold a barcode inside the frame. I’ll scan it by myself.'}
              </Text>
            )
          ) : (
            <>
              {photo.phase === 'ready' && (
                <Text style={s.instruction}>
                  Take a photo of the ingredient list on the back of the product.
                </Text>
              )}
              <Text style={s.status} accessibilityLiveRegion="polite">
                {photo.phase === 'reading'
                  ? 'Reading the label…'
                  : photo.phase === 'cleaning'
                    ? 'Tidying up the ingredient list…'
                    : 'The photo is read on your phone and deleted straight after.'}
              </Text>
              <PrimaryButton
                label="Take photo"
                onPress={() => void photo.capture()}
                disabled={busy || !cameraReady}
              />
            </>
          )}
        </FadeIn>
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <Banner />
      <View style={s.switchWrap}>
        <ModeSwitch mode={mode} onChange={selectMode} disabled={busy} />
      </View>
      {panel}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  switchWrap: { paddingHorizontal: 16, paddingTop: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
  content: { padding: 16, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  // Fills what the switch and the actions leave, so the action stays in thumb reach on any phone.
  panel: { flex: 1, padding: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { color: colors.ink, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  sub: { color: colors.mute, fontSize: 14, lineHeight: 20, marginBottom: 14 },
  gap: { height: 12 },
  // The room the camera box is fitted into. Its size is set from outside, in previewSize.
  stage: { flex: 1, minHeight: 160, alignItems: 'center', justifyContent: 'center' },
  camera: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.ink,
    borderColor: colors.line,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: { borderRadius: 16, borderWidth: 3, borderColor: '#FFFFFF' },
  barcodeFrame: { width: '78%', height: '52%' },
  labelFrame: { width: '86%', height: '78%' },
  actions: { paddingTop: 4 },
  instruction: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 12,
  },
  status: { color: colors.mute, fontSize: 14, textAlign: 'center', marginVertical: 12 },
});
