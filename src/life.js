import * as THREE from 'three';
import { surfaceNets, smin, ell, cap } from './bunny.js';

// Leben im Meer und am Himmel: springender Buckelwal, Delfine, Segelschiffe, Möwen, Gischt.
const NO_REFLECT = 2; // Ebene, die in der Meeresspiegelung ausgelassen wird

// ---------- Formen ----------
const whaleSDF = (x, y, z) => {
  const az = Math.abs(z);
  let d = ell(x, y, z, 1.6, -0.1, 0, 4.9, 1.75, 1.6); // Kopf und Brust
  d = smin(d, ell(x, y, z, -2.6, 0.05, 0, 3.6, 1.15, 1.0), 0.9); // Rumpf
  d = smin(d, cap(x, y, z, [-4.5, 0.1, 0], [-7.4, 0.3, 0], 0.42), 0.7); // Schwanzstiel
  d = smin(d, ell(x, y, az, -8.0, 0.35, 1.25, 0.95, 0.13, 1.45), 0.35); // Fluke
  d = smin(d, ell(x - az * 0.35, y, az, 1.3, -1.25, 2.6, 0.75, 0.13, 2.3), 0.3); // lange Brustflossen
  d = smin(d, ell(x, y, z, -3.1, 1.2, 0, 0.55, 0.4, 0.1), 0.25); // Rückenfinne
  return d;
};
const dolphinSDF = (x, y, z) => {
  const az = Math.abs(z);
  let d = ell(x, y, z, 0.15, 0, 0, 1.25, 0.4, 0.36);
  d = smin(d, cap(x, y, z, [1.1, -0.05, 0], [1.75, -0.1, 0], 0.1), 0.2); // Schnabel
  d = smin(d, cap(x, y, z, [-0.8, 0.02, 0], [-1.75, 0.08, 0], 0.11), 0.3); // Schwanzstiel
  d = smin(d, ell(x, y, az, -1.95, 0.1, 0.3, 0.26, 0.05, 0.4), 0.12); // Fluke
  d = smin(d, ell(x + (y - 0.4) * 0.6, y, z, 0.05, 0.52, 0, 0.26, 0.3, 0.05), 0.1); // Rückenfinne
  d = smin(d, ell(x, y, az, 0.45, -0.3, 0.42, 0.24, 0.05, 0.32), 0.1); // Brustflossen
  return d;
};
const wet = (extra) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12, ...extra });

function makeWhale() {
  const top = new THREE.Color('#2b3b55'), belly = new THREE.Color('#e9eef2');
  const geo = surfaceNets(whaleSDF, [-9.4, -2.2, -5.2], [6.9, 2.2, 5.2], 0.13, (x, y, z, c) => {
    const pleat = x > -1.5 ? 0.82 + 0.18 * Math.sin(z * 9) : 1; // Kehlfurchen
    c.copy(top).lerp(belly, THREE.MathUtils.smoothstep(-y, 0.25, 0.9) * (x > -4 ? 1 : 0.3)).multiplyScalar(y < -0.4 ? pleat : 1);
    if (Math.abs(z) > 1.9) c.lerp(belly, 0.55); // helle Brustflossen
  });
  const m = new THREE.Mesh(geo, wet()); m.castShadow = true;
  return m;
}
function makeDolphin() {
  const top = new THREE.Color('#5a7190'), belly = new THREE.Color('#e4ebf0');
  const geo = surfaceNets(dolphinSDF, [-2.4, -0.7, -0.85], [2.0, 0.95, 0.85], 0.045, (x, y, z, c) => { c.copy(top).lerp(belly, THREE.MathUtils.smoothstep(-y, 0.02, 0.22)); });
  return geo;
}

