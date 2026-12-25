// Material's shapes as distances from the centre, so any one can turn into any other.

const samples = 180;
const degrees = Math.PI / 180;

/** `[x, y, corner radius]` of one repeat, how many repeats, and whether every other one is mirrored. */
const polygons = {
  pentagon: [[[.5, -.009, .172]], 5],
  gem: [[[.499, 1.023, .241], [-.005, .792, .208], [.073, .258, .228], [.433, 0, .491]], 1, true],
  verySunny: [[[.5, 1.08, .085], [.358, .843, .085]], 8],
  cookie4: [[[1.237, 1.236, .258], [.5, .918, .233]], 4],
  cookie6: [[[.723, .884, .394], [.5, 1.099, .398]], 6],
  ghostish: [[[.5, 0, 1], [1, 0, 1], [1, 1.14, .254], [.575, .906, .253]], 1, true],
  clover4: [[[.5, .074, 0], [.725, -.099, .476]], 4, true],
  clover8: [[[.5, .036, 0], [.758, -.101, .209]], 8],
  burst: [[[.5, -.006, .006], [.592, .158, .006]], 12],
  softBurst: [[[.193, .277, .053], [.176, .055, .053]], 10],
  boom: [[[.457, .296, .007], [.5, -.051, .007]], 15],
  flower: [[[.37, .187, 0], [.416, .049, .381], [.479, .001, .095]], 8, true],
  puffyDiamond: [[[.87, .13, .146], [.818, .357, 0], [1, .332, .853]], 4, true],
  diamond: [[[.5, 1.096, .151], [.04, .5, .159]], 2],
  clamShell: [[[.171, .841, .159], [-.02, .5, .14], [.17, .159, .159]], 2],
  heart: [[[.5, .268, .016], [.792, -.066, .958], [1.064, .276, 1], [.501, .946, .129]], 1, true],
  arrow: [[[.5, .892, .313], [-.216, 1.05, .207], [.499, -.16, .215], [1.225, 1.06, .211]], 1],
  slanted: [[[.926, .97, .189], [-.021, .967, .187]], 2],
  square: [[[1, 1, .3]], 4],
  pill: [[[.961, .039, .426], [1.001, .428, 0], [1, .609, 1]], 2, true],
};
const star = (count, inner, round, turn = -90) => Array.from({ length: count * 2 }, (_, i) => {
  const angle = (i * 180 / count + turn) * degrees, r = i % 2 ? inner : 1;
  return [Math.cos(angle) * r, Math.sin(angle) * r, round];
});
const drawn = {
  sunny: star(8, .8, .15), cookie7: star(7, .75, .5), cookie9: star(9, .8, .5), cookie12: star(12, .8, .5),
  triangle: Array.from({ length: 3 }, (_, i) => [Math.cos((i * 120 - 90) * degrees), Math.sin((i * 120 - 90) * degrees), .2]),
  semicircle: [[-.8, -.5, 1], [.8, -.5, 1], [.8, .5, .2], [-.8, .5, .2]],
  arch: [[-.5, -.5, 1], [.5, -.5, 1], [.5, .5, .2], [-.5, .5, .2]],
};

/** Android's `customPolygon`: the points repeated around the middle of a unit square. */
function repeated(points, count, mirrored) {
  const polar = points.map(([x, y, r]) => [Math.atan2(y - .5, x - .5), Math.hypot(x - .5, y - .5), r]);
  const all = [];
  const add = (angle, distance, r) => all.push([Math.cos(angle) * distance, Math.sin(angle) * distance, r]);
  if (!mirrored) {
    for (let i = 0; i < count; i++) for (const [angle, distance, r] of polar) add(angle + i * 2 * Math.PI / count, distance, r);
    return all;
  }
  const section = Math.PI / count;
  for (let i = 0; i < count * 2; i++) polar.forEach((_, at) => {
    const index = i % 2 ? polar.length - 1 - at : at;
    if (i % 2 && index === 0) return;
    const [angle, distance, r] = polar[index];
    add(section * i + (i % 2 ? section - angle + 2 * polar[0][0] : angle), distance, r);
  });
  return all;
}

/** The outline with each corner rounded, as many short lines. */
function rounded(corners) {
  const n = corners.length;
  const parts = corners.map(([x, y, r], i) => {
    const toward = ([px, py]) => { const d = Math.hypot(px - x, py - y) || 1; return [(px - x) / d, (py - y) / d, d]; };
    const a = toward(corners[(i + n - 1) % n]), b = toward(corners[(i + 1) % n]);
    const cos = a[0] * b[0] + a[1] * b[1], sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    return { x, y, r, a, b, cut: sin < 1e-3 ? 0 : r * (cos + 1) / sin };
  });
  const points = [];
  parts.forEach((part, i) => {
    const before = parts[(i + n - 1) % n], after = parts[(i + 1) % n];
    const fit = Math.min(1, part.a[2] / (part.cut + before.cut || 1), part.b[2] / (part.cut + after.cut || 1));
    const cut = part.cut * fit, radius = part.r * fit;
    if (cut < 1e-4) { points.push([part.x, part.y]); return; }
    const start = [part.x + part.a[0] * cut, part.y + part.a[1] * cut], end = [part.x + part.b[0] * cut, part.y + part.b[1] * cut];
    let mid = [part.a[0] + part.b[0], part.a[1] + part.b[1]];
    const long = Math.hypot(...mid) || 1, away = Math.hypot(radius, cut);
    const centre = [part.x + mid[0] / long * away, part.y + mid[1] / long * away];
    const from = Math.atan2(start[1] - centre[1], start[0] - centre[0]);
    let sweep = Math.atan2(end[1] - centre[1], end[0] - centre[0]) - from;
    sweep = Math.atan2(Math.sin(sweep), Math.cos(sweep));
    for (let k = 0; k <= 16; k++) points.push([centre[0] + Math.cos(from + sweep * k / 16) * radius, centre[1] + Math.sin(from + sweep * k / 16) * radius]);
  });
  return points;
}

