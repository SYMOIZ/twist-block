import { LEVELS, createCube, turn, isSolved, scramble, inverse, starsFor } from '../logic/cube.js';

const COLORS = ['#e8432e', '#ff9c1a', '#f4f4f2', '#ffd90f', '#1fae5b', '#2b6fe3'];
const LETTERS = { KeyR: [0, 1], KeyL: [0, -1], KeyU: [1, 1], KeyD: [1, -1], KeyF: [2, 1], KeyB: [2, -1] };

export default {
  id: 'cube', name: 'Twist Block', icon: '🧊', levels: LEVELS,
  about: 'Turn the layers until every face matches',
  describe: (l) => `${l.size}×${l.size} · ${l.depth} twist${l.depth > 1 ? 's' : ''}`,
  mount(s) {
    const { THREE, paint, mesh } = s;
    const scene = s.scene();
    const camera = s.camera(40);
    const root = new THREE.Group();
    scene.add(root);
    mesh(new THREE.TorusGeometry(3.3, 0.06, 8, 64), paint.ring, scene, 0, -2.7, 0).rotation.x = Math.PI / 2;
    const dots = Array.from({ length: 70 }, () => mesh(new THREE.SphereGeometry(0.05 + Math.random() * 0.1, 8, 6), paint.bubble, scene, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, -8 - Math.random() * 14));
    const ray = new THREE.Raycaster();
    let level;
    let cube;
    let views = [];
    let history = [];
    let queue = [];
    let active = null;
    let time = 0;
    let turns = 0;
    let result = null;
    let drag = null;
    let yaw = 0.7;
    let pitch = 0.5;
    let radius = 13;

    function place(view) {
      const { sticker } = view.userData;
      const unit = 1.5 / level.size;
      view.position.set(...sticker.pos.map((v, i) => v * unit + sticker.normal[i] * unit * 1.02));
      view.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...sticker.normal));
    }
    function orbit() {
      camera.position.set(radius * Math.sin(yaw) * Math.cos(pitch), radius * Math.sin(pitch), radius * Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(0, 0, 0);
    }
    function start(next) {
      level = next;
      cube = createCube(level.size);
      do {
        cube = createCube(level.size);
        for (const move of scramble(level.size, level.depth)) turn(cube, move);
      } while (isSolved(cube));
      root.clear();
      const side = (3 / level.size) * 0.9;
      const geometry = new THREE.PlaneGeometry(side, side);
      views = cube.stickers.map((sticker) => {
        const view = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: COLORS[sticker.color] }));
        view.userData.sticker = sticker;
        root.add(view);
        return view;
      });
      root.add(new THREE.Mesh(new THREE.BoxGeometry(2.98, 2.98, 2.98), new THREE.MeshBasicMaterial({ color: '#08090c' })));
      views.forEach(place);
      history = [];
      queue = [];
      active = null;
      turns = 0;
      time = level.seconds;
      result = null;
      drag = null;
      orbit();
    }
    const request = (move, record = true) => { if (queue.length < 3 && !result) queue.push({ ...move, record }); };
    function screen(point) {
      const p = point.clone().project(camera);
      return new THREE.Vector2(((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight);
    }
    /** Pick the layer turn that moves the touched sticker along the swipe. */
    function swipe(view, delta) {
      const { sticker } = view.userData;
      let best = null;
      for (let axis = 0; axis < 3; axis++) {
        if (sticker.normal[axis] !== 0) continue;
        const velocity = new THREE.Vector3().setComponent(axis, 1).cross(view.position);
        const along = screen(view.position.clone().addScaledVector(velocity, 0.05)).sub(screen(view.position));
        const amount = along.normalize().dot(delta.clone().normalize());
        if (!best || Math.abs(amount) > Math.abs(best.amount)) best = { axis, amount };
      }
      request({ axis: best.axis, layer: sticker.pos[best.axis], dir: Math.sign(best.amount) || 1 });
    }

    return {
      scene,
      camera,
      resize(aspect) { radius = 13 * Math.max(1, 0.85 / aspect); orbit(); },
      preview() { start(LEVELS[4]); },
      start,
      advance: start,
      update(dt) {
        if (result) return [];
        const events = [];
        time -= dt;
        if (!active && queue.length) {
          const move = queue.shift();
          const group = views.filter((v) => v.userData.sticker.pos[move.axis] === move.layer);
          const pivot = new THREE.Group();
          root.add(pivot);
          for (const v of group) pivot.add(v);
          active = { move, group, pivot, t: 0 };
        }
        if (active) {
          active.t = Math.min(1, active.t + dt * 7);
          active.pivot.rotation[['x', 'y', 'z'][active.move.axis]] = active.t * active.move.dir * (Math.PI / 2);
          if (active.t === 1) {
            const { move, group, pivot } = active;
            turn(cube, move);
            for (const v of group) { root.add(v); place(v); }
            root.remove(pivot);
            if (move.record) history.push(move);
            turns += 1;
            active = null;
            events.push('tick');
            if (isSolved(cube)) {
              result = 'won';
              events.push('won');
              return events;
            }
          }
        }
        if (time <= 0) {
          time = 0;
          result = 'lost';
          events.push('lost');
        }
        return events;
      },
      key(code, shift) {
        if (LETTERS[code]) {
          const [axis, side] = LETTERS[code];
          request({ axis, layer: side * (level.size - 1), dir: shift ? side : -side });
        } else if (code === 'KeyZ') this.act('undo');
      },
      act(id) {
        if (id === 'undo' && history.length && !active && !queue.length) request(inverse(history.pop()), false);
      },
      pointer(type, x, y) {
        if (type === 'down') {
          ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera);
          const found = ray.intersectObjects(root.children)[0];
          drag = { x, y, view: found?.object.userData.sticker ? found.object : null };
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
      draw(clock) { dots.forEach((d, i) => { d.position.y += Math.sin(clock + i) * 0.002; }); },
      hud: () => ({ goal: `↻ ${turns}`, extra: `⏱ ${Math.ceil(time)}`, progress: time / level.seconds, hint: level.number <= 2 ? 'Swipe a sticker to turn · drag outside to look around' : '', actions: [{ id: 'undo', label: '↶ Undo' }] }),
      stars: () => starsFor(level, turns),
      score: () => level.number * 100 + Math.ceil(time),
      info: () => ({ solved: isSolved(cube), idle: !active && !queue.length, turns, depth: level.depth }),
    };
  },
};
