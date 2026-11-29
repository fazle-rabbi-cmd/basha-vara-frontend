import * as THREE from 'three';
import { getCityLayout, CAMERA, CITY, LAKE, cameraPosition } from './components/features/hero/components/city/city-layout.ts';

console.log('Testing city-layout and Three.js scene building...');
try {
  const layout = getCityLayout();
  console.log('Layout boxes count:', layout.boxes.length);
  console.log('Layout balconies count:', layout.balconies.length);
  console.log('Layout trees count:', layout.trees.length);
  console.log('Layout lamps count:', layout.lamps.length);
  console.log('Layout pins count:', layout.pins.length);

  // Check camera position
  const [cx, cy, cz] = cameraPosition(CAMERA.azimuth, CAMERA.elevation);
  console.log('Camera pos:', cx, cy, cz);
  console.log('Target:', CAMERA.target);

  // Check BoxGeometry translations and mesh creation
  const scene = new THREE.Scene();
  layout.boxes.forEach(b => {
    const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
    geo.translate(0, b.h / 2, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(b.x, b.y, b.z);
    scene.add(mesh);
  });
  console.log('Scene children count:', scene.children.length);
  console.log('All basic geometries built successfully!');
} catch (e) {
  console.error('Error in build test:', e);
}
