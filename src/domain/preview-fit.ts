/**
 * The shape of the camera's picture in portrait: three wide for every four tall (a 4:3 photo
 * turned upright). The Scan screen asks the camera for exactly this, and cuts its camera box to
 * the same shape, so what you see in the box is all of what gets photographed.
 */
export const PREVIEW_ASPECT = 3 / 4;

/**
 * The biggest box of the given shape (width divided by height) that fits inside a room of the
 * given size. Whole numbers, so a native view is never asked for part of a pixel. Gives a zero
 * size for anything that isn't a real, positive size, so the caller shows nothing instead of
 * something broken.
 */
export function fitPreview(
  roomWidth: number,
  roomHeight: number,
  aspect: number,
): { width: number; height: number } {
  if (!(roomWidth > 0) || !(roomHeight > 0) || !(aspect > 0)) return { width: 0, height: 0 };
  const width = Math.floor(Math.min(roomWidth, roomHeight * aspect));
  return { width, height: Math.floor(width / aspect) };
}
