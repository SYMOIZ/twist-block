import './style.css';
import { CONFIG } from './config.js';
import { GAMES } from './games/index.js';
import { THEMES } from './themes.js';
import { LEVEL_COUNT, parseSave, totalStars, gameStars, isLevelOpen, nextLevel, isThemeOwned, activeTheme, record } from './progress.js';
// Paid themes are sold only in the Android hub app.
const createBilling = () => ({ available: false, price: () => null });
import { createStage } from './stage.js';
import { unlock, tone, setMuted } from './audio.js';

const ui = document.getElementById('ui');
const read = () => { try { return localStorage.getItem(CONFIG.saveKey); } catch { return null; } };
const save = parseSave(read());
const persist = () => { try { localStorage.setItem(CONFIG.saveKey, JSON.stringify(save)); } catch { /* storage blocked */ } };
const themes = THEMES.filter((t) => CONFIG.premium || t.kind !== 'premium');
const solo = GAMES.length === 1;

let stage;
try {
  stage = createStage(document.getElementById('game'));
} catch (error) {
  ui.innerHTML = '<section class="screen"><h1>3D is unavailable</h1><p>Turn on hardware acceleration or try another browser.</p></section>';
  throw error;
}

const views = new Map();
let screen = 'home';
let game = GAMES[0]; // the game being played or browsed
let view = null; // what is drawn behind the screen
let level = null; // the level in play, null on menus
let previewId = null;
let notice = '';
const keys = new Set();
let pointerId = null;

function mount(g) {
  if (!views.has(g.id)) views.set(g.id, g.mount(stage));
  return views.get(g.id);
}

function fit() {
  stage.resize();
  if (!view) return;
  view.camera.aspect = innerWidth / innerHeight;
  view.resize(view.camera.aspect);
  view.camera.updateProjectionMatrix();
}

function backdrop() {
  level = null;
  view = mount(GAMES[0]);
  view.preview();
  fit();
}

const billing = createBilling(THEMES.filter((t) => t.product).map((t) => t.product), (product) => {
  if (!save.owned.includes(product)) save.owned.push(product);
  persist();
});

