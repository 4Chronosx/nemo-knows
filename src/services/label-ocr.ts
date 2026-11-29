import { File } from 'expo-file-system';
import { extractTextFromImage, isSupported } from 'expo-text-extractor';

import { recognizedLinesToText } from './recognized-text';

/** What reading a label photo on the phone came back with. */
export type ReadOutcome =
  | { status: 'read'; text: string }
  /** The photo had no readable text: blurry, dark, or not a label. */
  | { status: 'unreadable' }
  /** This device can't do text recognition. */
  | { status: 'unsupported' }
  /** The recogniser failed, for example the Android text model isn't available yet. */
  | { status: 'failed' };

/**
 * Reads the text in a label photo using the phone's own recogniser (Apple Vision on iOS,
 * Google ML Kit on Android). Nothing is uploaded: the photo is read from a local file and
 * only the text it returns goes anywhere. Needs a development build; Expo Go lacks the module.
 */
export async function readLabelPhoto(uri: string): Promise<ReadOutcome> {
  if (!isSupported) return { status: 'unsupported' };
  try {
    const text = recognizedLinesToText(await extractTextFromImage(uri));
    return text ? { status: 'read', text } : { status: 'unreadable' };
  } catch {
    return { status: 'failed' };
  }
}

/**
 * Deletes a label photo once it has been read. The camera saves it to the app's cache, and
 * nothing should keep it. Failing to delete is harmless (the OS clears the cache), so it never throws.
 */
export function discardPhoto(uri: string): void {
  try {
    new File(uri).delete();
  } catch {
    // Already gone, or not ours to delete: nothing to do.
  }
}
