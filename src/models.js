import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';

// In Blender modellierte Objekte (tools/*.py → public/models/*.glb)
const NAMES = ['rocket', 'lighthouse', 'phone', 'browser', 'vertrieb', 'funnel', 'honeypot', 'kit'];
const cache = {};
export async function loadModels() {
  const loader = new GLTFLoader();
  await Promise.all(NAMES.map(async (n) => (cache[n] = (await loader.loadAsync(`/models/${n}.glb`)).scene)));
  cache.boulder = (await loader.loadAsync('/models/boulder/boulder_01_1k.gltf')).scene;
}
function dress(root, mats) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = mats[o.material.name] ?? o.material;
    o.castShadow = o.material.transparent !== true && !o.material.isMeshBasicMaterial;
    o.receiveShadow = o.castShadow;
  });
  return root;
}
// ganzes Modell als Kopie, Blender-Materialnamen → Szenen-Materialien
export const model = (name, mats) => dress(cache[name].clone(true), mats);
// einzelnes Teil aus einem Modell, in einer Gruppe zum freien Platzieren
export function part(file, name, mats) {
  const g = new THREE.Group();
  const p = dress(cache[file].getObjectByName(name).clone(true), mats);
  g.add(p);
  return g;
}

export const raw = (name) => cache[name];