const starRow = (n) => `<span class="stars" aria-label="${n} of 3 stars">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
const header = (title, back) => `<header><button class="icon" data-go="${back}" aria-label="Back">‹</button><h2>${title}</h2><span class="chip">★ ${totalStars(save)}</span></header>`;
const card = (g, cls) => `<button class="card ${cls}" data-game="${g.id}"><i aria-hidden="true">${g.icon}</i><b>${g.name}</b><span>Level ${nextLevel(save, g.id)} · ★ ${gameStars(save, g.id)}/${LEVEL_COUNT * 3}</span></button>`;
const unlockedThemes = () => themes.filter((t) => isThemeOwned(save, t)).length;
const themeCard = () => `<button class="card" data-go="themes"><b>Themes</b><span>${unlockedThemes()} of ${themes.length} unlocked</span></button>`;

const SCREENS = {
  home: () => `<section class="screen home">
    <div class="top"><span class="chip">★ ${totalStars(save)} / ${GAMES.length * LEVEL_COUNT * 3}</span><button class="icon" data-go="settings" aria-label="Settings">⚙</button></div>
    <div class="spacer"></div>
    <h1>${CONFIG.title}</h1>
    ${solo ? `<button class="card feature" data-game="${game.id}"><b>${game.about}</b><span>Level ${nextLevel(save, game.id)} of ${LEVEL_COUNT}</span><strong>Play ›</strong></button>${themeCard()}`
    : `<div class="games">${GAMES.map((g, i) => card(g, i === 0 ? 'wide' : '')).join('')}</div>${themeCard()}`}
  </section>`,
  levels: () => `<section class="screen">${header(game.name, 'home')}
    <ol class="path">${game.levels.map((l) => {
    const open = isLevelOpen(save, game.id, l.number);
    return `<li style="--x:${Math.round(Math.sin(l.number * 0.9) * 90)}px"><button class="node ${l.number === nextLevel(save, game.id) ? 'current' : ''}" data-level="${l.number}" ${open ? '' : 'disabled'} aria-label="Level ${l.number}${open ? '' : ', locked'}">${open ? l.number : '🔒'}</button>${starRow(save.stars[game.id]?.[l.number] ?? 0)}<small>${game.describe(l)}</small></li>`;
  }).join('')}</ol></section>`,
  themes: () => `<section class="screen">${header('Themes', 'home')}
    <div class="list">${themes.map((t) => {
    const owned = isThemeOwned(save, t);
    const price = t.product && billing.price(t.product);
    let action;
    if (save.theme === t.id && owned) action = '<span class="chip">In use</span>';
    else if (owned) action = `<button data-use="${t.id}">Use</button>`;
    else if (t.kind === 'stars') action = `<span class="chip">★ ${t.stars} to unlock</span>`;
    else action = billing.available ? `<button data-buy="${t.product}">${price ? `Buy ${price}` : 'Buy'}</button>` : '<span class="chip">In the Android app</span>';
    return `<article class="theme ${previewId === t.id ? 'previewing' : ''}"><button class="swatch" data-preview="${t.id}" style="--a:${t.sea};--b:${t.fish};--c:${t.jelly};--d:${t.sand}" aria-label="Preview ${t.name}"></button><div><b>${t.name}</b><small>${t.kind === 'premium' ? 'Premium · one-time' : t.kind === 'stars' ? 'Earned by playing' : 'Free'}</small></div>${action}</article>`;
  }).join('')}</div>
    <p class="hint">${notice || 'Tap a round swatch to preview it behind this screen.'}</p>
    ${billing.available ? '<button class="ghost" data-restore>Restore purchases</button>' : ''}</section>`,
  settings: () => `<section class="screen">${header('Settings', 'home')}
    <div class="list"><button class="card" data-mute>${save.muted ? 'Sound: off' : 'Sound: on'}</button>
    <a class="card" href="./privacy.html">Privacy policy</a></div></section>`,
  play: () => `<div class="hud"><button class="icon" data-pause aria-label="Pause">Ⅱ</button><span class="chip" id="level"></span><span class="chip" id="goal"></span><span class="chip" id="extra"></span></div>
    <div class="progress"><i id="bar"></i></div><p class="hint" id="hint"></p><div class="meter" id="meter" hidden><i></i></div><div class="actions" id="actions"></div>`,
  paused: () => `<section class="modal"><h2>Paused</h2><button data-resume>Resume</button><button class="ghost" data-level="${level.number}">Restart</button><button class="ghost" data-go="levels">Level map</button></section>`,
  result: () => {
    const won = view.outcome === 'won';
    return `<section class="modal"><h2>${won ? 'All levels clear!' : 'So close!'}</h2>
      <div class="big">${starRow(won ? view.stars() : 0)}</div><p class="score">${view.score()}</p><p>${game.name} · Level ${level.number}</p>
      <button data-level="${level.number}">${won ? 'Replay' : 'Try again'}</button><button class="ghost" data-go="levels">Level map</button></section>`;
  },
};

function show(name) {
  screen = name;
  ui.innerHTML = SCREENS[name]();
  ui.className = name;
  keys.clear();
  if (name === 'play') hud(true);
  if (name === 'levels') ui.querySelector('.node.current')?.scrollIntoView({ block: 'center' });
}

function theme(value) {
  stage.applyTheme(value);
  document.documentElement.style.setProperty('--accent', value.accent);
  document.documentElement.style.setProperty('--sea', value.sea);
}

const set = (id, key, value) => {
  const el = document.getElementById(id);
  if (el && el[key] !== value) el[key] = value;
};

function hud(rebuild = false) {
  const h = view.hud();
  set('level', 'textContent', `Lv ${level.number}`);
  set('goal', 'textContent', h.goal);
  set('extra', 'textContent', h.extra);
  set('hint', 'textContent', h.hint ?? '');
  document.getElementById('bar').style.width = `${Math.max(0, Math.min(1, h.progress)) * 100}%`;
  const meter = document.getElementById('meter');
  meter.hidden = h.meter === undefined;
  if (!meter.hidden) meter.firstElementChild.style.height = `${h.meter * 100}%`;
  if (rebuild) document.getElementById('actions').innerHTML = (h.actions ?? []).map((a) => `<button class="ghost" data-act="${a.id}">${a.label}</button>`).join('');
}

/** A top banner that never blocks play. */
function toast(title, detail) {
  ui.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.innerHTML = `<b>${title}</b><span>${detail}</span>`;
  el.addEventListener('animationend', () => el.remove());
  ui.append(el);
}

function keep(stars) {
  record(save, game.id, level.number, stars, view.score());
  persist();
}

/** A cleared level rolls straight into the next one. */
function promote() {
  const stars = view.stars();
  const done = level.number;
  const before = themes.filter((t) => isThemeOwned(save, t));
  keep(stars);
  const unlocked = themes.find((t) => isThemeOwned(save, t) && !before.includes(t));
  level = game.levels[done];
  view.advance(level);
  hud(true);
  toast(`Level ${done} clear ${'★'.repeat(stars)}`, unlocked ? `${unlocked.name} theme unlocked!` : `Level ${level.number} · ${game.describe(level)} · faster!`);
  tone(990, 0.5);
  setTimeout(() => tone(1320, 0.4), 120);
}

function start(number) {
  if (!isLevelOpen(save, game.id, number)) return;
  unlock();
  level = game.levels[number - 1];
  view = mount(game);
  view.outcome = null;
  view.start(level);
  pointerId = null;
  fit();
  show('play');
}

function go(name) {
  if (screen === 'themes') { previewId = null; notice = ''; theme(activeTheme(save)); }
  if (name !== 'play' && name !== 'paused' && level) backdrop();
  show(name);
}

function back() {
  if (screen === 'play') show('paused');
  else if (screen === 'paused') show('play');
  else if (screen === 'result') go('levels');
  else if (screen !== 'home') go('home');
}

ui.addEventListener('click', async (e) => {
  const el = e.target.closest('button');
  if (!el) return;
  const d = el.dataset;
  unlock();
  if (d.go) go(d.go);
  else if (d.game) { game = GAMES.find((g) => g.id === d.game); go('levels'); }
  else if (d.level) start(Number(d.level));
  else if (d.act) { view.act(d.act); el.blur(); }
  else if ('pause' in d) show('paused');
  else if ('resume' in d) show('play');
  else if ('mute' in d) { save.muted = !save.muted; setMuted(save.muted); persist(); show('settings'); }
  else if (d.preview) { previewId = d.preview; theme(THEMES.find((t) => t.id === d.preview)); show('themes'); }
  else if (d.use) { save.theme = d.use; previewId = null; persist(); theme(activeTheme(save)); show('themes'); }
  else if (d.buy) { notice = (await billing.buy(d.buy)) ?? ''; if (screen === 'themes') show('themes'); }
  else if ('restore' in d) { await billing.restore(); notice = 'Purchases checked.'; if (screen === 'themes') show('themes'); }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'play' || screen === 'paused') back(); return; }
  if (screen !== 'play') return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
  if (!e.repeat) view.key?.(e.code, e.shiftKey);
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); if (screen === 'play') view.keyUp?.(e.code); });

const pointer = (type, e) => view.pointer?.(type, e.clientX, e.clientY);
window.addEventListener('pointerdown', (e) => {
  if (screen !== 'play' || pointerId !== null || e.target.closest('button')) return;
  pointerId = e.pointerId;
  unlock();
  pointer('down', e);
});
window.addEventListener('pointermove', (e) => { if (screen === 'play' && e.pointerId === pointerId) pointer('move', e); });
for (const [type, name] of [['pointerup', 'up'], ['pointercancel', 'cancel']]) {
  window.addEventListener(type, (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    if (level) pointer(name, e);
  });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') show('paused'); });
window.addEventListener('resize', fit);

const SOUNDS = {
  good: () => tone(720),
  bad: () => { tone(110, 0.4, 'sawtooth'); navigator.vibrate?.(120); },
  tick: () => tone(220, 0.05, 'square', 0.05),
};

let last = performance.now();
let time = 0;
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const frozen = screen === 'paused' || screen === 'result';
  if (screen !== 'paused') time += dt;
  if (screen === 'play') {
    for (const event of view.update(dt, keys)) {
      SOUNDS[event]?.();
      if (event === 'won' && level.number < LEVEL_COUNT) {
        promote();
        break;
      }
      if (event === 'won' || event === 'lost') {
        view.outcome = event;
        keep(event === 'won' ? view.stars() : 0);
        if (event === 'won') tone(990, 0.6);
        view.draw(time, 0);
        show('result');
        break;
      }
    }
    if (screen === 'play') hud();
  }
  view.draw(time, frozen ? 0 : dt);
  stage.render(view.scene, view.camera);
  requestAnimationFrame(loop);
}

setMuted(save.muted);
theme(activeTheme(save));
backdrop();
show('home');
requestAnimationFrame(loop);

// Read-only hook for the browser smoke test.
window.__game = {
  get screen() { return screen; },
  get info() {
    return level ? { game: game.id, level: level.number, ...view.info() } : null;
  },
};
