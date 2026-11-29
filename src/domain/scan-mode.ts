/** The three ways to give the app a product, in the order the switch shows them. */
export const SCAN_MODES = ['barcode', 'photo', 'type'] as const;

export type ScanMode = (typeof SCAN_MODES)[number];

/**
 * Reads a mode from a route parameter. The router hands back a string, or a list when the
 * parameter is repeated. Gives null for anything that isn't exactly one of the modes.
 */
export function parseScanMode(value: unknown): ScanMode | null {
  const first: unknown = Array.isArray(value) ? value[0] : value;
  return SCAN_MODES.find((mode) => mode === first) ?? null;
}

/**
 * The mode the Scan screen opens on: barcode, as the camera-first default. The exception
 * is a camera that is blocked for good (denied, and the system won't ask again). Barcode and
 * photo can't work then, so opening on them would be a dead end every time. Type needs no camera.
 */
export function initialScanMode(
  camera: { granted: boolean; canAskAgain: boolean } | null,
): ScanMode {
  return camera && !camera.granted && !camera.canAskAgain ? 'type' : 'barcode';
}
