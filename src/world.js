import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { buildStation } from './stations.js';
import { setFurLayers, FUR_LAYER } from './bunny.js';
import { createLife } from './life.js';

// ---------- kleine Helfer ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

const SUN = new THREE.Vector3(-0.42, 0.105, -1).normalize();
const FOG_COLOR = new THREE.Color('#4a4870');
const FOG_GLOW = new THREE.Color('#77607c');

const SKY_GLSL = /* glsl */ `
  uniform vec3 uSun;
  vec3 skyColor(vec3 d) {
    float h = max(d.y, 0.0);
    float az = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
    vec3 horizon = mix(vec3(0.95, 0.16, 0.46), vec3(1.0, 0.46, 0.2), pow(az, 5.0));
    vec3 mid = vec3(0.62, 0.07, 0.44);
    vec3 high = vec3(0.17, 0.03, 0.27);
    vec3 top = vec3(0.045, 0.02, 0.10);
    vec3 c = mix(horizon, mid, smoothstep(0.0, 0.11, h));
    c = mix(c, high, smoothstep(0.05, 0.26, h));
    c = mix(c, top, smoothstep(0.2, 0.6, h));
    float s = max(dot(normalize(d), uSun), 0.0);
    c += vec3(1.0, 0.5, 0.3) * pow(s, 6.0) * 0.22;
    c += vec3(1.0, 0.7, 0.5) * pow(s, 60.0) * 0.4;
    return c * 0.8;
  }
`;