// ---------- Segelschiff ----------
function sailboat(scale = 1) {
  const g = new THREE.Group();
  const hullGeo = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const p = hullGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) * (1 - 0.55 * Math.pow(Math.max(0, x), 2.2) - 0.2 * Math.pow(Math.max(0, -x), 3))); }
  hullGeo.scale(6.4, 1.7, 1.75); hullGeo.computeVertexNormals();
  const hull = new THREE.Mesh(hullGeo, new THREE.MeshPhysicalMaterial({ color: '#f4eee9', roughness: 0.3, clearcoat: 0.6 }));
  const stripe = new THREE.Mesh(hullGeo, new THREE.MeshStandardMaterial({ color: '#ff3f8c', roughness: 0.4 })); stripe.scale.set(1.004, 0.32, 1.01); stripe.position.y = -0.02;
  const deck = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c79a6b', roughness: 0.8 }));
  { const d = deck.geometry.attributes.position; for (let i = 0; i < d.count; i++) { const x = d.getX(i); d.setZ(i, d.getZ(i) * (1 - 0.55 * Math.pow(Math.max(0, x), 2.2) - 0.2 * Math.pow(Math.max(0, -x), 3))); } }
  deck.scale.set(6.3, 1, 1.7); deck.position.y = 0.01;
  const cabin = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 1.9, 6, 14).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#fbf6f2', roughness: 0.35, clearcoat: 0.5 })); cabin.position.set(-0.6, 0.35, 0); cabin.scale.z = 1.15;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 14, 10), new THREE.MeshStandardMaterial({ color: '#e9e2dc', roughness: 0.4, metalness: 0.5 })); mast.position.set(0.9, 7, 0);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 6, 8).rotateZ(Math.PI / 2), mast.material); boom.position.set(-2.1, 1.7, 0);
  const sailMat = new THREE.MeshStandardMaterial({ color: '#fff7f0', roughness: 0.75, side: THREE.DoubleSide });
  const sail = (pts, belly) => { // gewölbtes Dreieckssegel
    const N = 14, pos = [], idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) {
      const a = i / N, b = j / N, c = 1 - a - b;
      const x = pts[0][0] * c + pts[1][0] * a + pts[2][0] * b, y = pts[0][1] * c + pts[1][1] * a + pts[2][1] * b;
      pos.push(x, y, belly * 27 * a * b * c + belly * 1.5 * (a * b + b * c + a * c));
    }
    const at = (i, j) => { let o = 0; for (let k = 0; k < i; k++) o += N - k + 1; return o + j; };
    for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { idx.push(at(i, j), at(i + 1, j), at(i, j + 1)); if (j < N - i - 1) idx.push(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    return new THREE.Mesh(geo, sailMat);
  };
  const main = sail([[0.75, 1.9], [0.75, 13.6], [-5.0, 1.9]], 0.5), jib = sail([[1.1, 1.3], [1.0, 12.4], [5.9, 0.9]], 0.42);
  g.add(hull, stripe, deck, cabin, mast, boom, main, jib);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(scale);
  return g;
}

