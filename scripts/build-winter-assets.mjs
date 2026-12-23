// Turns the originals in design/winter/ into the files the site uses (public/winter/).
// Run: node scripts/build-winter-assets.mjs
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const SRC = 'design/winter';
const OUT = 'public/winter';

async function load(name) {
  const { data, info } = await sharp(`${SRC}/${name}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
const image = ({ data, width, height }) => sharp(data, { raw: { width, height, channels: 4 } });

/** Makes the magenta background transparent and removes the pink fringe from the edges. */
function removeMagenta(img) {
  const d = img.data;
  const [kr, kg, kb] = [d[0], d[1], d[2]];          // the top-left pixel is background
  const key = Math.min(kr, kb) - kg;
  for (let i = 0; i < d.length; i += 4) {
    const magenta = Math.min(d[i], d[i + 2]) - d[i + 1];
    const alpha = 1 - Math.min(1, Math.max(0, (magenta - 12) / (key - 40)));
    if (alpha === 1) continue;
    if (alpha < 0.04) { d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0; continue; }
    d[i]     = Math.max(0, Math.min(255, (d[i]     - (1 - alpha) * kr) / alpha));
    d[i + 1] = Math.max(0, Math.min(255, (d[i + 1] - (1 - alpha) * kg) / alpha));
    d[i + 2] = Math.max(0, Math.min(255, (d[i + 2] - (1 - alpha) * kb) / alpha));
    d[i + 3] = Math.round(alpha * 255);
  }
  return img;
}

function crop(img, left, top, width, height) {
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const from = ((top + y) * img.width + left) * 4;
    img.data.copy(data, y * width * 4, from, from + width * 4);
  }
  return { data, width, height };
}

/** Removes the fully transparent rows above and below the picture. */
function trimRows(img) {
  const used = y => { for (let x = 0; x < img.width; x++) if (img.data[(y * img.width + x) * 4 + 3] > 40) return true; return false; };
  let top = 0, bottom = img.height - 1;
  while (!used(top)) top++;
  while (!used(bottom)) bottom--;
  return crop(img, 0, top, img.width, bottom - top + 1);
}

/** The picture followed by its mirror image: the two ends always match, so it can repeat forever. */
function mirrorLoop(img) {
  const { width, height, data } = img;
  const out = Buffer.alloc(width * 2 * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      data.copy(out, (y * width * 2 + x) * 4, from, from + 4);
      data.copy(out, (y * width * 2 + (width * 2 - 1 - x)) * 4, from, from + 4);
    }
  }
  return { data: out, width: width * 2, height };
}

/** For a pattern that already repeats (the guardrail posts): cut a whole number of repeats and soften the joint. */
function cutLoop(img, left, width, overlap) {
  const out = crop(img, left, 0, width, img.height);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < overlap; x++) {
      const t = x / overlap;                           // 0 = what follows the cut, 1 = the cut itself
      const next = (y * img.width + left + width + x) * 4, at = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) out.data[at + c] = Math.round(img.data[next + c] * (1 - t) + out.data[at + c] * t);
    }
  }
  return out;
}

/** Repeatable random numbers and smooth noise, so every build gives the same dirt. */
function seeded(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function noise(seed, cellX, cellY = cellX) {
  const at = (x, y) => seeded((x * 73856093) ^ (y * 19349663) ^ seed)();
  const smooth = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = x / cellX, gy = y / cellY, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = smooth(gx - x0), ty = smooth(gy - y0);
    const mix = (a, b, t) => a + (b - a) * t;
    return mix(mix(at(x0, y0), at(x0 + 1, y0), tx), mix(at(x0, y0 + 1), at(x0 + 1, y0 + 1), tx), ty);
  };
}
const clamp = v => Math.max(0, Math.min(1, v));
const blend = (d, i, colour, t) => { for (let c = 0; c < 3; c++) d[i + c] = d[i + c] * (1 - t) + colour[c] * t; };

const WHEELS = [[355, 577], [1436, 577]];
const WHEEL_RADIUS = 110;

/** Turns the clean studio car into one that has been driving through a winter day. */
function weather(car) {
  const { data: d, width, height } = car;
  const clumps = noise(11, 90, 45), grain = noise(23, 3), streaks = noise(37, 110, 5), speck = seeded(5);

  // overcast light: blacks are never pure black outdoors, and the light is cold
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.min(255, 4 + d[i] * 0.97); d[i + 1] = Math.min(255, 6 + d[i + 1] * 0.975); d[i + 2] = Math.min(255, 10 + d[i + 2] * 0.98);
  }

  for (let x = 0; x < width; x++) {
    let top = 0;
    while (top < height && d[(top * width + x) * 4 + 3] < 128) top++;
    for (let y = top; y < height; y++) {
      const i = (y * width + x) * 4;
      if (!d[i + 3]) continue;
      // the bright sky catches the upper edges; a little snow has settled on the boot and the back of the roof
      blend(d, i, [190, 205, 228], 0.55 * Math.exp(-(y - top) / 5));
      if (x < 640 && y - top < 7 * clamp((clumps(x, 0) - 0.35) * 3)) blend(d, i, [226, 232, 242], 0.85);

      // the paint only: the wheels spin, so dirt on them would look stuck to the glass
      if (WHEELS.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < 122)) continue;
      const low = clamp((y - 500) / 165);
      // spray collects behind each wheel (the car drives to the right)
      const behind = Math.max(...WHEELS.map(([cx, cy]) => {
        const back = cx - x;
        return back > 0 ? clamp(1 - back / 330) * clamp(1 - Math.abs(y - cy) / 130) : 0;
      }));
      const dirt = clamp(low ** 1.8 * 0.8 + behind * 0.45) * clamp(0.45 + clumps(x, y) * 0.6 + (grain(x, y) - 0.5) * 0.5 + (streaks(x, y) - 0.5) * 0.4);
      blend(d, i, [126, 127, 130], dirt * 0.4);
      if (speck() < dirt * 0.022) blend(d, i, [214, 221, 232], 0.25 + speck() * 0.45);
      // film grain, like the other pictures
      const g = (speck() - 0.5) * 9;
      for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, d[i + c] + g * 0.7));
    }
  }
  return car;
}

/** White where the car is glossy (paint and dark glass): the page scrolls a faint reflection of the trees inside it. */
function glossMask(car) {
  const out = Buffer.alloc(car.data.length);
  for (let y = 0; y < car.height; y++) for (let x = 0; x < car.width; x++) {
    const i = (y * car.width + x) * 4, d = car.data;
    const dark = clamp((110 - (d[i] + d[i + 1] + d[i + 2]) / 3) / 60);
    const wheel = WHEELS.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < 135);
    const driver = x > 800 && x < 1100 && y > 240 && y < 450;
    out[i] = out[i + 1] = out[i + 2] = 255;
    out[i + 3] = wheel || driver ? 0 : d[i + 3] * dark * clamp((640 - y) / 60);
  }
  return { data: out, width: car.width, height: car.height };
}

const save = (img, name, quality = 86) => image(img).webp({ quality, alphaQuality: 90 }).toFile(`${OUT}/${name}.webp`)
  .then(i => console.log(name.padEnd(12), `${i.width}x${i.height}`, `${Math.round(i.size / 1024)} KB`));

/** A square of random light and dark specks, laid over the whole screen as film grain. */
function noiseTile(size) {
  const random = seeded(99), data = Buffer.alloc(size * size * 4);
  for (let i = 0; i < data.length; i += 4) {
    const v = random() * 2 - 1;                          // below 0 darkens, above 0 lightens
    data[i] = data[i + 1] = data[i + 2] = v > 0 ? 255 : 0;
    data[i + 3] = Math.round(Math.abs(v) ** 1.5 * 255);
  }
  return { data, width: size, height: size };
}

await mkdir(OUT, { recursive: true });
await save(mirrorLoop(await load('sky')), 'sky', 80);
await save(mirrorLoop(trimRows(removeMagenta(await load('mountains')))), 'mountains');
await save(mirrorLoop(trimRows(removeMagenta(await load('forest')))), 'forest');
await save(cutLoop(trimRows(removeMagenta(await load('guardrail'))), 100, 1621, 24), 'guardrail');
await save(mirrorLoop(trimRows(removeMagenta(await load('road')))), 'road');

// The car, and its two wheels as separate round pictures that the page spins on top of it
const car = weather(removeMagenta(await load('car')));
await save(car, 'car', 92);
await save(glossMask(car), 'car-gloss');
await image(noiseTile(192)).png({ compressionLevel: 9 }).toFile(`${OUT}/noise.png`);
for (const [name, cx, cy] of [['wheel-rear', ...WHEELS[0]], ['wheel-front', ...WHEELS[1]]]) {
  const size = WHEEL_RADIUS * 2;
  const wheel = crop(car, cx - WHEEL_RADIUS, cy - WHEEL_RADIUS, size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x + 0.5 - WHEEL_RADIUS, y + 0.5 - WHEEL_RADIUS);
    wheel.data[(y * size + x) * 4 + 3] *= Math.max(0, Math.min(1, WHEEL_RADIUS - r));
  }
  await save(wheel, name, 92);
}

// ── the link preview picture: the same scene as the site, laid out once at 1200 x 630 (app/opengraph-image.tsx adds the name)
const W = 1200, H = 630, CAR = 760, ROAD = Math.round(CAR * 0.19);
/** A looping layer scaled to `height`, repeated to fill the width, with its lower edge `bottom` pixels above the bottom. */
async function strip(name, height, bottom) {
  const tile = await sharp(`${OUT}/${name}.webp`).resize({ height }).png().toBuffer();
  const { width } = await sharp(tile).metadata();
  const overlays = [];
  for (let left = 0; left < W; left += width) {
    overlays.push({ input: await sharp(tile).extract({ left: 0, top: 0, width: Math.min(width, W - left), height }).toBuffer(), left, top: H - bottom - height });
  }
  return overlays;
}
const carHeight = CAR / 2, carTop = H - Math.round(ROAD * 0.3 - CAR * 0.107) - carHeight;
const carPicture = await sharp(`${OUT}/car.webp`).resize(CAR, carHeight).png().toBuffer();
await sharp(await sharp(`${OUT}/sky.webp`).resize({ height: H }).extract({ left: 0, top: 0, width: W, height: H }).png().toBuffer())
  .composite([
    ...await strip('mountains', Math.round(CAR * 0.52), ROAD + Math.round(CAR * 0.12)),
    ...await strip('forest', Math.round(CAR * 0.34), ROAD - Math.round(CAR * 0.01)),
    ...await strip('road', ROAD, 0),
    ...await strip('guardrail', Math.round(CAR * 0.085), ROAD - Math.round(CAR * 0.012)),
    { input: await sharp(carPicture).extract({ left: 0, top: 0, width: CAR, height: Math.min(carHeight, H - carTop) }).toBuffer(), left: (W - CAR) / 2, top: carTop },
  ])
  .jpeg({ quality: 86 }).toFile('assets/og-winter.jpg')
  .then(i => console.log('og-winter', `${i.width}x${i.height}`, `${Math.round(i.size / 1024)} KB`));
