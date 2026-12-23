/** Snow resting on the cards of the inner pages. It is drawn on the snow canvas, so no page needs to be edited and nothing clips it. */

/** A card: a rounded box (not a pill) that is big enough and has something to see, a frosted or filled background or a border. */
function isCard(el: HTMLElement) {
  if (el.offsetWidth < 140 || el.offsetHeight < 48 || /^(INPUT|TEXTAREA|SELECT|IMG)$/.test(el.tagName)) return false;
  const style = getComputedStyle(el);
  const radius = parseFloat(style.borderTopLeftRadius);
  if (radius < 10 || radius > 26) return false;
  return style.backdropFilter !== 'none' || style.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(style.borderTopWidth) > 0;
}

/** The cards of the open page. A box inside a card gets no snow of its own. */
export function findCards() {
  const cards: HTMLElement[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('.section-wrapper *')) {
    if (!cards.some(card => card.contains(el)) && isCard(el)) cards.push(el);
  }
  return cards;
}

/** How the snow lies on one card. Chosen once per card, at random, so no two look alike and none of them flickers. */
interface Shape {
  overLeft: number; overRight: number;        // how far the snow sticks out past the sides
  dropLeft: number; dropRight: number;        // how far it sags over each corner
  height: number; depth: number;              // average thickness above and below the edge
  side: 'left' | 'right'; run: number;        // one side border has snow lying down it, this share of the card's height
  waves: number[]; phases: number[];
  drips: { at: number; size: number; length: number }[];   // lumps hanging down; "at" is a share of the width
}

const shapes = new WeakMap<HTMLElement, Shape>();
const random = (min: number, max: number) => min + Math.random() * (max - min);

function shapeOf(card: HTMLElement) {
  let shape = shapes.get(card);
  if (!shape) {
    shape = {
      overLeft: random(4, 8), overRight: random(4, 8),
      dropLeft: random(3, 8), dropRight: random(3, 8),
      side: Math.random() < 0.5 ? 'left' : 'right', run: random(0.2, 0.3),
      height: random(3.5, 7), depth: random(2.5, 5),
      waves: [random(8, 16), random(20, 38), random(45, 90)],
      phases: [random(0, 7), random(0, 7), random(0, 7)],
      drips: Array.from({ length: Math.floor(random(1, 5)) }, () => ({ at: random(0.04, 0.96), size: random(5, 13), length: random(3, 10) })),
    };
    shapes.set(card, shape);
  }
  return shape;
}

export function drawSnowCaps(ctx: CanvasRenderingContext2D, cards: HTMLElement[], origin: DOMRect) {
  ctx.fillStyle = '#f4f8ff';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 2;
  for (const card of cards) {
    const box = card.getBoundingClientRect();
    const top = box.top;
    if (box.width <= 0 || top < -20 || top > window.innerHeight) continue;
    // scrolled out of its own list, or covered by a popup or the Back button: no snow there
    const onTop = document.elementFromPoint(box.left + box.width / 2, top + 4);
    if (!onTop || !card.contains(onTop)) continue;

    const s = shapeOf(card);
    const start = -s.overLeft, end = box.width + s.overRight;    // measured from the card's left side
    const corner = parseFloat(getComputedStyle(card).borderTopLeftRadius) + 6;
    // thins to a rounded tip at both ends
    const taper = (x: number) => Math.sqrt(Math.max(0, Math.min(1, (x - start) / 14, (end - x) / 14)));
    // near a corner the whole layer bends down with it
    const sag = (x: number) =>
      s.dropLeft * Math.max(0, (corner - x) / (corner - start)) ** 2 +
      s.dropRight * Math.max(0, (x - box.width + corner) / (end - box.width + corner)) ** 2;
    const wave = (x: number, i: number) => Math.sin(x / s.waves[i] + s.phases[i]);
    const above = (x: number) => taper(x) * Math.max(1.5, s.height + wave(x, 0) * 1.2 + wave(x, 1) * 1.8 + wave(x, 2) * 1.5);
    const below = (x: number) => taper(x) * (Math.max(1, s.depth + wave(x + 40, 0) * 1.4 + wave(x + 90, 1) * 1.6) +
      s.drips.reduce((sum, d) => sum + d.length * Math.exp(-(((x - d.at * box.width) / d.size) ** 2)), 0));

    const px = (x: number) => box.left + x - origin.left, py = (y: number) => top + y - origin.top;
    ctx.beginPath();
    ctx.moveTo(px(start), py(sag(start)));
    for (let x = start; x < end; x += 3) ctx.lineTo(px(x), py(sag(x) - above(x)));
    ctx.lineTo(px(end), py(sag(end)));
    for (let x = end; x > start; x -= 3) ctx.lineTo(px(x), py(sag(x) + below(x)));
    ctx.fill();

    // down one side border: it follows the rounded corner, then the straight side, getting thinner until it ends
    const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius);
    const [edge, inward, phase] = s.side === 'left' ? [0, 1, s.phases[0]] : [box.width, -1, s.phases[1]];
    {
      const length = box.height * s.run;
      // where the card's border is at depth y: further in while the corner is still curving
      const border = (y: number) => (y >= radius ? 0 : radius - Math.sqrt(radius * radius - (radius - y) ** 2));
      const thin = (y: number) => Math.max(0, 1 - y / length) ** 0.6;
      const outer = (y: number) => thin(y) * (5 + Math.sin(y / 9 + phase) * 1.6 + Math.sin(y / 23 + phase * 2) * 1.4);
      const inner = (y: number) => thin(y) * (4 + Math.sin(y / 7 + phase * 3) * 1.5 + Math.sin(y / 19 + phase) * 1.5);
      const at = (y: number, offset: number) => ctx.lineTo(px(edge + inward * (border(y) + offset)), py(y));
      ctx.beginPath();
      for (let y = 0; y < length; y += 3) at(y, -outer(y));
      at(length, 0);
      for (let y = length; y > 0; y -= 3) at(y, inner(y));
      at(0, inner(0));
      ctx.fill();
    }
  }
  ctx.shadowColor = 'transparent';
}
