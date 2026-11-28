import * as THREE from 'three';

// ---------- Formen als Distanzfelder, weich verschmolzen (wie mit Ton modelliert) ----------
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.hypot(px, py, pz), k1 = Math.hypot(px / rx, py / ry, pz / rz);
  return k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
};

const bodySDF = (x, y, z) => {
  const ax = Math.abs(x);
  let d = ell(x, y, z, 0, 1.04, 0.0, 0.6, 0.7, 0.52); // Rumpf
  d = smin(d, ell(x, y, z, 0, 0.86, 0.1, 0.66, 0.52, 0.58), 0.22); // Bäuchlein
  d = smin(d, ell(x, y, z, 0, 2.5, 0.04, 1.22, 0.98, 1.0), 0.14); // großer, breiter Kopf
  d = smin(d, ell(ax, y, z, 0.72, 2.2, 0.34, 0.5, 0.4, 0.46), 0.26); // Pausbacken
  d = smin(d, ell(ax, y, z, 0.2, 2.13, 0.94, 0.3, 0.24, 0.24), 0.1); // Schnäuzchen
  d = smin(d, ell(ax, y, z, 1.08, 2.12, 0.18, 0.3, 0.24, 0.3), 0.24); // Wangenflausch
  d = smin(d, ell(ax, y, z, 0.34, 0.46, 0.0, 0.27, 0.44, 0.3), 0.16); // Beine
  d = smin(d, ell(ax, y, z, 0.42, 0.18, 0.36, 0.36, 0.21, 0.56), 0.12); // Füße
  d = smin(d, ell(x, y, z, 0, 0.8, -0.6, 0.26, 0.26, 0.26), 0.1); // Blume
  d = smin(d, ell(x, y, z, 0.03, 3.5, 0.1, 0.2, 0.17, 0.18), 0.16); // Schopf
  return d;
};
const earSDF = (x, y, z) => {
  const d = ell(x, y, z, 0, 0.98, 0, 0.4, 1.12, 0.19);
  const hollow = ell(x, y, z, 0, 1.0, 0.27, 0.25, 0.88, 0.18);
  return Math.max(d, -hollow + 0.02) * 0.9;
};
const cap = (x, y, z, a, b, r) => { // Kapsel von a nach b
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - r;
};
// Arme mit Ellbogen: links die Faust an der Hüfte, rechts die Selfie-Pose
const HIP = { e: [-0.62, -0.42, 0.02], h: [-0.2, -0.86, 0.3] }, UP = { e: [0.62, -0.12, 0.12], h: [0.92, 0.56, 0.3] };
const bentArm = (A) => (x, y, z) => smin(smin(cap(x, y, z, [0, 0, 0], A.e, 0.2), cap(x, y, z, A.e, A.h, 0.19), 0.12), ell(x, y, z, A.h[0], A.h[1], A.h[2], 0.27, 0.25, 0.27), 0.12);

