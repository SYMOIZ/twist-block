import { THEMES } from './themes.js';

export const LEVEL_COUNT = 20;
export const freshSave = () => ({ stars: {}, best: {}, theme: 'reef', owned: [], muted: false });

export function parseSave(text) {
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object') return freshSave();
    const save = { ...freshSave(), ...data };
    // The first version had one game and stored its levels at the top.
    for (const key of ['stars', 'best']) if (Object.keys(save[key]).some((k) => /^\d+$/.test(k))) save[key] = { tide: save[key] };
    return save;
  } catch {
    return freshSave();
  }
}

export const gameStars = (save, game) => Object.values(save.stars[game] ?? {}).reduce((a, b) => a + b, 0);
export const totalStars = (save) => Object.keys(save.stars).reduce((sum, game) => sum + gameStars(save, game), 0);
export const isLevelOpen = (save, game, number) => number === 1 || (save.stars[game]?.[number - 1] ?? 0) > 0;
export function nextLevel(save, game) {
  for (let n = 1; n <= LEVEL_COUNT; n++) if (!save.stars[game]?.[n]) return n;
  return LEVEL_COUNT;
}

export function isThemeOwned(save, theme) {
  if (theme.kind === 'free') return true;
  if (theme.kind === 'stars') return totalStars(save) >= theme.stars;
  return save.owned.includes(theme.product);
}

export const activeTheme = (save) => {
  const theme = THEMES.find((t) => t.id === save.theme);
  return theme && isThemeOwned(save, theme) ? theme : THEMES[0];
};

/** Keeps the best stars and score for a level. */
export function record(save, game, number, stars, score) {
  save.stars[game] ??= {};
  save.best[game] ??= {};
  if (stars) save.stars[game][number] = Math.max(stars, save.stars[game][number] ?? 0);
  save.best[game][number] = Math.max(score, save.best[game][number] ?? 0);
}
