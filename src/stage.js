// One renderer and one set of themed materials shared by every game.
import * as THREE from 'three';

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const background = new THREE.Color();
  const fogs = [];
  const material = (color = '#ffffff', extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, ...extra });
  const paint = {
    sand: material(), weedA: material(), weedB: material(), fish: material(), fin: material(),
    jelly: material('#fff', { transparent: true, opacity: 0.9, emissiveIntensity: 0.3 }),
    ring: material('#fff', { emissiveIntensity: 0.45 }),
    cutA: material(), cutB: material(), road: material(),
    dark: material('#10131a'), white: material('#ffffff'), stone: material('#8b8799'),
    bubble: material('#ffffff', { transparent: true, opacity: 0.35 }),
  };

  return {
    THREE,
    paint,
    material,
    mesh(geometry, look, parent, x = 0, y = 0, z = 0) {
      const m = new THREE.Mesh(geometry, typeof look === 'string' ? material(look) : look);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    },
    box(w, h, d, look, parent, x, y, z) {
      return this.mesh(new THREE.BoxGeometry(w, h, d), look, parent, x, y, z);
    },
    scene(fog) {
      const scene = new THREE.Scene();
      scene.background = background;
      if (fog) {
        scene.fog = new THREE.Fog(background.clone(), ...fog);
        fogs.push(scene.fog);
      }
      scene.add(new THREE.HemisphereLight('#ffffff', '#35506a', 1.7));
      const sun = new THREE.DirectionalLight('#fff4d8', 1.8);
      sun.position.set(4, 10, 6);
      scene.add(sun);
      return scene;
    },
    camera: (fov = 48) => new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 0.1, 200),
    applyTheme(theme) {
      background.set(theme.sea);
      for (const fog of fogs) fog.color.set(theme.sea);
      for (const key of ['sand', 'weedA', 'weedB', 'fish', 'fin', 'jelly', 'ring']) paint[key].color.set(theme[key]);
      paint.jelly.emissive.set(theme.jelly);
      paint.ring.emissive.set(theme.ring);
      paint.cutA.color.set(theme.weedA).lerp(new THREE.Color('#ffffff'), 0.45);
      paint.cutB.color.set(theme.weedA).lerp(new THREE.Color('#ffffff'), 0.3);
      paint.road.color.set(theme.sea).lerp(new THREE.Color('#000000'), 0.6);
    },
    resize: () => renderer.setSize(innerWidth, innerHeight, false),
    render: (scene, camera) => renderer.render(scene, camera),
  };
}