export function createWorld(canvas, stops, quality) {
  const N = stops.length;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.dpr));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0052);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 3000);
  const uTime = { value: 0 };

  // ---------- Licht: warmes Führungslicht vorn, Sonnenkante von hinten ----------
  // Sonne steht tief hinter den Inseln (Gegenlicht mit langen Schatten), weiches Aufhelllicht von vorn
  const key = new THREE.DirectionalLight('#ffa672', 3.1);
  const KEY_DIR = new THREE.Vector3(SUN.x, 0.42, SUN.z).normalize();
  key.castShadow = quality.shadows;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.04;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#d9dcff', 0.62);
  rim.position.set(40, 55, 80);
  scene.add(rim);

  // ---------- Himmel: fotografierter Dämmerungshimmel als Hintergrund und Lichtquelle ----------
  const SKY_ROT = quality.skyRot ?? 0;
  {
    const hdr = quality.sky;
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = hdr;
    scene.backgroundIntensity = 0.4;
    scene.backgroundRotation.y = SKY_ROT;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(hdr).texture;
    scene.environmentRotation.y = SKY_ROT;
    scene.environmentIntensity = 0.42;
    pm.dispose();
  }

  // ---------- Honigmeer ----------
  const sea = new Reflector(new THREE.PlaneGeometry(5000, 5000), {
    textureWidth: Math.round(window.innerWidth * quality.refl), textureHeight: Math.round(window.innerHeight * quality.refl), clipBias: 0.02, multisample: 0,
    shader: {
      name: 'HoneySea',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uSun: { value: SUN }, uTime: { value: 0 }, uFog: { value: 0.0052 }, uIsl: { value: [] }, uPk: { value: [] }, uFogA: { value: new THREE.Color(FOG_COLOR) }, uFogB: { value: new THREE.Color(FOG_GLOW) } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUvP; varying vec3 vW;
        void main(){ vUvP = textureMatrix * vec4(position,1.0); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW; varying vec4 vUvP; uniform float uTime; uniform float uFog; uniform sampler2D tDiffuse;
        uniform vec4 uIsl[36]; uniform float uPk[36]; uniform vec3 uFogA; uniform vec3 uFogB;
        float groundH(vec2 p){
          float h = -2.2;
          for (int i = 0; i < 36; i++) {
            vec2 v = p - uIsl[i].xy; float r = length(v);
            if (r > uIsl[i].z * 1.45) continue;
            float a = atan(v.y, v.x);
            float re = uIsl[i].z * (1.0 + 0.12 * sin(3.0 * a + uIsl[i].w) + 0.07 * sin(5.0 * a + uIsl[i].w * 1.7));
            float x = clamp((r / re - 0.55) / 0.85, 0.0, 1.0);
            h = max(h, mix(uPk[i], -2.2, x * x * x * (x * (x * 6.0 - 15.0) + 10.0)));
          }
          return h;
        }
        ${SKY_GLSL}
        void main(){
          vec2 p = vW.xz; float t = uTime;
          vec3 toCam = cameraPosition - vW; float dist = length(toCam); vec3 V = toCam / dist;
          vec2 g = vec2(0.0);
          g += vec2(0.8, 0.6) * 0.050 * cos(dot(p, vec2(0.8, 0.6)) * 0.35 + t * 0.9);
          g += vec2(-0.5, 0.86) * 0.045 * cos(dot(p, vec2(-0.5, 0.86)) * 0.62 + t * 1.2);
          vec2 gl = g / (1.0 + dist * 0.012); // nur die langen Wellen verzerren die Spiegelung
          g += vec2(0.2, -0.98) * 0.040 * cos(dot(p, vec2(0.2, -0.98)) * 1.15 + t * 1.6);
          g += vec2(-0.9, -0.4) * 0.030 * cos(dot(p, vec2(-0.9, -0.4)) * 2.3 + t * 2.1);
          g += vec2(0.6, 0.8) * 0.022 * cos(dot(p, vec2(0.6, 0.8)) * 4.7 + t * 2.9);
          g *= 1.0 / (1.0 + dist * 0.012);
          vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
          float F = 0.03 + 0.72 * pow(1.0 - max(dot(n, V), 0.0), 3.4);
          vec3 R = reflect(-V, n); R.y = abs(R.y);
          vec4 uvp = vUvP; uvp.xy += gl * 5.0 * uvp.w / (1.0 + dist * 0.02);
          vec3 refl = texture2DProj(tDiffuse, uvp).rgb;
          // Wasserfarbe: tiefes Blau, zum Ufer hin Türkis, darunter der Sand
          float depth = -groundH(p + g * 6.0);
          float shallow = 1.0 - smoothstep(0.0, 1.9, depth);
          vec3 deep = vec3(0.012, 0.085, 0.21);
          vec3 body = mix(deep, vec3(0.06, 0.46, 0.52), shallow * shallow);
          body = mix(body, vec3(0.55, 0.5, 0.42), smoothstep(0.55, 0.0, depth) * 0.75);
          vec3 c = mix(body, refl, F * (1.0 - shallow * 0.55));
          // Brandung: Schaumsaum, der am Ufer ein- und ausläuft
          float swash = 0.16 + 0.12 * sin(t * 0.9 + p.x * 0.35 + p.y * 0.27);
          float foam = smoothstep(swash + 0.12, swash, depth) * smoothstep(-0.25, 0.0, depth);
          float lines = smoothstep(0.82, 1.0, sin(depth * 7.0 - t * 1.4 + sin(p.x * 0.6 + p.y * 0.5) * 1.3)) * smoothstep(1.5, 0.3, depth) * 0.35;
          c = mix(c, vec3(1.0, 0.93, 0.9), clamp(foam + lines, 0.0, 1.0) * 0.85);
          float sp = max(dot(R, uSun), 0.0);
          c += vec3(1.0, 0.62, 0.25) * (pow(sp, 420.0) * 3.0 + pow(sp, 40.0) * 0.18) * (1.0 - foam);
          float az = max(dot(normalize(-V.xz), normalize(uSun.xz)), 0.0);
          vec3 fogC = mix(uFogA, uFogB, pow(az, 4.0));
          float f = 1.0 - exp(-dist * dist * uFog * uFog * 0.75);
          gl_FragColor = vec4(mix(c, fogC, f), 1.0);
        }`,
    },
  });
  sea.rotation.x = -Math.PI / 2;
  sea.frustumCulled = false;
  scene.add(sea);

  // ---------- Route & Inseln ----------
  const centers = stops.map((_, i) => new THREE.Vector3(Math.sin(i * 0.95 + 0.3) * 34, 0, -i * 74));
  const R = rng(7);
  const plateau = [];
  const m4 = new THREE.Matrix4();
  // Inselform: flaches Plateau, sanft abfallender Strand, unregelmäßige Uferlinie (gleiche Formel im Meer-Shader)
  const isles = [];
  const smoother = (x) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  const isleHeight = (is, dx, dz) => {
    const r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
    const re = is.r * (1 + 0.12 * Math.sin(3 * a + is.ph) + 0.07 * Math.sin(5 * a + is.ph * 1.7));
    return is.peak + (-2.2 - is.peak) * smoother((r / re - 0.55) / 0.85);
  };
  const dunes = (x, z) => (Math.sin(x * 0.9 + 1.3) * Math.cos(z * 0.8 - 0.4) + Math.sin(x * 2.3 + z * 1.9) * 0.4) * 0.07;
  centers.forEach((c, i) => {
    isles.push({ x: c.x, z: c.z, r: i === 0 || i === N - 1 ? 17 : 15.5, peak: 2.2, ph: R() * 6.28, main: true });
    plateau.push(2.2);
    for (let k = 0; k < 3; k++) {
      const a = R() * Math.PI * 2, dist = 30 + R() * 22;
      isles.push({ x: c.x + Math.cos(a) * dist, z: c.z + Math.sin(a) * dist - 20, r: 4 + R() * 5, peak: 0.8 + R() * 1.2, ph: R() * 6.28 });
    }
  });
  const tl = new THREE.TextureLoader();
  const sandTex = (file, srgb) => { const t = tl.load(`/textures/${file}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const sandMat = new THREE.MeshStandardMaterial({ map: sandTex('sand_diff.jpg', true), normalMap: sandTex('sand_nor_gl.jpg'), roughnessMap: sandTex('sand_rough.jpg'), vertexColors: true, roughness: 1, metalness: 0 });
  sandMat.normalScale.set(1.4, 1.4);
  const dry = new THREE.Color(3.4, 3.15, 2.8), wet = new THREE.Color(1.25, 1.12, 1.0), col = new THREE.Color();
  isles.forEach((is) => {
    const seg = is.main ? 96 : 40, size = is.r * 2.75;
    const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv, cols = new Float32Array(p.count * 3);
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), z = p.getZ(v);
      let h = isleHeight(is, x, z);
      const flat = clamp01((is.peak - h) * 3); // Plateau bleibt eben, damit die Objekte sauber stehen
      h += dunes(x + is.x, z + is.z) * (is.main ? flat : 1) * clamp01(h + 0.6);
      p.setY(v, h);
      uv.setXY(v, (x + is.x) * 0.26, (z + is.z) * 0.26);
      col.copy(wet).lerp(dry, clamp01((h - 0.12) / 0.7));
      cols.set([col.r, col.g, col.b], v * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, sandMat);
    mesh.position.set(is.x, 0, is.z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  });
  // Bodenhöhe einer Hauptinsel in Stations-Koordinaten (für Palmen, Felsen …)
  const mainIsles = isles.filter((is) => is.main);
  const groundAt = (i, x, z) => { const is = mainIsles[i]; return isleHeight(is, x, z) - is.peak; };
  sea.material.uniforms.uIsl.value = isles.map((is) => new THREE.Vector4(is.x, is.z, is.r, is.ph));
  sea.material.uniforms.uPk.value = isles.map((is) => is.peak);

  // ---------- Honigstrom zwischen den Stationen ----------
  const routePts = [];
  centers.forEach((c, i) => {
    routePts.push(new THREE.Vector3(c.x, 0.5, c.z + 15));
    if (i < N - 1) {
      const n = centers[i + 1];
      routePts.push(new THREE.Vector3((c.x + n.x) / 2 + (i % 2 ? 9 : -9), 0.5, (c.z + n.z) / 2 + 12));
    }
  });
  routePts[routePts.length - 1].set(centers[N - 1].x, 0.5, centers[N - 1].z + 12);
  const route = new THREE.CatmullRomCurve3(routePts, false, 'catmullrom', 0.5);
  const stream = new THREE.Mesh(
    new THREE.TubeGeometry(route, 1200, 0.09, 8, false),
    new THREE.ShaderMaterial({
      uniforms: { uTime },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uTime;
        void main(){ float p = pow(sin(vUv.x * 260.0 - uTime * 2.4) * 0.5 + 0.5, 8.0);
          vec3 c = vec3(1.0, 0.55, 0.08) * (1.3 + p * 3.0); gl_FragColor = vec4(c, 1.0); }`,
    })
  );
  stream.layers.set(2);
  scene.add(stream);
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.2, 0.22) }), 46);
  drops.layers.set(2);
  scene.add(drops);

  // ---------- Glühwürmchen / Pollen ----------
  {
    const n = quality.particles, pos = new Float32Array(n * 3), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const c = centers[(R() * N) | 0];
      pos[i * 3] = c.x + (R() - 0.5) * 90; pos[i * 3 + 1] = 1 + R() * 22; pos[i * 3 + 2] = c.z + (R() - 0.5) * 90; ph[i] = R() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime },
      vertexShader: `attribute float aPh; uniform float uTime; varying float vA;
        void main(){ vec3 p = position; p.y += sin(uTime * 0.4 + aPh) * 1.2; p.x += cos(uTime * 0.3 + aPh * 1.7) * 1.0;
          vec4 mv = modelViewMatrix * vec4(p,1.0); vA = 0.5 + 0.5 * sin(uTime * 1.3 + aPh * 5.0);
          gl_PointSize = (60.0 + 60.0 * vA) / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(1.0, 0.72, 0.35) * 1.6, a * a * vA); }`,
    }));
    pts.frustumCulled = false;
    scene.add(pts);
  }

  // ---------- Stationen ----------
  setFurLayers(quality.fur);
  camera.layers.enable(FUR_LAYER); camera.layers.enable(2);
  const stations = stops.map((s, i) => {
    const st = buildStation(s.id, i, (x, z) => groundAt(i, x, z));
    st.group.position.set(centers[i].x, plateau[i], centers[i].z);
    scene.add(st.group);
    st.spin = 0; st.spinV = 0; st.hover = 0;
    const pick = new THREE.Mesh(new THREE.SphereGeometry(8.5, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    pick.position.set(centers[i].x, 6, centers[i].z);
    pick.userData.index = i;
    scene.add(pick);
    st.pick = pick;
    return st;
  });
  const picks = stations.map((s) => s.pick);
  // Akzentlicht: wandert zur aktuellen Station und nimmt deren Leuchtfarbe an (Laterne, Flamme, Bildschirm, Honig …)
  const ACCENTS = ['#ff7ab8', '#ffb347', '#ff8a3c', '#ff5fb0', '#ff9ad6', '#ffb347', '#ffc76a', '#ff6fc0', '#ffa62b'].map((c) => new THREE.Color(c));
  const accent = new THREE.PointLight('#ff7ab8', 0, 26, 1.6);
  accent.position.set(centers[0].x, 8, centers[0].z + 3); scene.add(accent);
  // Sonne: glühende Scheibe mit Hof knapp über dem Horizont (der Himmel selbst hat keine sichtbare Sonne)
  const sunTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,246,225,1)'); g.addColorStop(0.07, 'rgba(255,214,150,1)'); g.addColorStop(0.11, 'rgba(255,150,90,0.55)'); g.addColorStop(0.35, 'rgba(255,90,120,0.16)'); g.addColorStop(1, 'rgba(255,60,140,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, color: new THREE.Color(2.6, 2.2, 1.9), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  sun.scale.setScalar(900); sun.renderOrder = -1; scene.add(sun);
  const landAt = (x, z) => isles.some((is) => Math.abs(x - is.x) < is.r * 1.3 && Math.abs(z - is.z) < is.r * 1.3 && isleHeight(is, x - is.x, z - is.z) > -0.35);
  const life = createLife(scene, { uTime, centers, landAt, quality });
  const anchors = { whale: new THREE.Vector3(), dolphin: new THREE.Vector3(), focus: new THREE.Vector3(), heading: 0, calm: false };
  const seaPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
  // Klick ins Wasser: dort springt ein Delfin
  function poke(x, y) {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(seaPlane, hitP) || hitP.distanceTo(camera.position) > 260 || landAt(hitP.x, hitP.z)) return false;
    const h = Math.atan2(-(hitP.z - camera.position.z), hitP.x - camera.position.x) + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1);
    life.splash(hitP.x, hitP.z, 0.8); life.jump(hitP.x, hitP.z, h, 0.15, 1.05); if (Math.random() < 0.5) life.jump(hitP.x + 2, hitP.z + 1.5, h, 0.5, 0.9);
    return true;
  }
  // echte (fotogrammetrische) Felsen am Inselrand, hinter den Objekten
  if (quality.boulder) stations.forEach((st, i) => {
    const n = 4 + ((R() * 3) | 0);
    for (let k = 0; k < n; k++) {
      const a = Math.PI * (1.08 + 0.84 * R()) + (k === 0 ? 0 : (R() - 0.5) * 0.3), rad = 9.5 + R() * 3.2;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad, sc = 1.6 + R() * R() * 3.4;
      const b = quality.boulder.clone(true);
      b.position.set(x, groundAt(i, x, z) - sc * 0.22, z); b.rotation.set(R() * 0.5, R() * 6.28, R() * 0.5); b.scale.set(sc, sc * (0.7 + R() * 0.4), sc);
      b.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      st.group.add(b);
    }
  });

  // ---------- Kamerafahrt ----------
  const camPts = [], tgtBase = [];
  const side = (i) => (i % 2 === 0 ? 1 : -1); // +1: Text links, Insel rechts
  centers.forEach((c, i) => {
    const st = stations[i];
    const a = side(i) * 0.5, rad = st.cam?.r ?? 33, h = st.cam?.h ?? 11;
    camPts.push(new THREE.Vector3(c.x + Math.sin(a) * rad, plateau[i] + h, c.z + Math.cos(a) * rad));
    tgtBase.push(new THREE.Vector3(c.x, plateau[i] + (st.cam?.look ?? 4.6), c.z));
  });
  const tgtPts = tgtBase.map((v) => v.clone());
  const camCurve = new THREE.CatmullRomCurve3(camPts, false, 'catmullrom', 0.5);
  const tgtCurve = new THREE.CatmullRomCurve3(tgtPts, false, 'catmullrom', 0.5);
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  function layout(W, H, shiftScale = 1) {
    const w = W ?? window.innerWidth, h = H ?? window.innerHeight, aspect = w / h;
    const mobile = w <= 860;
    camera.aspect = aspect;
    camera.fov = mobile ? 52 : 36;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    tgtBase.forEach((b, i) => {
      const fwd = tmpA.copy(b).sub(camPts[i]).normalize();
      const right = tmpB.crossVectors(fwd, up).normalize();
      const shift = (mobile ? 0 : Math.min(7.5, 2.6 + aspect * 2.4)) * shiftScale;
      tgtPts[i].copy(b).addScaledVector(right, -side(i) * shift);
      if (mobile) tgtPts[i].y -= 5.5;
    });
    tgtCurve.updateArcLengths();
  }

  // ---------- Post ----------
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality.msaa });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(Math.min(window.devicePixelRatio, quality.dpr));
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (quality.ao) { // weiche Verschattung dort, wo Dinge den Boden und einander berühren
    gtao = new GTAOPass(scene, camera, 512, 512);
    gtao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.2, thickness: 1.5, scale: 1.25, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.24, 0.55, 1.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime, uAmt: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 d = vUv - 0.5; float r2 = dot(d, d);
        vec2 o = d * r2 * 0.012;
        vec3 c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b);
        c *= mix(1.0, 0.52, smoothstep(0.12, 0.75, r2));
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.3);
        float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, 1.28);
        c *= vec3(1.03, 0.985, 1.02);
        float n = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 91.0) - 0.5;
        c += n * 0.045;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  composer.addPass(grade);
  layout();
  window.addEventListener('resize', () => layout());

  // ---------- Zustand ----------
  const state = { t: 0, map: 0, mapTarget: 0, intro: 1, px: 0, py: 0 };
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const mid = centers[0].clone().add(centers[N - 1]).multiplyScalar(0.5);
  const mapPos = new THREE.Vector3(mid.x + 590, 420, mid.z - 12);
  const mapTgt = new THREE.Vector3(mid.x, 0, mid.z - 12);
  const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();

  function update(tRaw, dt, time, pointer) {
    uTime.value = time;
    // an den Stationen verweilen, dazwischen fliegen
    const i0 = Math.min(N - 2, Math.floor(tRaw)), f = tRaw - i0;
    const eased = i0 + smooth(clamp01((f - 0.2) / 0.6));
    state.t += (eased - state.t) * (1 - Math.exp(-dt * 3.2));
    state.map += (state.mapTarget - state.map) * (1 - Math.exp(-dt * 2.6));
    state.intro = Math.max(0, state.intro - dt / 3.2);
    state.px += (pointer.x - state.px) * (1 - Math.exp(-dt * 2.5));
    state.py += (pointer.y - state.py) * (1 - Math.exp(-dt * 2.5));

    const u = clamp01(state.t / (N - 1));
    camCurve.getPoint(u, camPos);
    tgtCurve.getPoint(u, camTgt);
    // Flughöhe zwischen den Stationen
    const between = Math.sin(Math.PI * (state.t - Math.floor(state.t)));
    camPos.y += between * between * 7;
    // sanftes Atmen + Maus-Parallaxe
    const fwd = tmpA.copy(camTgt).sub(camPos).normalize();
    const right = tmpB.crossVectors(fwd, up).normalize();
    camPos.addScaledVector(right, state.px * 2.4 + Math.sin(time * 0.23) * 0.7);
    camPos.y += -state.py * 1.4 + Math.sin(time * 0.31) * 0.35;
    if (quality.closeup) { // Entwickleransicht: Hase aus der Nähe (?bunny)
      state.intro = 0;
      const ang = 0.5 + (quality.closeAngle ?? 0);
      camPos.set(centers[0].x + Math.sin(ang) * 17, plateau[0] + 5.2, centers[0].z + Math.cos(ang) * 17);
      camTgt.set(centers[0].x, plateau[0] + 4.8, centers[0].z);
    }
    // Intro: aus der Höhe hereinschweben
    const k = smooth(state.intro);
    camPos.y += k * 46; camPos.z += k * 70; camPos.x -= k * 30;
    // Kartenansicht
    const m = smooth(clamp01(state.map));
    camPos.lerp(mapPos, m); camTgt.lerp(mapTgt, m);
    if (m > 0.5) camera.layers.disable(FUR_LAYER); else camera.layers.enable(FUR_LAYER);
    { // Leben rund um die aktuelle Station: Wal weit hinten, Delfine im Wasser neben der Insel
      const near = Math.min(N - 1, Math.max(0, Math.round(state.t))), sd = side(near);
      const fw = tmpA.copy(camTgt).sub(camPos).setY(0).normalize(), rt = tmpB.crossVectors(fw, up);
      anchors.whale.copy(camPos).addScaledVector(fw, 74).addScaledVector(rt, sd * 27);
      anchors.dolphin.copy(camPos).addScaledVector(fw, 42).addScaledVector(rt, sd * 15);
      anchors.focus.copy(centers[near]); anchors.heading = Math.atan2(-rt.z, rt.x) + (sd > 0 ? Math.PI : 0);
      anchors.calm = m < 0.05 && state.intro < 0.2 && Math.abs(state.t - near) < 0.3;
      life.update(time, dt, anchors);
      accent.position.lerp(tmpA.set(centers[near].x, plateau[near] + 7.5, centers[near].z + 3.5), 1 - Math.exp(-dt * 2));
      accent.color.lerp(ACCENTS[near], 1 - Math.exp(-dt * 2)); accent.intensity += ((m < 0.5 ? 16 : 0) - accent.intensity) * (1 - Math.exp(-dt * 2));
      sun.position.copy(camera.position).addScaledVector(SUN, 2300);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTgt);
    const fogD = THREE.MathUtils.lerp(0.0052, 0.0011, m);
    scene.fog.density = fogD; sea.material.uniforms.uFog.value = fogD; sea.material.uniforms.uTime.value = time;

    sea.position.set(camera.position.x, 0, camera.position.z);
    key.target.position.copy(tgtCurve.getPoint(u, tmpA));
    key.position.copy(key.target.position).addScaledVector(KEY_DIR, 70);

    for (let i = 0; i < drops.count; i++) {
      const p = (i / drops.count + time * 0.012) % 1;
      route.getPoint(p, tmpA);
      const s = 0.7 + 0.5 * Math.sin(i * 12.9 + time * 2);
      m4.makeScale(s, s, s).setPosition(tmpA.x, tmpA.y + 0.35, tmpA.z);
      drops.setMatrixAt(i, m4);
    }
    drops.instanceMatrix.needsUpdate = true;

    stations.forEach((st, i) => {
      st.group.visible = Math.abs(i - state.t) <= 1.6 || m > 0.01;
      if (!st.group.visible) return;
      st.spinV += (-st.spin * 14 - st.spinV * 3.2) * dt;
      st.spin += st.spinV * dt;
      st.group.rotation.y = st.spin;
      const sc = 1 + st.hover * 0.035 + Math.abs(st.spin) * 0.04;
      st.group.scale.setScalar(sc);
      st.tick?.(time, dt, clamp01(1 - Math.abs(i - state.t)));
    });
    composer.render(dt);
  }

  function pickAt(x, y) {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(picks, false)[0];
    return hit ? hit.object.userData.index : -1;
  }
  function setHover(index) { stations.forEach((s, i) => (s.hover += ((i === index ? 1 : 0) - s.hover) * 0.2)); }
  function kick(index) { stations[index].spinV += 7; }
  function project(index, out) {
    tmpA.set(centers[index].x, 13, centers[index].z).project(camera);
    out.x = (tmpA.x * 0.5 + 0.5) * window.innerWidth; out.y = (-tmpA.y * 0.5 + 0.5) * window.innerHeight; out.visible = tmpA.z < 1;
    return out;
  }
  if (import.meta.env.DEV) window.__dbg = { renderer, scene, camera, composer, bloom, sea, stations, gtao, state };
  if (gtao) { // Schrift, Glas und Leuchtendes werfen keine Verschattung
    const skip = [];
    scene.traverse((o) => { const m = o.material; if (o.isSprite || (m && (m.transparent || m.isMeshBasicMaterial || m.isShaderMaterial) && o !== sea)) skip.push(o); });
    const render = gtao.render.bind(gtao);
    gtao.render = (...args) => { const was = skip.map((o) => o.visible); skip.forEach((o) => (o.visible = false)); render(...args); skip.forEach((o, i) => (o.visible = was[i])); };
  }
  const ready = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve();

  let level = 0;
  function degrade() { // 1: Bodenverschattung aus, 2: geringere Auflösung, 3: weniger Fell-Lagen sichtbar
    level++;
    if (level === 1 && gtao) gtao.enabled = false;
    else if (level <= 2) { const pr = Math.min(window.devicePixelRatio, 1.25); renderer.setPixelRatio(pr); composer.setPixelRatio(pr); layout(); level = 2; }
    else if (level === 3) bloom.strength *= 1; 
  }
  // Entwicklerwerkzeug: Standbild einer Station in fester Auflösung (für die Unterseiten)
  function shot(i, w = 2400, h = 1350, shiftScale = 1.25, noBunny = true) {
    const dpr = renderer.getPixelRatio();
    const hidden = []; if (noBunny) scene.traverse((o) => { if (o.userData.bunny && o.visible) { o.visible = false; hidden.push(o); } });
    renderer.setPixelRatio(1); composer.setPixelRatio(1);
    layout(w, h, shiftScale);
    state.intro = 0; state.map = state.mapTarget = 0; state.t = i;
    for (let k = 0; k < 90; k++) update(i, 1 / 30, 12 + k / 30, { x: 0, y: 0 });
    const url = renderer.domElement.toDataURL('image/jpeg', 0.88);
    renderer.setPixelRatio(dpr); composer.setPixelRatio(dpr); layout();
    hidden.forEach((o) => (o.visible = true));
    return url;
  }
  return { shot, poke, degrade, update, pickAt, setHover, kick, project, ready, state, setMap: (on) => (state.mapTarget = on ? 1 : 0) };
}
