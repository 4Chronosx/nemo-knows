// Draws the app icon, the Android adaptive icon layers and the splash image from the clownfish
// mascot, and writes them to assets/images/ (the paths app.json points at).
//
//   npm run brand:generate
//
// The fish is drawn from the same shapes and colours as src/components/Mascot.tsx (the "good"
// mood), so the logo and the in-app mascot stay the same fish. Change the look here, run the
// script, and commit the new PNGs.
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'images');
const SIZE = 1024;

const ORANGE = '#FF7A1F';
const FIN = '#FF9A4D';
const INK = '#3A1500';
const CHEEK = '#FF9AA8';

// The fish fills x 17..116 and y 10..74 in the mascot's own units. This is the middle of that box,
// and its width, which is what the fish is scaled by.
const FISH_CENTER = { x: 66.5, y: 42 };
const FISH_WIDTH = 99;

/** The mascot, in its own units. `id` keeps the clip path's name unique inside one image. */
function fishColor(id) {
  return `
    <clipPath id="${id}"><ellipse cx="58" cy="42" rx="40" ry="26"/></clipPath>
    <path d="M94 42L116 22V62Z" fill="${ORANGE}"/>
    <path d="M38 18Q58 2 80 18Z" fill="${FIN}"/>
    <path d="M62 66q8 10 18 8q-2 -8 -8 -10z" fill="${FIN}"/>
    <ellipse cx="58" cy="42" rx="40" ry="26" fill="${ORANGE}"/>
    <g clip-path="url(#${id})" fill="#FFFFFF">
      <rect x="42" y="0" width="9" height="80"/>
      <rect x="65" y="0" width="9" height="80"/>
      <rect x="86" y="0" width="5" height="80"/>
    </g>
    <ellipse cx="58" cy="42" rx="40" ry="26" fill="none" stroke="${INK}" stroke-width="2"/>
    <circle cx="31" cy="36" r="7" fill="#FFFFFF" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="31" cy="36" r="3.5" fill="${INK}"/>
    <path d="M17 47q6 8 13 0" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="35" cy="46" r="4" fill="${CHEEK}" opacity="0.75"/>`;
}

/**
 * A one-colour version for Android's themed icons, which tint whatever has alpha. The stripes and
 * the eye are cut out, so it still reads as a clownfish.
 */
function fishSilhouette() {
  return `
    <clipPath id="body"><ellipse cx="58" cy="42" rx="40" ry="26"/></clipPath>
    <mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="130" height="90">
      <rect width="130" height="90" fill="#FFFFFF"/>
      <g clip-path="url(#body)" fill="#000000">
        <rect x="42" y="0" width="9" height="80"/>
        <rect x="65" y="0" width="9" height="80"/>
        <rect x="86" y="0" width="5" height="80"/>
      </g>
      <circle cx="31" cy="36" r="7" fill="#000000"/>
      <circle cx="31" cy="36" r="3.2" fill="#FFFFFF"/>
    </mask>
    <g fill="#FFFFFF" mask="url(#cut)">
      <path d="M94 42L116 22V62Z"/>
      <path d="M38 18Q58 2 80 18Z"/>
      <path d="M62 66q8 10 18 8q-2 -8 -8 -10z"/>
      <ellipse cx="58" cy="42" rx="40" ry="26"/>
    </g>`;
}

/** Puts a fish drawing in the middle of the image, `widthPx` wide. */
function placed(inner, widthPx) {
  const scale = widthPx / FISH_WIDTH;
  const move = `translate(${SIZE / 2} ${SIZE / 2}) scale(${scale}) translate(${-FISH_CENTER.x} ${-FISH_CENTER.y})`;
  return `<g transform="${move}">${inner}</g>`;
}

/** Deep sea water, lighter near the middle, with a few bubbles toward the edges. */
const WATER = `
  <defs>
    <radialGradient id="water" cx="50%" cy="42%" r="78%">
      <stop offset="0" stop-color="#2FAAD6"/>
      <stop offset="0.55" stop-color="#0B6E99"/>
      <stop offset="1" stop-color="#074A6B"/>
    </radialGradient>
  </defs>
  <rect width="${SIZE}" height="${SIZE}" fill="url(#water)"/>
  <g fill="#FFFFFF" fill-opacity="0.08" stroke="#FFFFFF" stroke-opacity="0.32" stroke-width="6">
    <circle cx="715" cy="262" r="26"/>
    <circle cx="790" cy="340" r="13"/>
    <circle cx="300" cy="760" r="20"/>
    <circle cx="236" cy="690" r="10"/>
    <circle cx="160" cy="210" r="44"/>
    <circle cx="880" cy="820" r="40"/>
    <circle cx="905" cy="500" r="16"/>
  </g>`;

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${body}</svg>`;

// How wide the fish is on each image. The Android adaptive icon only guarantees a circle in the
// middle (about two thirds of the image), and the Android 12 splash screen shows the image in a
// circle too, so the fish on those is kept inside it.
const ICON_FISH = 700;
const SAFE_FISH = 540;

const files = {
  // The full icon, used on iOS and by older Android. It has no transparency, because iOS rejects it.
  'icon.png': svg(`${WATER}${placed(fishColor('b1'), ICON_FISH)}`),
  // Android adaptive icon: the water behind, the fish in front, and a one-colour fish for themed icons.
  'android-icon-background.png': svg(WATER),
  'android-icon-foreground.png': svg(placed(fishColor('b2'), SAFE_FISH)),
  'android-icon-monochrome.png': svg(placed(fishSilhouette(), SAFE_FISH)),
  // The splash screen draws the fish on the app's blue, so it needs no background of its own.
  'splash-icon.png': svg(placed(fishColor('b3'), SAFE_FISH)),
};

mkdirSync(OUT, { recursive: true });
for (const [name, source] of Object.entries(files)) {
  const png = new Resvg(source, { fitTo: { mode: 'width', value: SIZE } }).render().asPng();
  writeFileSync(join(OUT, name), png);
  console.log(`${name}  ${SIZE}x${SIZE}  ${(png.length / 1024).toFixed(0)} KB`);
}
