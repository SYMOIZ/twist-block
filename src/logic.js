// An n×n×n cube as a list of stickers. Coordinates are doubled so they stay integers.
export const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export function createCube(n) {
  const stickers = [];
  const range = Array.from({ length: n }, (_, i) => 2 * i - (n - 1));
  FACES.forEach((normal, color) => {
    const axis = normal.findIndex((v) => v !== 0);
    for (const a of range) for (const b of range) {
      const pos = [a, b];
      pos.splice(axis, 0, normal[axis] * (n - 1));
      stickers.push({ pos, normal: [...normal], color });
    }
  });
  return { n, stickers };
}

/** Quarter turn of a vector around an axis; dir is +1 or -1. */
export function rotate(v, axis, dir) {
  const a = (axis + 1) % 3;
  const b = (axis + 2) % 3;
  const out = [...v];
  out[a] = -dir * v[b] || 0;
  out[b] = dir * v[a] || 0;
  return out;
}

export function turn(cube, { axis, layer, dir }) {
  for (const s of cube.stickers) {
    if (s.pos[axis] !== layer) continue;
    s.pos = rotate(s.pos, axis, dir);
    s.normal = rotate(s.normal, axis, dir);
  }
}

export function isSolved(cube) {
  const seen = new Map();
  return cube.stickers.every((s) => {
    const face = s.normal.join();
    if (!seen.has(face)) seen.set(face, s.color);
    return seen.get(face) === s.color;
  });
}

export function scramble(n, count = n * 8, random = Math.random) {
  const moves = [];
  while (moves.length < count) {
    const axis = Math.floor(random() * 3);
    const layer = 2 * Math.floor(random() * n) - (n - 1);
    const dir = random() < 0.5 ? 1 : -1;
    const last = moves.at(-1);
    if (last && last.axis === axis && last.layer === layer) continue;
    moves.push({ axis, layer, dir });
  }
  return moves;
}

export const inverse = (m) => ({ ...m, dir: -m.dir });
export const scoreFor = (n, moves, seconds) => Math.max(100, Math.round(n * n * 500 - moves * 5 - seconds * 2));
