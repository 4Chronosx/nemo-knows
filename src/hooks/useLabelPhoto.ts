import type { CameraView } from 'expo-camera';
import { useFocusEffect, useRouter } from 'expo-router';
import { type RefObject, useCallback, useRef, useState } from 'react';

import { analyzeLabel } from '@/domain/analyze';
import { discardPhoto, readLabelPhoto } from '@/services/label-ocr';
import { cleanLabel } from '@/services/label-service';

export type PhotoPhase = 'ready' | 'reading' | 'cleaning';
export type PhotoProblem =
  | 'unreadable'
  | 'no_ingredients'
  | 'offline'
  | 'rate_limited'
  | 'failed'
  | 'unsupported';

/** What the mascot says for each way a photo can fail. Each one ends with typing as the way forward. */
export const PHOTO_PROBLEM_TEXT: Record<PhotoProblem, string> = {
  unreadable:
    'I couldn’t read that photo. Try again in good light with the ingredient list filling the frame, or type it instead.',
  no_ingredients:
    'I couldn’t find an ingredient list in that photo. Try again, or type the ingredients instead.',
  offline:
    'I need a connection to tidy up the label. Check your signal and try again, or type the ingredients.',
  rate_limited:
    'That’s a lot of photos in a short time! Give me a little while, or type the ingredients instead.',
  failed:
    'Something went wrong while reading that label. Try again, or type the ingredients instead.',
  unsupported: 'This phone can’t read text from photos, but you can still type the ingredients.',
};

type Attempt = { problem: PhotoProblem } | { text: string };

/**
 * Takes a photo of an ingredient list, reads it on the phone, has the text tidied, and opens
 * the result. The camera itself belongs to the screen, so the barcode and photo modes can
 * share one live preview. `cameraReady` stops a capture before the preview is up.
 */
export function useLabelPhoto(camera: RefObject<CameraView | null>, cameraReady: boolean) {
  const router = useRouter();
  // False while this screen is covered or closed, so a slow read never navigates from behind.
  const active = useRef(true);
  const [phase, setPhase] = useState<PhotoPhase>('ready');
  const [problem, setProblem] = useState<PhotoProblem | null>(null);

  /** Ready for a fresh photo, with any earlier problem cleared. */
  const reset = useCallback(() => {
    setPhase('ready');
    setProblem(null);
  }, []);

  // Arriving, or coming back from the result: ready for a fresh photo.
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      reset();
      return () => {
        active.current = false;
      };
    }, [reset]),
  );

  /** Takes the photo, reads it on the phone, then sends only the text to be tidied. */
  const attempt = async (view: CameraView): Promise<Attempt> => {
    const picture = await view.takePictureAsync({ quality: 0.8 });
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
    const view = camera.current;
    if (phase !== 'ready' || !cameraReady || !view) return;
    setPhase('reading');

    let result: Attempt;
    try {
      result = await attempt(view);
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

  return { phase, problem, capture, reset };
}
