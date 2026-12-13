import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, record, isLevelOpen, isThemeOwned, activeTheme } from '../src/progress.js';
import { THEMES } from '../src/themes.js';

test('levels open one by one, per game, keeping the best result', () => {
  const save = freshSave();
  assert.equal(isLevelOpen(save, 'tide', 2), false);
  record(save, 'tide', 1, 3, 100);
  record(save, 'tide', 1, 1, 40);
  assert.equal(isLevelOpen(save, 'tide', 2), true);
  assert.equal(isLevelOpen(save, 'mow', 2), false);
  assert.equal(save.stars.tide[1], 3);
  assert.equal(save.best.tide[1], 100);
});

test('themes unlock by stars from any game or by purchase', () => {
  const save = freshSave();
  const lagoon = THEMES.find((t) => t.id === 'lagoon');
  const candy = THEMES.find((t) => t.id === 'candy');
  assert.equal(isThemeOwned(save, lagoon), false);
  record(save, 'tide', 1, 3, 0);
  record(save, 'mow', 1, 3, 0);
  record(save, 'cube', 1, 3, 0);
  record(save, 'gorge', 1, 3, 0);
  assert.equal(isThemeOwned(save, lagoon), true);
  assert.equal(isThemeOwned(save, candy), false);
  save.theme = 'candy';
  assert.equal(activeTheme(save).id, 'reef');
  save.owned.push('theme_candy');
  assert.equal(activeTheme(save).id, 'candy');
});

