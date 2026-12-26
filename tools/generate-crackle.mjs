// Generates the raku crackle texture (Node.js 20 or later, no dependency):
//   node tools/generate-crackle.mjs [seed]
// Writes crackle-light.svg to branding/textures/ (master) and website/assets/images/
// (published copy). Dark blue cracks for the light glaze blue; the crackle is never used on a dark ground.
//
// The glaze cracks like the real one: each new crack splits a large cell across its
// short side and stops square on the cracks already there. Cells therefore stay chunky
// (4 to 6 sides) and junctions stay near 90 degrees. Everything is computed on a torus
// (coordinates wrap at TILE), so the tile repeats without a seam.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const TILE = 960;

/* ---------- SETTINGS ---------- */
const SEED = 7;
const COLORS = ["#0b2f6b", "#1d4f96", "#1d4f96"];   // brighter than the brand navy: thin or washed-out navy looks grey
const OPACITIES = [0.52, 0.34, 0.2];   // primary, secondary, hairline
// The crackle only shows in these soft patches and fades out around them: [x, y, radius, strength].
// Even coverage looks like a mosaic, large bare areas look empty. The page length changes with the
// number of photos, so the patches are spread over the whole tile, never aimed at one section.
export const PATCHES = [
  [235, 55, 180, 1], [765, 70, 165, 0.85], [10, 300, 150, 0.85], [55, 640, 180, 1], [850, 690, 170, 1],
  [285, 885, 140, 0.7], [555, 480, 165, 0.65], [560, 850, 120, 0.55],
];
// One entry per level: primary, secondary, hairline.
const LEVELS = [
  { count: 72, step: 6, halfWidth: [0.85, 1.45], wobble: 0.16, bow: 0.07, bend: 26, candidates: 12 },
  { count: 150, step: 5, halfWidth: [0.4, 0.65], wobble: 0.15, bow: 0.04, bend: 18, candidates: 10 },
  { count: 420, step: 5, halfWidth: [0.3, 0.4], wobble: 0.13, bow: 0.04, bend: 11, candidates: 8 },
];
const HAIRLINE_STROKE = 0.7;

const RAYS = 24;         // directions looked at to measure a cell (even number)
const RAY_STEP = 16;
const RAY_MAX = 320;
const BUCKET = 32;       // spatial index; must exceed RAY_STEP + the longest step, and any `bend` + step
const BUCKETS = TILE / BUCKET;

const wrap = (d) => d - TILE * Math.round(d / TILE);
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function randomGenerator(seed) {   // mulberry32
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every crack segment drawn so far, looked up by position on the torus. */
function createNetwork() {
  const buckets = Array.from({ length: BUCKETS * BUCKETS }, () => []);
  const column = (v) => ((Math.floor(v / BUCKET) % BUCKETS) + BUCKETS) % BUCKETS;
  let size = 0;

  function* around(x, y, ignore) {
    const cx = column(x), cy = column(y);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const s of buckets[((cy + j + BUCKETS) % BUCKETS) * BUCKETS + ((cx + i + BUCKETS) % BUCKETS)]) {
          if (!ignore || !ignore(s.id)) yield s;
        }
      }
    }
  }

  return {
    get size() { return size; },
    add(x, y, dx, dy) {
      buckets[column(y) * BUCKETS + column(x)].push({ id: size++, x, y, dx, dy });
    },
    /** Fraction (0 to 1) of the move (dx, dy) at which it meets a crack, or null. */
    hit(x, y, dx, dy, ignore) {
      let first = null;
      for (const s of around(x, y, ignore)) {
        const cross = dx * s.dy - dy * s.dx;
        if (Math.abs(cross) < 1e-9) continue;
        const ox = wrap(s.x - x), oy = wrap(s.y - y);
        const t = (ox * s.dy - oy * s.dx) / cross;
        const u = (ox * dy - oy * dx) / cross;
        if (t > 1e-6 && t <= 1 && u >= 0 && u <= 1 && (first === null || t < first)) first = t;
      }
      return first;
    },
    /** Vector to the nearest crack closer than `radius`, or null. */
    nearest(x, y, radius, ignore) {
      let best = null, distance = radius;
      for (const s of around(x, y, ignore)) {
        const px = wrap(s.x - x), py = wrap(s.y - y);
        const t = Math.min(1, Math.max(0, -(px * s.dx + py * s.dy) / (s.dx * s.dx + s.dy * s.dy)));
        const dx = px + t * s.dx, dy = py + t * s.dy, d = Math.hypot(dx, dy);
        if (d < distance) { distance = d; best = [dx, dy]; }
      }
      return best;
    },
  };
}

