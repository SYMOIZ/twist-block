// An n×n×n cube as a list of stickers. Coordinates are doubled so they stay integers.
export const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

// Early levels need one or two turns; later ones are deeper with less time per turn.
export const LEVELS = Array.from({ length: 20 }, (_, i) => {
  const size = i < 4 ? 2 : i < 16 ? 3 : 4;
  const depth = i < 4 ? i + 1 : i < 16 ? 2 + Math.floor((i - 4) / 2) : i - 13;
  return { number: i + 1, size, depth, seconds: Math.round(20 + depth * (14 - i * 0.4)) };
});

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

/** Outer-face turns, never the same face twice running. */
export function scramble(n, count, random = Math.random) {
  const moves = [];
  while (moves.length < count) {
    const axis = Math.floor(random() * 3);
    const layer = (random() < 0.5 ? 1 : -1) * (n - 1);
    const last = moves.at(-1);
    if (last && last.axis === axis && last.layer === layer) continue;
    moves.push({ axis, layer, dir: random() < 0.5 ? 1 : -1 });
  }
  return moves;
}

export const inverse = (m) => ({ ...m, dir: -m.dir });

export const starsFor = (level, turns) => (turns <= level.depth ? 3 : turns <= level.depth * 2 ? 2 : 1);
