import * as THREE from 'three';
import { rng } from './world.js';
import { bunny } from './bunny.js';
import { model, part, raw } from './models.js';

// ---------- Texturen (Poly Haven, CC0) ----------
const TL = new THREE.TextureLoader();
const tex = (file, rep = 1, srgb = false) => { const t = TL.load(`/textures/${file}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const PLASTER_N = tex('painted_plaster_wall_nor_gl.jpg', 0.5), PLASTER_R = tex('painted_plaster_wall_rough.jpg', 0.5);
const FINE_N = tex('painted_plaster_wall_nor_gl.jpg', 1.6), SMUDGE_R = tex('painted_plaster_wall_rough.jpg', 0.9);

// ---------- gemeinsame Materialien ----------
const M = {
  white: new THREE.MeshPhysicalMaterial({ color: '#ffe3ef', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 }),
  pink: new THREE.MeshPhysicalMaterial({ color: '#ff8fc0', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 }),
  hot: new THREE.MeshPhysicalMaterial({ color: '#ff2f95', roughness: 0.16, metalness: 0.85, clearcoat: 1, clearcoatRoughness: 0.08 }),
  amber: new THREE.MeshStandardMaterial({ color: '#ffb830', roughness: 0.3, metalness: 0.35, emissive: '#ff7a00', emissiveIntensity: 0.25 }),
  chrome: new THREE.MeshPhysicalMaterial({ color: '#ff9ccb', roughness: 0.1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.05 }),
  portGlass: new THREE.MeshPhysicalMaterial({ color: '#2a0a3a', roughness: 0.03, metalness: 0.3, clearcoat: 1 }),
  dark: new THREE.MeshPhysicalMaterial({ color: '#1c0d26', roughness: 0.22, metalness: 0.7, clearcoat: 1 }),
  plum: new THREE.MeshPhysicalMaterial({ color: '#5a1f6a', roughness: 0.3, metalness: 0.5, clearcoat: 1 }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#ffd9e8', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
  glowAmber: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 1.55, 0.25) }),
  glowPink: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 0.5, 1.3) }),
  leaf: new THREE.MeshStandardMaterial({ color: '#2f7a5c', roughness: 0.7, side: THREE.DoubleSide }),
  trunk: new THREE.MeshStandardMaterial({ color: '#7a3a4a', roughness: 0.9 }),
};
const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};
const noShadow = (m) => { m.castShadow = m.receiveShadow = false; return m; };
const G = {
  sphere: new THREE.SphereGeometry(1, 32, 24),
  box: new THREE.BoxGeometry(1, 1, 1),
  hex: new THREE.CylinderGeometry(1, 1, 1, 6),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 32),
};
function rounded(w, h, d, r = 0.12) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -d / 2);
}
function textSprite(text, { color = '#fff0f5', size = 1.6, glow = '#ff1b8d' } = {}) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = '700 120px "Space Grotesk Variable", sans-serif';
  ctx.font = font;
  c.width = Math.ceil(ctx.measureText(text).width) + 80; c.height = 190;
  ctx.font = font; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.shadowColor = glow; ctx.shadowBlur = 28; ctx.fillStyle = color;
  ctx.fillText(text, c.width / 2, c.height / 2 + 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set((c.width / c.height) * size, size, 1);
  return sp;
}

// Palme: verjüngter, geringelter Stamm, Wedel aus einzelnen Fiederblättern, Kokosnüsse
let frondGeo;
function buildFrond() {
  const pos = [], col = [], idx = [], L = 4.2, N = 22;
  const rib = (u) => [L * u * (1 - 0.12 * u), 1.5 * u - 2.6 * u * u, 0];
  const push = (p, shade) => { pos.push(...p); col.push(0.36 * shade, 0.8 * shade, 0.42 * shade); return pos.length / 3 - 1; };
  for (let i = 0; i < N; i++) {
    const u0 = 0.06 + (i / N) * 0.94, u1 = u0 + 0.03, a = rib(u0), b = rib(u1);
    const len = (0.25 + 1.25 * Math.pow(Math.sin(Math.PI * Math.min(1, u0 * 1.08)), 0.7)) * (1 - u0 * 0.25);
    for (const sgn of [-1, 1]) {
      const sweep = 0.35 + u0 * 0.5; // Blättchen zeigen leicht zur Spitze
      const tip = [a[0] + len * sweep, a[1] - len * (0.3 + 0.35 * u0), sgn * len * 0.86];
      const v0 = push(a, 0.55), v1 = push(b, 0.6), v2 = push(tip, 1.0 - u0 * 0.15);
      idx.push(v0, v1, v2);
    }
  }
  for (let i = 0; i < 12; i++) { // Mittelrippe
    const a = rib(i / 12), b = rib((i + 1) / 12), w = 0.07 * (1 - i / 13);
    const v = [push([a[0], a[1], -w], 0.5), push([a[0], a[1], w], 0.5), push([b[0], b[1], w], 0.5), push([b[0], b[1], -w], 0.5)];
    idx.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
const barkMat = new THREE.MeshStandardMaterial({ map: tex('palm_tree_bark_diff.jpg', 1, true), normalMap: tex('palm_tree_bark_nor_gl.jpg'), roughnessMap: tex('palm_tree_bark_rough.jpg'), color: '#e8d8cc', roughness: 1 });
barkMat.normalScale.set(1.6, 1.6);
const nutMat = new THREE.MeshStandardMaterial({ color: '#4a2c22', roughness: 0.7 });
function palm(seed, h = 6.5) {
  const R = rng(seed), g = new THREE.Group();
  frondGeo ??= buildFrond();
  const lean = 0.9 + R() * 1.5;
  const curve = new THREE.CatmullRomCurve3([0, 0.3, 0.65, 1].map((k) => new THREE.Vector3(lean * k * k, h * k, 0)));
  const TS = 28, RS = 10, tube = new THREE.TubeGeometry(curve, TS, 1, RS);
  const p = tube.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= TS; i++) {
    const t = i / TS; curve.getPoint(t, c);
    const rad = (0.34 - 0.17 * t + (t < 0.12 ? (0.12 - t) * 1.4 : 0)) * (1 + 0.07 * Math.sin(t * 58));
    for (let j = 0; j <= RS; j++) { const v = i * (RS + 1) + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * rad, c.y + (p.getY(v) - c.y) * rad, c.z + (p.getZ(v) - c.z) * rad); }
  }
  { const uv = tube.attributes.uv; for (let v = 0; v < uv.count; v++) uv.setXY(v, uv.getY(v) * 2, uv.getX(v) * h * 0.55); }
  tube.computeVertexNormals();
  g.add(mesh(tube, barkMat));
  const crown = new THREE.Group();
  const nF = 13;
  for (let i = 0; i < nF; i++) {
    const l = mesh(frondGeo, leafMat);
    const ring = i % 2;
    l.rotation.order = 'YZX';
    l.rotation.y = (i / nF) * Math.PI * 2 + R() * 0.25; l.rotation.z = ring ? 0.55 + R() * 0.2 : 0.05 + R() * 0.25; l.rotation.x = (R() - 0.5) * 0.3;
    l.scale.setScalar((0.82 + R() * 0.3) * (h / 6.5));
    l.userData.z = l.rotation.z; l.userData.ph = R() * 6;
    crown.add(l);
  }
  for (let i = 0; i < 3; i++) { const n = mesh(G.sphere, nutMat, Math.cos(i * 2.1) * 0.3, -0.3, Math.sin(i * 2.1) * 0.3); n.scale.setScalar(0.24); crown.add(n); }
  crown.position.copy(curve.getPoint(1));
  g.add(crown);
  g.userData.tick = (t) => crown.children.forEach((l) => { if (l.userData.z !== undefined) l.rotation.z = l.userData.z + Math.sin(t * 0.9 + l.userData.ph) * 0.045; });
  return g;
}

const screenMat = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 512, 1024); gr.addColorStop(0, '#ffb830'); gr.addColorStop(0.45, '#ff5fa5'); gr.addColorStop(1, '#6a1b9a');
  x.fillStyle = gr; x.fillRect(0, 0, 512, 1024);
  x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.arc(256, 470, 120, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(218, 400); x.lineTo(332, 470); x.lineTo(218, 540); x.closePath(); x.fill();
  x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.roundRect(48, 850, 250, 22, 11); x.fill(); x.beginPath(); x.roundRect(48, 892, 170, 22, 11); x.fill();
  x.beginPath(); x.arc(440, 780, 26, 0, 7); x.fill(); x.beginPath(); x.arc(440, 860, 26, 0, 7); x.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 8;
  return new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.2, 1.2, 1.2) });
})();
Object.assign(M, {
  gold: new THREE.MeshPhysicalMaterial({ color: '#ffb23a', roughness: 0.16, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.08 }),
  pot: new THREE.MeshPhysicalMaterial({ color: '#ff4f9a', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }),
  honey: new THREE.MeshPhysicalMaterial({ color: '#ffa41c', emissive: '#ff7a00', emissiveIntensity: 0.9, roughness: 0.08, clearcoat: 1 }),
  gem: new THREE.MeshPhysicalMaterial({ color: '#ffe3ef', roughness: 0.12, metalness: 0.4, clearcoat: 1, emissive: '#ff7a00', emissiveIntensity: 0 }),
});
// feine Oberflächenstruktur statt makellosem Kunststoff, Schlieren im Metallglanz
[M.white, M.pink, M.pot].forEach((m) => { m.normalMap = FINE_N; m.normalScale = new THREE.Vector2(0.16, 0.16); });
[M.hot, M.chrome, M.gold, M.dark, M.plum, M.amber].forEach((m) => { m.roughnessMap = SMUDGE_R; m.roughness = Math.min(0.5, m.roughness * 2.4); });
M.wood = new THREE.MeshStandardMaterial({ color: '#b98452', normalMap: tex('fine_grained_wood_nor_gl.jpg', 0.8), roughnessMap: tex('fine_grained_wood_rough.jpg', 0.8), roughness: 1 });
const plaster = (color) => new THREE.MeshStandardMaterial({ color, normalMap: PLASTER_N, roughnessMap: PLASTER_R, roughness: 1, vertexColors: true });
Object.values(M).forEach((m) => { if (m.isMeshStandardMaterial) m.vertexColors = true; }); // in Blender eingebackene Verschattung
const MAP = { rock: new THREE.MeshStandardMaterial({ color: '#75647a', roughness: 0.95, flatShading: true }), stone: new THREE.MeshStandardMaterial({ color: '#e2d3cf', roughness: 0.8 }), white: M.white, hot: M.hot, pink: M.pink, chrome: M.chrome, dark: M.dark, plum: M.plum, glass: M.glass, glow: M.glowAmber, glowPink: M.glowPink, gold: M.gold,
  honey: M.honey, potPink: M.pot, wood: M.wood, gem: M.gem, screen: screenMat, flame: M.glowAmber,
  dotR: new THREE.MeshBasicMaterial({ color: '#ff5f57' }), dotY: new THREE.MeshBasicMaterial({ color: '#ffb830' }), dotG: new THREE.MeshBasicMaterial({ color: '#39d98a' }) };
const kit = (name, mat) => { const g = part('kit', name, MAP); if (mat) g.traverse((o) => { if (o.isMesh) o.material = mat; }); return g; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

// ---------- Stationen ----------
const builders = {
  start(g, ticks, gy) {
    const b = bunny(2.1); b.position.set(0, 0, 0.5); g.add(b); ticks.push(b.userData.tick);
    [[-6, -3, 1, 7.5], [5.5, -4.5, 2, 6.2], [-3.5, -7, 3, 8.5]].forEach(([x, z, s, h]) => { const p = palm(s, h); p.position.set(x, gy(x, z) - 0.2, z); p.rotation.y = s * 2.1; g.add(p); ticks.push(p.userData.tick); });
    return { r: 31, h: 9, look: 4.6 };
  },

  seo(g, ticks, gy) {
    const lh = model('lighthouse', { ...MAP, white: plaster('#f6efec'), hot: plaster('#ff3f8c'), stone: plaster('#cfc2bf') });
    lh.traverse((o) => { if (o.name.startsWith('rock')) o.visible = false; });
    g.add(lh);
    [[2.6, 1.2, 1.5], [-2.7, 0.6, 1.7], [0.4, -2.8, 1.6], [3.1, -1.6, 1.1], [-3.0, -2.2, 1.0], [1.9, 3.0, 0.8], [4.2, 0.2, 0.7], [-4.3, -0.6, 0.6]].forEach(([x, z, r], i) => {
      const b = raw('boulder').clone(true); b.position.set(x, -r * 0.35, z); b.rotation.set(i * 0.7, i * 2.1, i * 0.4); b.scale.setScalar(r * 2.1);
      b.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.add(b);
    });
    const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.75, 0.6), transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const beams = new THREE.Group();
    [0, Math.PI].forEach((a) => { const b = noShadow(mesh(new THREE.ConeGeometry(3.4, 36, 32, 1, true).rotateZ(Math.PI / 2).translate(18, 0, 0), beamMat)); b.rotation.y = a; b.layers.set(2); beams.add(b); });
    beams.position.y = 13.95; g.add(beams);
    const pod = new THREE.Group();
    [0, 1, 2].forEach((i) => pod.add(kit('podium' + i)));
    const one = textSprite('#1', { size: 2.2, color: '#fff3d6', glow: '#ff8a00' }); one.position.set(0, 3.7, 0); pod.add(one);
    pod.position.set(-6.4, 0, 4.4); g.add(pod);
    const b = bunny(0.95); b.position.set(5.6, 0, 4.4); b.rotation.y = -0.5; g.add(b); ticks.push(b.userData.tick);
    const p = palm(11, 5.5); p.position.set(6.5, gy(6.5, -5) - 0.2, -5); g.add(p); ticks.push(p.userData.tick);
    ticks.push((t) => { beams.rotation.y = t * 0.5; one.position.y = 3.7 + Math.sin(t * 1.4) * 0.2; });
    return { r: 43, h: 13, look: 8.2 };
  },

  performance(g, ticks) {
    const rocket = new THREE.Group();
    const rm = model('rocket', MAP); rm.traverse((o) => { if (o.name === 'port_glass') o.material = M.portGlass; });
    rm.position.y = -0.4; rocket.add(rm);
    const flame = rm.getObjectByName('flame');
    rocket.rotation.z = -0.22; rocket.position.set(1.5, 4.2, -1); g.add(rocket);
    const bars = [1.0, 1.7, 2.5, 3.6, 5.2].map((h, i) => { const b = kit('bar', i === 4 ? M.gold : i % 2 ? M.pink : M.hot); b.position.set(-6.3 + i * 1.5, 0, 2.6 + i * 0.2); b.scale.y = 0.01; b.userData.h = h; g.add(b); return b; });
    const label = textSprite('+247%', { size: 1.9, color: '#fff3d6', glow: '#ff8a00' }); label.position.set(-0.6, 6.8, 3.6); g.add(label);
    const rings = [2.4, 1.6, 0.8].map((r, i) => { const t = noShadow(mesh(new THREE.TorusGeometry(r, 0.09, 12, 64), i === 2 ? M.glowAmber : M.glowPink, 6.6, 6.5, -2)); t.rotation.y = -0.5; g.add(t); return t; });
    const b = bunny(0.95); b.position.set(5.2, 0, 3.4); b.rotation.y = -0.4; g.add(b); ticks.push(b.userData.tick);
    ticks.push((t, dt, near) => {
      rocket.position.y = 4.2 + Math.sin(t * 1.3) * 0.5; rocket.rotation.x = Math.sin(t * 0.9) * 0.05;
      flame.scale.set(1 + Math.sin(t * 31) * 0.1, 1 + Math.sin(t * 23) * 0.14, 1 + Math.cos(t * 27) * 0.1);
      bars.forEach((bar, i) => { const k = Math.min(1, Math.max(0, near * 2.2 - i * 0.18)); const h = bar.userData.h * (k * k * (3 - 2 * k)) + 0.01; bar.scale.y += (h - bar.scale.y) * 0.08; });
      rings.forEach((r, i) => r.scale.setScalar(1 + Math.sin(t * 2 - i * 0.7) * 0.06));
    });
    return { r: 35, h: 11, look: 5.4 };
  },

  content(g, ticks) {
    const phone = new THREE.Group(); phone.add(model('phone', MAP));
    phone.position.set(0, 5.4, 0); phone.rotation.set(-0.08, 0.25, 0.06); g.add(phone);
    const orbit = [];
    for (let i = 0; i < 9; i++) {
      const m = kit(['heart', 'play', 'card'][i % 3]);
      m.userData = { a: (i / 9) * Math.PI * 2, r: 5.4 + (i % 2) * 1.3, y: 3 + ((i * 37) % 60) / 10, sp: 0.25 + (i % 3) * 0.05 };
      g.add(m); orbit.push(m);
    }
    const b = bunny(0.95); b.position.set(-5, 0, 3.6); b.rotation.y = 0.5; g.add(b); ticks.push(b.userData.tick);
    ticks.push((t) => {
      phone.position.y = 5.4 + Math.sin(t * 0.9) * 0.3; phone.rotation.y = 0.25 + Math.sin(t * 0.5) * 0.18;
      orbit.forEach((m) => { const u = m.userData, a = u.a + t * u.sp; m.position.set(Math.cos(a) * u.r, u.y + Math.sin(t + u.a * 3) * 0.4, Math.sin(a) * u.r); m.rotation.set(Math.sin(t * 0.7 + u.a) * 0.3, -a + Math.PI / 2, 0); });
    });
    return { r: 36, h: 11, look: 5.6 };
  },

  web(g, ticks, gy) {
    const win = new THREE.Group(); const bm = model('browser', MAP); win.add(bm);
    const depth = [1.2, 2.0, 2.6, 3.2, 2.2];
    const layers = depth.map((z, i) => { const l = bm.getObjectByName('layer' + i); l.userData.z = z; l.userData.z0 = l.position.z; return l; });
    const cursor = bm.getObjectByName('cursor');
    win.position.set(0, 5.2, 0); win.rotation.set(-0.05, -0.32, 0); g.add(win);
    const speed = textSprite('98', { size: 1.7, color: '#d7ffe6', glow: '#39d98a' }); speed.position.set(5.6, 9.6, 1); g.add(speed);
    const b = bunny(0.95); b.position.set(5.6, 0, 3.8); b.rotation.y = -0.5; g.add(b); ticks.push(b.userData.tick);
    const p = palm(23, 5.6); p.position.set(-7, gy(-7, -5) - 0.2, -5); p.rotation.y = 2; g.add(p); ticks.push(p.userData.tick);
    ticks.push((t, dt, near) => {
      const open = near * (0.75 + Math.sin(t * 0.7) * 0.25);
      layers.forEach((m) => (m.position.z += (m.userData.z0 + m.userData.z * open - m.position.z) * 0.07));
      cursor.position.set(-2.2 + Math.sin(t * 0.8) * 1.6, 0.6 + Math.cos(t * 1.1) * 0.5, layers[4].position.z + 0.5);
      win.position.y = 5.2 + Math.sin(t * 0.8) * 0.25;
    });
    return { r: 37, h: 10, look: 5.2 };
  },

  vertrieb(g, ticks) {
    const v = model('vertrieb', MAP); g.add(v);
    const gears = [['gearA', 1], ['gearB', -16 / 11], ['gearC', -16 / 9]].map(([n, r]) => { const o = v.getObjectByName(n); o.userData.ratio = r; return o; });
    const items = Array.from({ length: 6 }, (_, i) => { const m = kit('hexItem', i % 2 ? M.pink : M.gold); g.add(m); return m; });
    const b = bunny(0.95); b.position.set(-6.4, 0, 1.2); b.rotation.y = 0.6; g.add(b); ticks.push(b.userData.tick);
    const tag = textSprite('24/7', { size: 1.6, color: '#fff3d6', glow: '#ff8a00' }); tag.position.set(5.6, 3.4, 4.6); g.add(tag);
    ticks.push((t) => {
      gears.forEach((m, i) => (m.rotation.z = t * 0.5 * m.userData.ratio + (i ? 0.2 : 0)));
      items.forEach((m, i) => { const k = (t * 0.12 + i / 6) % 1; m.position.set(-5.4 + k * 10.8, 1.44, 4); m.rotation.y = t + i; m.scale.setScalar(Math.min(1, Math.min(k, 1 - k) * 8)); });
    });
    return { r: 36, h: 11, look: 5.2 };
  },

  sales(g, ticks) {
    const n = 7, nodes = [], pts = [];
    for (let i = 0; i < n; i++) {
      const a = -1.25 + (i / (n - 1)) * 2.5, x = Math.sin(a) * 8.2, z = 2.6 - Math.cos(a) * 4.6, y = 2.2 + i * 0.95;
      const pillar = kit('pillar'); pillar.position.set(x, 0, z); pillar.scale.y = y; g.add(pillar);
      const mat = (i === n - 1 ? M.gold : M.gem).clone(); mat.emissive = new THREE.Color('#ff7a00'); mat.emissiveIntensity = 0;
      const node = kit('gem', mat); node.position.set(x, y + 0.95, z); node.userData.mat = mat;
      g.add(node); nodes.push(node); pts.push(new THREE.Vector3(x, y + 0.95, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    g.add(noShadow(mesh(new THREE.TubeGeometry(curve, 160, 0.085, 12), M.glowPink)));
    const offs = [0, 0.33, 0.66];
    const pulses = offs.map((o) => { const m = noShadow(mesh(new THREE.SphereGeometry(0.3, 20, 14), M.glowAmber)); m.userData.o = o; g.add(m); return m; });
    const b = bunny(1.0); b.position.set(0, 0, 3.2); b.rotation.y = 0.1; g.add(b); ticks.push(b.userData.tick);
    ticks.push((t) => {
      pulses.forEach((m) => curve.getPoint((t * 0.16 + m.userData.o) % 1, m.position));
      nodes.forEach((nd, i) => { let d = 9; offs.forEach((o) => { d = Math.min(d, Math.abs(((t * 0.16 + o) % 1) * (n - 1) - i)); });
        const k = Math.max(0, 1 - d * 1.6); nd.userData.mat.emissiveIntensity = k * 2.4; nd.rotation.y = t * 0.6 + i; nd.scale.setScalar(1 + k * 0.25); });
    });
    return { r: 37, h: 12, look: 5.6 };
  },

  recruiting(g, ticks, gy) {
    const funnel = new THREE.Group(); funnel.add(model('funnel', MAP));
    funnel.position.set(0, 7.4, 0); g.add(funnel);
    const fall = Array.from({ length: 10 }, (_, i) => { const p = kit('pawn', [M.white, M.pink, M.chrome][i % 3]); p.userData = { a: i * 2.4, o: i / 10 }; g.add(p); return p; });
    [-3.6, -1.8, 0, 1.8, 3.6].forEach((x, i) => { g.add(at(kit('tile', i === 2 ? M.gold : M.plum), x, 0, 4.4)); const p = kit('pawn', i === 2 ? M.gold : M.white); p.position.set(x, 0.5, 4.4); p.scale.setScalar(1.05); g.add(p); });
    const b = bunny(0.95); b.position.set(-6.2, 0, 2.2); b.rotation.y = 0.6; g.add(b); ticks.push(b.userData.tick);
    const p2 = palm(31, 5.4); p2.position.set(7, gy(7, -4.6) - 0.2, -4.6); g.add(p2); ticks.push(p2.userData.tick);
    ticks.push((t) => {
      funnel.rotation.y = t * 0.15;
      fall.forEach((p) => { const k = (t * 0.11 + p.userData.o) % 1; const y = 12.6 - k * 9; const r = y > 9.7 ? 3.4 : Math.max(0.2, ((y - 5.1) / 4.6) * 3.4); const a = p.userData.a + k * 9;
        p.position.set(Math.cos(a) * r, y, Math.sin(a) * r); p.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5); p.scale.setScalar(Math.min(1, k * 8, (1 - k) * 8) * 0.8); });
    });
    return { r: 37, h: 12, look: 6.2 };
  },

  honey(g, ticks, gy) {
    const pot = model('honeypot', MAP); g.add(pot);
    const stick = pot.getObjectByName('dipper'); const z0 = stick.rotation.z;
    [[-5.6, 3.2, 5], [-4.2, 4.6, 3], [5.4, 3.8, 6], [6.6, 2.2, 3]].forEach(([x, z, n]) => { for (let i = 0; i < n; i++) g.add(at(kit('coin'), x + Math.sin(i * 5) * 0.07, 0.09 + i * 0.2, z)); });
    const coins = [];
    for (let i = 0; i < 7; i++) { const c = kit('coin'); c.children[0].rotation.x = Math.PI / 2; c.userData = { a: i * 0.9, r: 5.2 + (i % 3), y: 6.5 + (i % 4) * 1.1 }; g.add(c); coins.push(c); }
    const b = bunny(1.5); b.position.set(-5.4, 0, 2.6); b.rotation.y = 0.5; g.add(b); ticks.push(b.userData.tick);
    [[6.5, -4, 41, 7.4], [-6.5, -5, 43, 6.4]].forEach(([x, z, s, h]) => { const p = palm(s, h); p.position.set(x, gy(x, z) - 0.2, z); p.rotation.y = s; g.add(p); ticks.push(p.userData.tick); });
    ticks.push((t) => { coins.forEach((c) => { const u = c.userData, a = u.a + t * 0.3; c.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 1.2 + u.a) * 0.4, Math.sin(a) * u.r); c.rotation.y = t * 1.5 + u.a; }); stick.rotation.z = z0 + Math.sin(t * 0.8) * 0.06; });
    return { r: 34, h: 10, look: 4.6 };
  },
};

export function buildStation(id, index, ground) {
  const group = new THREE.Group();
  const ticks = [];
  const th = (index % 2 === 0 ? 1 : -1) * 0.5, cs = Math.cos(th), sn = Math.sin(th);
  const gy = (x, z) => ground(x * cs + z * sn, -x * sn + z * cs); // Stations- → Inselkoordinaten
  const cam = builders[id](group, ticks, gy);
  // Hasen & Objekte zur Kamera drehen (Kamera steht abwechselnd links/rechts)
  group.rotation.order = 'YXZ';
  const inner = new THREE.Group();
  while (group.children.length) inner.add(group.children[0]);
  inner.rotation.y = (index % 2 === 0 ? 1 : -1) * 0.5;
  group.add(inner);
  return { group, cam, tick: (t, dt, near) => ticks.forEach((f) => f(t, dt, near)) };
}