// ---------- Surface Nets: aus dem Distanzfeld wird ein glattes Netz ----------
function surfaceNets(sdf, min, max, step, colorFn) {
  const nx = Math.ceil((max[0] - min[0]) / step) + 1, ny = Math.ceil((max[1] - min[1]) / step) + 1, nz = Math.ceil((max[2] - min[2]) / step) + 1;
  const val = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = sdf(min[0] + i * step, min[1] + j * step, min[2] + k * step);
  const cellV = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0;
    for (let c = 0; c < 8; c++) { v[c] = val[at(i + C[c][0], j + C[c][1], k + C[c][2])]; if (v[c] < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      if (v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += C[a][0] + (C[b][0] - C[a][0]) * t; sy += C[a][1] + (C[b][1] - C[a][1]) * t; sz += C[a][2] + (C[b][2] - C[a][2]) * t; n++;
    }
    cellV[at(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + sx / n) * step, min[1] + (j + sy / n) * step, min[2] + (k + sz / n) * step);
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s0 = val[at(i, j, k)] < 0;
    if (s0 !== val[at(i + 1, j, k)] < 0) quad(cellV[at(i, j - 1, k - 1)], cellV[at(i, j, k - 1)], cellV[at(i, j, k)], cellV[at(i, j - 1, k)], !s0);
    if (s0 !== val[at(i, j + 1, k)] < 0) quad(cellV[at(i - 1, j, k - 1)], cellV[at(i - 1, j, k)], cellV[at(i, j, k)], cellV[at(i, j, k - 1)], !s0);
    if (s0 !== val[at(i, j, k + 1)] < 0) quad(cellV[at(i - 1, j - 1, k)], cellV[at(i, j - 1, k)], cellV[at(i, j, k)], cellV[at(i - 1, j, k)], !s0);
  }
  // Normalen direkt aus dem Feld: makellos glatte Schattierung
  const nor = new Float32Array(pos.length), col = new Float32Array(pos.length), fur = new Float32Array(pos.length / 3), e = step * 0.5, c = new THREE.Color();
  for (let p = 0; p < pos.length; p += 3) {
    const x = pos[p], y = pos[p + 1], z = pos[p + 2];
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    nor[p] = gx / l; nor[p + 1] = gy / l; nor[p + 2] = gz / l;
    fur[p / 3] = colorFn(x, y, z, c) ?? 1;
    { // weiche Eigenverschattung aus dem Distanzfeld: unter dem Kinn, zwischen den Beinen, in den Ohrmulden
      let o = 0; for (const dd of [0.12, 0.3, 0.6]) o += Math.max(0, dd - sdf(x + nor[p] * dd, y + nor[p + 1] * dd, z + nor[p + 2] * dd)) / dd;
      c.multiplyScalar(0.58 + 0.42 * (1 - Math.min(1, o * 0.55)));
    }
    col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aFur', new THREE.BufferAttribute(fur, 1));
  g.setIndex(idx);
  return g;
}

// ---------- Fell: Shell-Technik wie in Spielen (viele dünne Schalen, pro Haar ausgestanzt) ----------
let FUR_LAYERS = 16;
export const setFurLayers = (n) => (FUR_LAYERS = n);
export const FUR_LAYER = 1; // eigene Kamera-Ebene: Fell wird in der Meeresspiegelung ausgelassen

function furMaterial(shell, len, density) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uShell = { value: shell }; s.uniforms.uLen = { value: len }; s.uniforms.uDensity = { value: density };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uShell; uniform float uLen; attribute float aFur; varying vec3 vFurP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFurP = position; transformed += normal * uShell * uLen * aFur; transformed.y -= uShell * uShell * uLen * aFur * 0.4;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uShell; uniform float uDensity; varying vec3 vFurP;
        float furHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 q = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * vFurP * uDensity; vec3 cell = floor(q);
          float rnd = furHash(cell); float len = 0.55 + 0.45 * rnd;
          vec3 jit = vec3(furHash(cell + 1.3), furHash(cell + 2.7), furHash(cell + 4.1)) - 0.5;
          float d = length(fract(q) - 0.5 - jit * 0.55) * 2.0;
          if (uShell > 0.0 && (uShell > len || d > 1.35 * (1.0 - uShell / len))) discard;
          diffuseColor.rgb *= mix(0.8, 1.04, pow(uShell, 0.6)) * (0.96 + 0.08 * furHash(cell + 7.0));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { // Samt-Schimmer: an den Rändern leuchtet das Fell weich auf
          float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
          totalEmissiveRadiance += diffuseColor.rgb * fr * 0.22;
        }`);
  };
  m.customProgramCacheKey = () => 'fur';
  return m;
}
const furMats = new Map();
function furry(geo, len, density) {
  const g = new THREE.Group();
  for (let i = 0; i < FUR_LAYERS; i++) {
    const key = `${i}|${len}|${density}`;
    if (!furMats.has(key)) furMats.set(key, furMaterial(i / (FUR_LAYERS - 1), len, density));
    const m = new THREE.Mesh(geo, furMats.get(key));
    if (i === 0) { m.castShadow = true; m.receiveShadow = true; } else { m.layers.set(FUR_LAYER); m.receiveShadow = true; }
    g.add(m);
  }
  return g;
}

// ---------- einmal modellieren, überall wiederverwenden ----------
let parts;
function build() {
  const fur = new THREE.Color('#ff94c6'), belly = new THREE.Color('#fff4ec'), inner = new THREE.Color(1.5, 0.22, 0.62), white = new THREE.Color('#fffaf7'), pad = new THREE.Color('#ffd0e4');
  parts = {
    body: surfaceNets(bodySDF, [-2.05, -0.15, -1.25], [2.05, 3.9, 1.45], 0.05, (x, y, z, c) => {
      c.copy(fur);
      const ax = Math.abs(x);
      const b = z > 0.12 ? 1 - Math.hypot(x / 0.5, (y - 0.98) / 0.68) : 0; // großer Bauchfleck
      c.lerp(belly, Math.min(1, Math.max(0, b) * 6));
      const mz = 1 - Math.hypot((ax - 0.2) / 0.38, (y - 2.12) / 0.32); // Schnäuzchen
      if (z > 0.6) c.lerp(white, Math.min(1, Math.max(0, mz) * 6));
      if (y < 0.24 && z > 0.5) c.lerp(pad, 0.7);
      const face = z > 0.55 && y > 1.85 && y < 3.2 ? 0.55 : 1; // kurzes Fell im Gesicht
      if (ax > 0.95 && y > 1.8 && y < 2.5) return 1.7; // Wangenflausch steht ab
      if (y > 3.35) return 1.5; // Schopf
      return y < 0.3 ? 0.6 : face;
    }),
    ear: surfaceNets(earSDF, [-0.6, -0.3, -0.35], [0.6, 2.3, 0.5], 0.04, (x, y, z, c) => {
      const k = z > 0.0 ? Math.max(0, 1 - Math.hypot(x / 0.29, (y - 1.0) / 0.92)) : 0;
      c.copy(fur).lerp(inner, Math.min(1, k * 3.2));
      return 1 - Math.min(1, k * 3) * 0.85;
    }),
    armHip: surfaceNets(bentArm(HIP), [-1.05, -1.25, -0.4], [0.35, 0.35, 0.7], 0.04, (x, y, z, c) => { c.copy(fur); }),
    armUp: surfaceNets(bentArm(UP), [-0.35, -0.5, -0.35], [1.35, 0.95, 0.7], 0.04, (x, y, z, c) => { c.copy(fur); }),
    mats: {
      lens: new THREE.MeshPhysicalMaterial({ color: '#12040f', roughness: 0.04, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.86, envMapIntensity: 1.5, depthWrite: false }),
      frame: new THREE.MeshPhysicalMaterial({ color: '#0d0610', roughness: 0.12, clearcoat: 1 }),
      gold: new THREE.MeshStandardMaterial({ color: '#ffc04a', roughness: 0.2, metalness: 1 }),
      eye: new THREE.MeshPhysicalMaterial({ color: '#1a0a14', roughness: 0.03, clearcoat: 1, envMapIntensity: 1.2 }),
      glint: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 2.6) }),
      nose: new THREE.MeshPhysicalMaterial({ color: '#ff3f8f', roughness: 0.22, clearcoat: 1 }),
      mouth: new THREE.MeshStandardMaterial({ color: '#7a1234', roughness: 0.6 }),
      tongue: new THREE.MeshStandardMaterial({ color: '#ff7aa2', roughness: 0.4 }),
      tooth: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 }),
      brow: new THREE.MeshStandardMaterial({ color: '#b02a6a', roughness: 0.8 }),
      phone: new THREE.MeshPhysicalMaterial({ color: '#f3b6cf', roughness: 0.2, metalness: 0.9, clearcoat: 1 }),
      cam: new THREE.MeshPhysicalMaterial({ color: '#16090f', roughness: 0.1, clearcoat: 1 }),
    },
  };
  // Clubmaster-Brille: abgerundete Gläser, dünner Goldrand, kräftiger schwarzer Oberbalken
  const lensShape = (w, h) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2, r = h * 0.46, rt = h * 0.16;
    s.moveTo(x + rt, y + h); s.lineTo(x + w - rt, y + h); s.quadraticCurveTo(x + w, y + h, x + w, y + h - rt);
    s.lineTo(x + w, y + r); s.quadraticCurveTo(x + w, y, x + w - r, y); s.lineTo(x + r, y); s.quadraticCurveTo(x, y, x, y + r);
    s.lineTo(x, y + h - rt); s.quadraticCurveTo(x, y + h, x + rt, y + h); return s; };
  const lensIn = lensShape(0.8, 0.62), outer = lensShape(0.835, 0.655);
  outer.holes.push(new THREE.Path(lensIn.getPoints(12).reverse()));
  parts.lens = new THREE.ExtrudeGeometry(lensIn, { depth: 0.025, bevelEnabled: false, curveSegments: 12 });
  parts.frame = new THREE.ExtrudeGeometry(outer, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -0.012);
  parts.browBar = new THREE.CapsuleGeometry(0.075, 0.72, 8, 14).rotateZ(Math.PI / 2);
  const ps = new THREE.Shape(); { const w = 0.5, h = 0.98, r = 0.11, x = -w / 2, y = -h / 2; ps.moveTo(x + r, y); ps.lineTo(x + w - r, y); ps.quadraticCurveTo(x + w, y, x + w, y + r); ps.lineTo(x + w, y + h - r); ps.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ps.lineTo(x + r, y + h); ps.quadraticCurveTo(x, y + h, x, y + h - r); ps.lineTo(x, y + r); ps.quadraticCurveTo(x, y, x + r, y); }
  parts.phone = new THREE.ExtrudeGeometry(ps, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 8 });
}

export function bunny(scale = 1) {
  if (!parts) build();
  const g = new THREE.Group(), P = parts, M = P.mats;
  g.add(furry(P.body, 0.075, 96));
  const ears = [-1, 1].map((sx) => {
    const e = furry(P.ear, 0.06, 90);
    e.position.set(sx * 0.56, 3.22, -0.06); e.rotation.z = -sx * 0.34; e.scale.setScalar(1.08); g.add(e); return e;
  });
  const arms = [furry(P.armHip, 0.065, 90), furry(P.armUp, 0.065, 90)];
  arms[0].position.set(-0.48, 1.54, 0.04); arms[1].position.set(0.48, 1.54, 0.04); g.add(arms[0], arms[1]);
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const sph = new THREE.SphereGeometry(1, 32, 24);
  // Handy in der erhobenen Hand
  const phone = add(P.phone, M.phone, UP.h[0] + 0.1, UP.h[1] + 0.42, UP.h[2] + 0.16, arms[1]); phone.rotation.set(0.05, Math.PI - 0.5, 0.2); phone.scale.setScalar(0.86);
  [[-0.11, 0.3], [0.07, 0.3], [-0.02, 0.16]].forEach(([x, y]) => add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16).rotateX(Math.PI / 2), M.cam, x, y, -0.03, phone));
  // Gesicht: große Glanzaugen (durch die Gläser sichtbar), Brauen, Nase, offenes Lachen
  [-1, 1].forEach((sx) => {
    const eye = add(sph, M.eye, sx * 0.4, 2.6, 0.9); eye.scale.set(0.21, 0.27, 0.14); eye.castShadow = false;
    const g1 = add(sph, M.glint, sx * 0.4 + 0.07, 2.71, 1.035); g1.scale.setScalar(0.06); g1.castShadow = false;
    const g2 = add(sph, M.glint, sx * 0.4 - 0.07, 2.52, 1.03); g2.scale.setScalar(0.028); g2.castShadow = false;
    const brow = add(new THREE.CapsuleGeometry(0.05, 0.3, 6, 10).rotateZ(Math.PI / 2), M.brow, sx * 0.47, 3.2, 0.94); brow.rotation.z = -sx * 0.22; brow.rotation.y = sx * 0.4;
  });
  const nose = add(sph, M.nose, 0, 2.34, 1.24); nose.scale.set(0.12, 0.085, 0.08);
  const smile = new THREE.Shape(); smile.moveTo(-0.19, 0); smile.lineTo(0.19, 0); smile.absarc(0, 0, 0.19, 0, Math.PI, true);
  const mouth = add(new THREE.ExtrudeGeometry(smile, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 20 }), M.mouth, 0, 1.99, 1.04);
  mouth.rotation.x = 0.32;
  const tongue = add(sph, M.tongue, 0, -0.14, 0.1, mouth); tongue.scale.set(0.11, 0.07, 0.05);
  [-0.036, 0.036].forEach((x) => add(new THREE.BoxGeometry(0.066, 0.055, 0.04), M.tooth, x, -0.022, 0.12, mouth));
  // Sonnenbrille
  const glasses = new THREE.Group();
  [-1, 1].forEach((sx) => {
    const side = new THREE.Group();
    const lens = new THREE.Mesh(P.lens, M.lens); lens.renderOrder = 5;
    side.add(lens, new THREE.Mesh(P.frame, M.gold));
    const bar = new THREE.Mesh(P.browBar, M.frame); bar.position.set(-sx * 0.01, 0.31, 0.03); bar.rotation.z = sx * 0.07; side.add(bar);
    side.position.set(sx * 0.47, 0, 0); side.rotation.y = sx * 0.2; glasses.add(side);
    const temple = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8).rotateX(Math.PI / 2), M.frame);
    temple.position.set(sx * 0.94, 0.26, -0.5); temple.rotation.y = -sx * 0.14; glasses.add(temple);
  });
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 16, Math.PI), M.gold); bridge.position.set(0, 0.14, 0.04); glasses.add(bridge);
  glasses.position.set(0, 2.66, 1.17); glasses.rotation.x = -0.05; glasses.scale.setScalar(0.9); g.add(glasses);

  g.scale.setScalar(scale);
  g.userData.bunny = true;
  g.userData.baseY = 0;
  g.userData.tick = (t) => {
    ears[0].rotation.x = -0.08 + Math.sin(t * 1.7) * 0.06; ears[1].rotation.x = -0.08 + Math.sin(t * 1.7 + 1) * 0.06;
    ears[1].rotation.z = -0.34 + Math.sin(t * 0.9) * 0.08; ears[0].rotation.z = 0.34 + Math.sin(t * 0.7 + 2) * 0.05;
    arms[1].rotation.z = Math.sin(t * 2.2) * 0.06; arms[0].rotation.z = Math.sin(t * 1.1) * 0.03;
    g.rotation.z = Math.sin(t * 1.05) * 0.035;
    g.position.y = g.userData.baseY + Math.abs(Math.sin(t * 2.1)) * 0.08 * scale;
    g.scale.set(scale, scale * (1 + Math.sin(t * 4.2) * 0.012), scale);
  };
  return g;
}

export { surfaceNets, smin, ell, cap };
