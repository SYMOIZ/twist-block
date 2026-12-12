import test from 'node:test';
import assert from 'node:assert/strict';
import { createCube, turn, isSolved, scramble, inverse } from '../src/logic.js';

test('every size starts solved with n² stickers per face', () => {
  for (const n of [2, 3, 4]) {
    const cube = createCube(n);
    assert.equal(cube.stickers.length, 6 * n * n);
    assert.ok(isSolved(cube));
  }
});

test('four quarter turns restore the cube, one does not', () => {
  const cube = createCube(3);
  const move = { axis: 0, layer: 2, dir: 1 };
  turn(cube, move);
  assert.equal(isSolved(cube), false);
  for (let i = 0; i < 3; i++) turn(cube, move);
  assert.ok(isSolved(cube));
});

test('undoing a scramble in reverse solves it', () => {
  const cube = createCube(4);
  const moves = scramble(4);
  for (const m of moves) turn(cube, m);
  for (const m of moves.reverse()) turn(cube, inverse(m));
  assert.ok(isSolved(cube));
});
