import { createCube, turn, isSolved, scramble, inverse, scoreFor, FACES } from './logic.js';

const COLORS = ['#e8432e', '#ff9c1a', '#f4f4f2', '#ffd90f', '#1fae5b', '#2b6fe3'];
const LETTERS = { KeyR: [0, 1], KeyL: [0, -1], KeyU: [1, 1], KeyD: [1, -1], KeyF: [2, 1], KeyB: [2, -1] };

export function createGame(ctx) {
  const { THREE, scene, camera, renderer } = ctx;
  const root = new THREE.Group();
  scene.add(root);
  let size = 3;
  let cube;
  let views;
  let history;
  let scrambled;
  let queue = [];
  let active = null;
  let moves = 0;
  let seconds = 0;
  let cheated = false;
  let drag = null;
  let yaw = 0.7;
  let pitch = 0.5;
  let radius = 11;

  function place(view) {
    const { sticker } = view.userData;
    const unit = 1.5 / size;
    const [x, y, z] = sticker.normal;
    view.position.set(...sticker.pos.map((v, i) => v * unit + sticker.normal[i] * unit * 1.02));
    view.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x, y, z));
  }

  function build(n) {
    size = n;
    cube = createCube(n);
    root.clear();
    const side = (3 / n) * 0.9;
    const geometry = new THREE.PlaneGeometry(side, side);
    views = cube.stickers.map((sticker) => {
      const view = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: COLORS[sticker.color] }));
      view.userData.sticker = sticker;
      root.add(view);
      return view;
    });
    root.add(new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), new THREE.MeshBasicMaterial({ color: '#08090c' })));
    views.forEach(place);
  }

  function fresh(n) {
    build(n);
    scrambled = scramble(n);
    for (const move of scrambled) turn(cube, move);
    views.forEach(place);
    history = [];
    queue = [];
    active = null;
    moves = 0;
    seconds = 0;
    cheated = false;
  }

  function request(move, record = true) {
    if (queue.length > 3 && record) return;
    queue.push({ ...move, record });
  }

  function orbit() {
    camera.position.set(radius * Math.sin(yaw) * Math.cos(pitch), radius * Math.sin(pitch), radius * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(0, 0, 0);
  }

  function screen(point) {
    const p = point.clone().project(camera);
    return new THREE.Vector2(((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight);
  }

  /** Pick the layer turn that moves the touched sticker along the swipe. */
  function swipe(view, delta) {
    const { sticker } = view.userData;
    const normal = sticker.normal;
    let best = null;
    for (let axis = 0; axis < 3; axis++) {
      if (normal[axis] !== 0) continue;
      const spin = new THREE.Vector3().setComponent(axis, 1);
      const velocity = spin.cross(view.position);
      const dir2d = screen(view.position.clone().addScaledVector(velocity, 0.05)).sub(screen(view.position));
      const amount = dir2d.normalize().dot(delta.clone().normalize());
      if (!best || Math.abs(amount) > Math.abs(best.amount)) best = { axis, amount };
    }
    request({ axis: best.axis, layer: sticker.pos[best.axis], dir: Math.sign(best.amount) || 1 });
  }

  build(size);
  const ray = new THREE.Raycaster();

  return {
    reset() { fresh(size); ctx.status('Solve it!'); },
    resize(aspect) { radius = 11 * Math.max(1, 0.85 / aspect); orbit(); },
    key(code, shift) {
      if (LETTERS[code]) {
        const [axis, side] = LETTERS[code];
        request({ axis, layer: side * (size - 1), dir: shift ? side : -side });
      } else if (code === 'KeyZ' && history.length && !active && !queue.length) {
        request(inverse(history.pop()), false);
        moves += 1;
      } else if (code === 'KeyS' && !cheated) {
        cheated = true;
        queue = [...[...scrambled, ...history].reverse().map((m) => ({ ...inverse(m), record: false }))];
        ctx.status('Rewinding…');
      } else if (/^Digit[234]$/.test(code)) {
        fresh(Number(code.slice(5)));
        ctx.status(`New ${size}×${size} scramble`);
      }
    },
    pointer(type, x, y) {
      if (type === 'down') {
        ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera);
        const hit = ray.intersectObjects(root.children)[0];
        drag = { x, y, view: hit?.object.userData.sticker ? hit.object : null };
      } else if (type === 'move' && drag) {
        const delta = new THREE.Vector2(x - drag.x, y - drag.y);
        if (drag.view) {
          if (delta.length() > 24 && !active) { swipe(drag.view, delta); drag = null; }
        } else {
          yaw -= delta.x * 0.01;
          pitch = Math.max(-1.3, Math.min(1.3, pitch + delta.y * 0.01));
          Object.assign(drag, { x, y });
          orbit();
        }
      } else if (type !== 'move') drag = null;
    },
    update(dt) {
      if (!cheated) seconds += dt;
      if (!active && queue.length) {
        const move = queue.shift();
        const group = views.filter((v) => v.userData.sticker.pos[move.axis] === move.layer);
        const pivot = new THREE.Group();
        root.add(pivot);
        for (const v of group) pivot.add(v);
        active = { move, group, pivot, t: 0 };
      }
      if (active) {
        active.t = Math.min(1, active.t + dt * (cheated ? 14 : 7));
        active.pivot.rotation[['x', 'y', 'z'][active.move.axis]] = active.t * active.move.dir * (Math.PI / 2);
        if (active.t === 1) {
          const { move, group, pivot } = active;
          turn(cube, move);
          for (const v of group) { root.add(v); place(v); }
          root.remove(pivot);
          if (move.record) { history.push(move); moves += 1; }
          active = null;
          ctx.tone(180 + Math.random() * 60, 0.07, 'square', 0.08);
          if (isSolved(cube) && !queue.length) {
            ctx.status(cheated ? 'Rewound' : 'Solved');
            ctx.score(cheated ? 0 : scoreFor(size, moves, seconds));
            ctx.over(cheated ? 'Rewound' : 'Solved!', cheated ? 'The cube solved itself, so this one scores nothing.' : `${moves} turns in ${Math.round(seconds)} seconds.`);
          }
        }
      }
      if (!cheated) ctx.status(`${size}×${size} · ${moves} turns · ${Math.floor(seconds)}s`);
    },
    info() { return { moves, size }; },
  };
}
