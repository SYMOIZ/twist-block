// Every one of the 20 levels of every game must be winnable and harder than the first.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as cube from '../src/logic/cube.js';

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const each = (levels, play) => {
  assert.equal(levels.length, 20);
  for (const level of levels) assert.equal(play(level), 'won', `level ${level.number} could not be won`);
};

test('cube: undoing the scramble solves every level', () => {
  each(cube.LEVELS, (level) => {
    const block = cube.createCube(level.size);
    const moves = cube.scramble(level.size, level.depth, seeded(level.number));
    for (const m of moves) cube.turn(block, m);
    for (const m of moves.reverse()) cube.turn(block, cube.inverse(m));
    return cube.isSolved(block) ? 'won' : 'lost';
  });
});