export function createLife(scene, { uTime, centers, landAt, quality }) {
  // ---------- Gischt: Tropfen + Ringwellen ----------
  const NP = quality.particles > 400 ? 1400 : 500;
  const ppos = new Float32Array(NP * 3).fill(-999), pvel = new Float32Array(NP * 3), plife = new Float32Array(NP), psize = new Float32Array(NP);
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3)); pgeo.setAttribute('aLife', new THREE.BufferAttribute(plife, 1)); pgeo.setAttribute('aSize', new THREE.BufferAttribute(psize, 1));
  const spray = new THREE.Points(pgeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute float aLife; attribute float aSize; varying float vL;
      void main(){ vL = aLife; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * (0.5 + 0.5 * aLife) * 260.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vL; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.15, d) * smoothstep(0.0, 0.25, vL);
      gl_FragColor = vec4(vec3(1.0, 0.95, 0.96) * 1.15, a * 0.85); }`,
  }));
  spray.frustumCulled = false; spray.layers.set(NO_REFLECT); scene.add(spray);
  let pi = 0;
  const ringGeo = new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2);
  const rings = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); m.layers.set(NO_REFLECT); m.userData = { t: 9, max: 1 }; scene.add(m); return m; });
  let ri = 0;
  function splash(x, z, power = 1) {
    const n = Math.min(NP, Math.round(60 * power * power + 30));
    for (let k = 0; k < n; k++) {
      const i = pi; pi = (pi + 1) % NP;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.7 * power, up = (3 + Math.random() * 6.5) * Math.sqrt(power), out = (0.6 + Math.random() * 2.6) * Math.sqrt(power);
      ppos[i * 3] = x + Math.cos(a) * r; ppos[i * 3 + 1] = 0.1; ppos[i * 3 + 2] = z + Math.sin(a) * r;
      pvel[i * 3] = Math.cos(a) * out; pvel[i * 3 + 1] = up; pvel[i * 3 + 2] = Math.sin(a) * out;
      plife[i] = 1; psize[i] = (0.5 + Math.random() * 0.9) * Math.min(2.2, 0.7 + power * 0.35);
    }
    for (let k = 0; k < 2; k++) { const m = rings[ri]; ri = (ri + 1) % rings.length; m.position.set(x, 0.07, z); m.userData = { t: -k * 0.35, max: 2.5 + power * 3.2 }; }
  }

  // ---------- Buckelwal ----------
  const whale = new THREE.Group(), wPitch = new THREE.Group(), wRoll = new THREE.Group();
  wRoll.add(makeWhale()); wPitch.add(wRoll); whale.add(wPitch); whale.visible = false; scene.add(whale); whale.scale.setScalar(1.2);
  const W = { t: 99, dur: 5.2, next: 4 };

  // ---------- Delfine ----------
  const dGeo = makeDolphin(), dMat = wet();
  const dolphins = Array.from({ length: 5 }, () => { const g = new THREE.Group(), m = new THREE.Mesh(dGeo, dMat); m.castShadow = true; g.add(m); g.visible = false; g.userData = { t: 99 }; scene.add(g); return g; });
  let di = 0;
  function jump(x, z, heading, delay = 0, size = 1) {
    const d = dolphins[di]; di = (di + 1) % dolphins.length;
    d.userData = { t: -delay, x, z, heading, L: 7.5 * size, H: 2.9 * size, dur: 1.45, in: false, out: false };
    d.scale.setScalar(size);
  }
  const D = { next: 2 };

  // ---------- Segelschiffe am Horizont ----------
  const boats = centers.filter((_, i) => i % 2 === 0).map((c, k) => {
    const b = sailboat(1.25); b.userData = { x: c.x + (k % 2 ? 58 : -52), z: c.z - 92 - (k % 3) * 9, ph: k * 1.7, dir: k % 2 ? -1 : 1 };
    b.rotation.y = b.userData.dir > 0 ? 0.25 : Math.PI - 0.25; scene.add(b); return b;
  });

  // ---------- Möwen ----------
  const NB = 9;
  const bgeo = new THREE.BufferGeometry();
  bgeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.28, 0, 0, -0.32, 0.5, 0, 0.1, 1.05, 0, -0.12, -0.5, 0, 0.1, -1.05, 0, -0.12, 0, 0.04, 0.5, 0.07, 0, 0.1, -0.07, 0, 0.1], 3));
  bgeo.setIndex([0, 2, 1, 2, 3, 1, 0, 1, 4, 4, 1, 5, 6, 7, 8]);
  const birdPh = new Float32Array(NB).map(() => Math.random() * 6.28);
  bgeo.setAttribute('aPh', new THREE.InstancedBufferAttribute(birdPh, 1));
  const birds = new THREE.InstancedMesh(bgeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime },
    vertexShader: `attribute float aPh; uniform float uTime; varying float vS;
      void main(){ vec3 p = position; float f = sin(uTime * 6.5 + aPh) * 0.5 + sin(uTime * 0.7 + aPh * 2.0) * 0.25; p.y += abs(p.x) * f * 0.6; vS = 0.75 + 0.25 * p.y;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying float vS; void main(){ gl_FragColor = vec4(vec3(1.0, 0.93, 0.9) * vS, 1.0); }`,
  }), NB);
  birds.frustumCulled = false; birds.layers.set(NO_REFLECT); scene.add(birds);
  const bc = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();

  function update(time, dt, anchors) {
    // Gischt
    for (let i = 0; i < NP; i++) {
      if (plife[i] <= 0) continue;
      plife[i] -= dt * 0.75; pvel[i * 3 + 1] -= 11 * dt;
      ppos[i * 3] += pvel[i * 3] * dt; ppos[i * 3 + 1] += pvel[i * 3 + 1] * dt; ppos[i * 3 + 2] += pvel[i * 3 + 2] * dt;
      if (ppos[i * 3 + 1] < 0 || plife[i] <= 0) { plife[i] = 0; ppos[i * 3 + 1] = -999; }
    }
    pgeo.attributes.position.needsUpdate = true; pgeo.attributes.aLife.needsUpdate = true; pgeo.attributes.aSize.needsUpdate = true;
    rings.forEach((m) => { const u = m.userData; u.t += dt; const k = Math.max(0, u.t) / 2.2; m.visible = u.t > 0 && k < 1; if (!m.visible) return; const sc = 0.6 + k * u.max; m.scale.set(sc, 1, sc); m.material.opacity = (1 - k) * (1 - k) * 0.55; });

    // Wal: steigt steil aus dem Wasser, dreht sich und fällt auf die Seite zurück
    W.t += dt;
    if (anchors.calm && time > W.next && W.t > W.dur) { W.t = 0; W.x = anchors.whale.x; W.z = anchors.whale.z; W.h = anchors.heading + (Math.random() - 0.5) * 0.8; W.s1 = W.s2 = false; if (landAt(W.x, W.z)) W.t = 99; }
    if (W.t <= W.dur) {
      const u = W.t / W.dur, arc = Math.sin(Math.PI * Math.pow(u, 0.85));
      const fx = Math.cos(W.h), fz = -Math.sin(W.h), travel = -2 + u * 11;
      whale.visible = true;
      whale.position.set(W.x + fx * travel, -7.5 + arc * 12.5, W.z + fz * travel);
      whale.rotation.y = W.h;
      wPitch.rotation.z = THREE.MathUtils.lerp(1.2, -0.55, Math.pow(u, 1.25));
      wRoll.rotation.x = Math.pow(u, 1.6) * 2.4;
      if (!W.s1 && u > 0.1) { W.s1 = true; splash(whale.position.x, whale.position.z, 3.2); }
      if (!W.s2 && u > 0.8) { W.s2 = true; splash(whale.position.x + fx * 3, whale.position.z + fz * 3, 5); splash(whale.position.x - fx * 2, whale.position.z - fz * 2, 3.5); }
      if (u >= 1) { whale.visible = false; W.next = time + 9 + Math.random() * 7; }
    } else whale.visible = false;

    // Delfine: Sprünge im Bogen, nacheinander
    if (anchors.calm && time > D.next) {
      D.next = time + 5.5 + Math.random() * 4.5;
      const h = anchors.heading + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1) + (Math.random() - 0.5) * 0.7, n = 2 + ((Math.random() * 2) | 0);
      for (let k = 0; k < n; k++) { const ox = (Math.random() - 0.5) * 9, oz = (Math.random() - 0.5) * 9; if (!landAt(anchors.dolphin.x + ox, anchors.dolphin.z + oz)) jump(anchors.dolphin.x + ox, anchors.dolphin.z + oz, h, k * 0.32, 0.9 + Math.random() * 0.3); }
    }
    dolphins.forEach((d) => {
      const U = d.userData; U.t += dt;
      const u = U.t / U.dur; d.visible = u > 0 && u < 1;
      if (!d.visible) return;
      const fx = Math.cos(U.heading), fz = -Math.sin(U.heading), along = (u - 0.5) * U.L;
      d.position.set(U.x + fx * along, U.H * 4 * u * (1 - u) - 0.55, U.z + fz * along);
      d.rotation.set(0, U.heading, Math.atan2(U.H * 4 * (1 - 2 * u), U.L), 'YZX');
      d.children[0].rotation.x = Math.sin(u * 6.28) * 0.35;
      if (!U.out && u > 0.06) { U.out = true; splash(d.position.x, d.position.z, 0.9); }
      if (!U.in && u > 0.93) { U.in = true; splash(d.position.x, d.position.z, 1.2); }
    });

    // Schiffe: dümpeln und ziehen langsam vorbei
    boats.forEach((b) => { const U = b.userData; b.position.set(U.x + U.dir * ((time * 0.9 + U.ph * 20) % 70 - 35), -0.25 + Math.sin(time * 0.6 + U.ph) * 0.14, U.z); b.rotation.z = Math.sin(time * 0.5 + U.ph) * 0.03 + 0.05; b.rotation.x = Math.sin(time * 0.7 + U.ph * 2) * 0.02; });

    // Möwen kreisen über der aktuellen Insel
    bc.lerp(anchors.focus, 1 - Math.exp(-dt * 0.7));
    for (let i = 0; i < NB; i++) {
      const a = time * (0.16 + (i % 3) * 0.035) * (i % 2 ? 1 : -1) + i * 2.4, r = 13 + (i % 4) * 4.5;
      v.set(bc.x + Math.cos(a) * r, 15 + (i % 5) * 1.9 + Math.sin(time * 0.4 + i) * 1.2, bc.z + Math.sin(a) * r * 0.8);
      e.set(0, -a + (i % 2 ? -Math.PI : 0), (i % 2 ? -1 : 1) * 0.25, 'YXZ'); q.setFromEuler(e);
      m4.compose(v, q, s1); birds.setMatrixAt(i, m4);
    }
    birds.instanceMatrix.needsUpdate = true;
  }
  return { update, splash, jump };
}