/** The cell seen from (x, y): its size (longest chord), its centre and the free length in each direction. */
function measureCell(network, x, y) {
  const lengths = [];
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * 2 * Math.PI, dx = Math.cos(a) * RAY_STEP, dy = Math.sin(a) * RAY_STEP;
    let steps = 0, t = null;
    while (t === null && steps * RAY_STEP < RAY_MAX) {
      t = network.hit(x + dx * steps, y + dy * steps, dx, dy);
      steps += t === null ? 1 : t;
    }
    lengths.push(steps * RAY_STEP);
  }
  let area = 0, cx = 0, cy = 0;
  lengths.forEach((r, i) => {
    const a = (i / RAYS) * 2 * Math.PI;
    area += r * r;
    cx += r ** 3 * Math.cos(a);
    cy += r ** 3 * Math.sin(a);
  });
  const size = Math.max(...lengths.slice(RAYS / 2).map((r, i) => r + lengths[i]));
  return { size, x: x + (2 / 3) * (cx / area), y: y + (2 / 3) * (cy / area), lengths };
}

export function crackle(seed) {
  const random = randomGenerator(seed);
  const spread = () => random() - 0.5;
  const network = createNetwork();
  const cracks = [];

  /** Grows one half of a crack until it meets the network; returns its points. */
  function grow(start, heading, level, born, isFirstHalf) {
    let [x, y] = start, wobble = 0, bow = 0;
    const points = [];
    for (let k = 0; k < 4000; k++) {
      // The segments touching the tip must not stop it.
      const ignore = (id) => id >= born &&
        (id >= network.size - 2 || (!isFirstHalf && k < 3 && id < born + 3));
      wobble = wobble * 0.8 + spread() * 2 * level.wobble;
      if (random() < level.step / 45) bow = spread() * level.bow;   // new curve every 45 px or so
      heading += bow;
      const near = network.nearest(x, y, level.bend, ignore);
      if (near) {   // land square on the crack ahead
        const da = turn(heading, Math.atan2(near[1], near[0]));
        if (Math.abs(da) < 1.4) heading += da * 0.35;
      }
      const dx = Math.cos(heading + wobble) * level.step, dy = Math.sin(heading + wobble) * level.step;
      const t = network.hit(x, y, dx, dy, ignore);
      const f = t ?? 1;
      network.add(x, y, dx * f, dy * f);
      x += dx * f; y += dy * f;
      points.push([x, y]);
      if (t !== null) return points;
    }
    throw new Error("A crack never closed: try another seed");
  }

  /** Point and heading that split a large cell across its short side. */
  function chooseCut(level) {
    let cell = null;
    for (let i = 0; i < level.candidates; i++) {
      const c = measureCell(network, random() * TILE, random() * TILE);
      if (!cell || c.size > cell.size) cell = c;
    }
    cell = measureCell(network, cell.x, cell.y);
    let best = Infinity, heading = 0;
    for (let i = 0; i < RAYS / 2; i++) {
      const length = (cell.lengths[i] + cell.lengths[i + RAYS / 2]) * (1 + 0.3 * random());
      if (length < best) { best = length; heading = (i / RAYS) * 2 * Math.PI; }
    }
    return { start: [cell.x, cell.y], heading: heading + spread() * 0.5 };
  }

  LEVELS.forEach((level, index) => {
    for (let i = 0; i < level.count; i++) {
      const { start, heading } = chooseCut(level);
      const born = network.size;
      const ahead = grow(start, heading, level, born, true);
      const behind = grow(start, heading + Math.PI, level, born, false);
      const pts = [...behind.reverse(), start, ...ahead];
      cracks.push({ level: index, pts, w: halfWidths(pts.length, level) });
    }
  });

  /** Slow noise, sometimes a taper towards one end, a slight swelling at the junctions. */
  function halfWidths(n, level) {
    const [min, max] = level.halfWidth;
    const base = min + (max - min) * random(), phase1 = random() * 7, phase2 = random() * 7;
    const taper = random() < 0.5, fromStart = random() < 0.5;
    return Array.from({ length: n }, (_, k) => {
      const s = k * level.step, u = k / (n - 1);
      let w = base * (1 + 0.2 * Math.sin(s / 43 + phase1) + 0.12 * Math.sin(s / 15 + phase2));
      if (taper) w *= 0.5 + 0.5 * (fromStart ? u : 1 - u);
      return w * (1 + 0.35 * Math.exp(-Math.min(k, n - 1 - k) * level.step / 6));
    });
  }

  return cracks;
}

