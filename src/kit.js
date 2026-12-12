// Shared shell: renderer, screens, input, sound and best score.
import * as THREE from 'three';

export function start(config, createGame) {
  const $ = (id) => document.getElementById(id);
  const key = `${config.slug}-best`;
  const readBest = () => { try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; } };
  const writeBest = (n) => { try { localStorage.setItem(key, String(n)); } catch { /* private mode */ } };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true });
  } catch (error) {
    $('menu').innerHTML = '<h2>3D is unavailable</h2><p>This game needs WebGL. Turn on hardware acceleration or try another browser.</p>';
    throw error;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(config.sky);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#445566', 1.6));
  const sun = new THREE.DirectionalLight('#fff1d6', 1.6);
  sun.position.set(5, 10, 7);
  scene.add(sun);

  let state = 'menu';
  let score = 0;
  let ctx;
  let muted = false;
  let audio;
  const keys = new Set();

  function tone(freq, dur = 0.12, type = 'triangle', vol = 0.14) {
    if (!audio || muted) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  }

  function show(screen) {
    for (const id of ['menu', 'paused', 'over']) $(id).hidden = id !== screen;
    $('hud').hidden = screen === 'menu';
    const pad = $('pad');
    if (pad) pad.hidden = screen !== null;
    keys.clear();
  }

  ctx = {
    THREE, scene, camera, renderer, keys, tone,
    status: (text) => { $('status').textContent = text; },
    score: (n) => { score = n; $('score').textContent = n; },
    over(title, summary) {
      if (state !== 'playing') return;
      state = 'over';
      const best = Math.max(readBest(), score);
      writeBest(best);
      $('best').textContent = best;
      $('over-title').textContent = title;
      $('final').textContent = score;
      $('summary').textContent = `${summary} Best score: ${best}.`;
      show('over');
    },
    mesh(geometry, color, parent = scene, x = 0, y = 0, z = 0) {
      const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true }));
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    },
    box(w, h, d, color, parent, x, y, z) { return ctx.mesh(new THREE.BoxGeometry(w, h, d), color, parent, x, y, z); },
  };

  const game = createGame(ctx);

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    game.resize(w / h);
  }
  window.addEventListener('resize', resize);
  resize();

  function play() {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    state = 'playing';
    show(null);
    ctx.score(0);
    $('best').textContent = readBest();
    game.reset();
  }
  function setPaused(paused) {
    if (state !== (paused ? 'playing' : 'paused')) return;
    state = paused ? 'paused' : 'playing';
    show(paused ? 'paused' : null);
  }
  const mute = () => { muted = !muted; $('mute').textContent = muted ? 'Sound off' : 'Sound on'; };

  $('play').addEventListener('click', play);
  $('again').addEventListener('click', play);
  $('resume').addEventListener('click', () => setPaused(false));
  $('pause').addEventListener('click', (e) => { e.currentTarget.blur(); setPaused(true); });
  $('mute').addEventListener('click', (e) => { e.currentTarget.blur(); mute(); });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') return setPaused(state === 'playing');
    if (e.code === 'KeyM') return mute();
    if (state !== 'playing') return;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    keys.add(e.code);
    if (!e.repeat) game.key?.(e.code, e.shiftKey);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (state === 'playing') game.keyUp?.(e.code);
  });
  for (const button of document.querySelectorAll('[data-key]')) {
    const code = button.dataset.key;
    const release = () => { if (keys.delete(code) && state === 'playing') game.keyUp?.(code); };
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state !== 'playing') return;
      keys.add(code);
      game.key?.(code, false);
    });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(type, release);
  }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    $('game').addEventListener(type, (e) => {
      if (state !== 'playing') return;
      if (type === 'pointerdown') $('game').setPointerCapture(e.pointerId);
      game.pointer?.(type.replace('pointer', ''), e.clientX, e.clientY, e.pointerType);
    });
  }
  document.addEventListener('visibilitychange', () => document.hidden && setPaused(true));

  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (state === 'playing') game.update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  show('menu');
  requestAnimationFrame(loop);

  // Read-only hook used by the browser smoke test.
  window.__game = { get state() { return state; }, get score() { return score; }, get info() { return game.info?.(); } };
}