/** Fits a drawing into a square of side 2 around its middle. */
function fitted(points) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const half = Math.max(right - left, bottom - top) / 2;
  return points.map(([x, y]) => [(x - (left + right) / 2) / half, (y - (top + bottom) / 2) / half]);
}

function distances(points) {
  return Array.from({ length: samples }, (_, i) => {
    const angle = i * 2 * Math.PI / samples, dx = Math.cos(angle), dy = Math.sin(angle);
    let far = 0;
    points.forEach(([ax, ay], k) => {
      const [bx, by] = points[(k + 1) % points.length];
      const ex = bx - ax, ey = by - ay, cross = dx * ey - dy * ex;
      if (Math.abs(cross) < 1e-12) return;
      const t = (ax * ey - ay * ex) / cross, u = (ax * dy - ay * dx) / cross;
      if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) far = Math.max(far, t);
    });
    return far;
  });
}

const known = new Map();
/** Every shape {@link motionShape} knows by name. */
export const MOTION_SHAPES = Object.freeze(['circle', 'oval', ...Object.keys(polygons), ...Object.keys(drawn)]);

/** A shape: 180 distances from the middle to its edge, from the right and clockwise. A side of its square is 2. */
export function motionShape(name) {
  if (typeof name !== 'string') return name;
  if (!known.has(name)) {
    let shape;
    if (name === 'oval') shape = Array.from({ length: samples }, (_, i) => { const a = i * 2 * Math.PI / samples + Math.PI / 4; return .64 / Math.hypot(.64 * Math.cos(a), Math.sin(a)); });
    else if (Object.hasOwn(polygons, name)) shape = distances(fitted(rounded(repeated(...polygons[name]))));
    else if (Object.hasOwn(drawn, name)) shape = distances(fitted(rounded(drawn[name])));
    else shape = Array(samples).fill(1);
    known.set(name, shape);
  }
  return known.get(name);
}

/** A rounded box of any size as a shape, measured in its own pixels. */
export function boxShape(width, height, corner = 0) {
  const x = width / 2, y = height / 2, r = Math.min(corner, x, y);
  return Array.from({ length: samples }, (_, i) => {
    const angle = i * 2 * Math.PI / samples, dx = Math.abs(Math.cos(angle)), dy = Math.abs(Math.sin(angle));
    const flat = Math.min(dx > 1e-9 ? x / dx : Infinity, dy > 1e-9 ? y / dy : Infinity);
    if (flat * dx <= x - r || flat * dy <= y - r) return flat;
    const cx = x - r, cy = y - r, along = cx * dx + cy * dy;
    return along + Math.sqrt(Math.max(0, along * along - (cx * cx + cy * cy - r * r)));
  });
}

/** One shape part of the way to another. `t` may pass 1, for a spring. */
export const morphShape = (from, to, t) => { const a = motionShape(from), b = motionShape(to); return a.map((r, i) => Math.max(0, r + (b[i] - r) * t)); };

const directions = Array.from({ length: samples }, (_, i) => [Math.cos(i * 2 * Math.PI / samples), Math.sin(i * 2 * Math.PI / samples)]);
/** The points of a shape around `(x, y)`, turned by `turn` degrees. */
export function shapePoints(shape, { x = 0, y = 0, radius = 1, turn = 0 } = {}) {
  const c = Math.cos(turn * degrees), s = Math.sin(turn * degrees);
  return motionShape(shape).map((r, i) => {
    const [dx, dy] = directions[i];
    return [x + (dx * c - dy * s) * r * radius, y + (dx * s + dy * c) * r * radius];
  });
}
/** An SVG path. */
export const shapePath = (shape, place) => `M${shapePoints(shape, place).map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join('L')}Z`;
/**
 * A CSS `polygon()` for `clip-path`, in percent of the element, or in pixels with `unit: 'px'`. Two of
 * them always have the same number of points, so CSS and Web Animations can go from one to the other.
 */
export const shapeClip = (shape, { x = 50, y = 50, radius = 50, turn = 0, unit = '%' } = {}) =>
  `polygon(${shapePoints(shape, { x, y, radius, turn }).map(([px, py]) => `${px.toFixed(2)}${unit} ${py.toFixed(2)}${unit}`).join(',')})`;