/* ---------- SVG ---------- */
const round = (v) => +v.toFixed(1);

function relativePath(points) {
  let x = round(points[0][0]), y = round(points[0][1]), path = `M${x} ${y}l`;
  points.slice(1).forEach((p, i) => {
    const dx = round(round(p[0]) - x), dy = round(round(p[1]) - y);
    path += (i > 0 && dx >= 0 ? " " : "") + dx + (dy >= 0 ? " " : "") + dy;
    x = round(p[0]); y = round(p[1]);
  });
  return path.replace(/(^|[l -])0\./g, "$1.");
}

function outline(points, halfWidth) {
  const left = [], right = [];
  points.forEach(([x, y], i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / length) * halfWidth[i], ny = ((b[0] - a[0]) / length) * halfWidth[i];
    left.push([x + nx, y + ny]);
    right.push([x - nx, y - ny]);
  });
  return relativePath([...left, ...right.reverse()]) + "z";
}

/** Every patch at the tile offsets where it reaches into the tile. */
function patchCopies() {
  const offsets = [-TILE, 0, TILE];
  return PATCHES.flatMap(([x, y, r, strength]) => offsets.flatMap((ox) => offsets.map((oy) => [x + ox, y + oy, r, strength])))
    .filter(([x, y, r]) => x > -r && x < TILE + r && y > -r && y < TILE + r);
}

// Decided per crack on the torus, so that both sides of a tile edge get the same cracks
const inPatch = ({ pts }) => pts.some(([x, y]) => PATCHES.some(([px, py, r]) => Math.hypot(wrap(x - px), wrap(y - py)) < r));

/** The crack at every tile offset where it is visible in the tile. */
function copies({ pts }) {
  const margin = 5, visible = (axis) => {
    const values = pts.map((p) => p[axis]), min = Math.min(...values), max = Math.max(...values), out = [];
    for (let k = Math.ceil((-margin - max) / TILE); min + k * TILE < TILE + margin; k++) out.push(k * TILE);
    return out;
  };
  const ys = visible(1);
  return visible(0).flatMap((ox) => ys.map((oy) => pts.map(([x, y]) => [x + ox, y + oy])));
}

export function svg(cracks, colors, opacities) {
  const patches = patchCopies();
  const layers = [2, 1, 0].map((level) => {
    const hairline = level === 2;
    const d = cracks.filter((c) => c.level === level && inPatch(c)).flatMap((c) => copies(c).map((pts) => hairline
      ? relativePath(pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1))
      : outline(pts, c.w))).join("");
    const paint = hairline
      ? `fill="none" stroke="${colors[level]}" stroke-width="${HAIRLINE_STROKE}"`
      : `fill="${colors[level]}"`;
    return `<path ${paint} opacity="${opacities[level]}" d="${d}"/>`;
  });
  const fade = `<radialGradient id="f"><stop offset=".35" stop-color="#fff"/><stop offset=".7" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  const circles = patches.map(([x, y, r, strength]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#f)" opacity="${strength}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}">`
    + `<defs>${fade}<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${TILE}" height="${TILE}">${circles}</mask></defs>`
    + `<g mask="url(#m)">${layers.join("")}</g></svg>\n`;
}

/* ---------- Command line ---------- */
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const text = svg(crackle(Number(process.argv[2]) || SEED), COLORS, OPACITIES);
  for (const folder of ["branding/textures", "website/assets/images"]) {
    writeFileSync(new URL(`../${folder}/crackle-light.svg`, import.meta.url), text);
  }
  console.log(`crackle-light.svg: ${Math.round(text.length / 1024)} KB`);
}
