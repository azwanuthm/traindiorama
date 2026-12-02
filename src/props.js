import * as THREE from 'three';
import { GRID_SIZE, LEVEL_HEIGHT } from './state.js';
import { gridToWorld } from './terrain.js';

// Modul ini diasingkan khas untuk 'Asset-Swap Ready'.
// Apabila anda mempunyai model .glb nanti, anda hanya perlu ubah fungsi dalam fail ini.

function createPineMesh() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 0.55, 6),
    new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 })
  );
  trunk.position.y = 0.275;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.85 });
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.9, 6), leafMat);
  c1.position.y = 0.85;
  c1.castShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.75, 6), leafMat);
  c2.position.y = 1.35;
  c2.castShadow = true;
  g.add(c2);

  return g;
}

function createTreeMesh() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 0.65, 6),
    new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 0.9 })
  );
  trunk.position.y = 0.325;
  trunk.castShadow = true;
  g.add(trunk);

  const crown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.55, 0),
    new THREE.MeshStandardMaterial({ color: 0x66bb6a, roughness: 0.85 })
  );
  crown.position.y = 1.0;
  crown.castShadow = true;
  g.add(crown);

  return g;
}

function createHouseMesh(isSunset) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.95, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xfff8e1, roughness: 0.85 })
  );
  body.position.y = 0.475;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(1.02, 0.65, 4),
    new THREE.MeshStandardMaterial({ color: 0xd84315, roughness: 0.8 })
  );
  roof.position.y = 1.27;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  const winMat = new THREE.MeshStandardMaterial({
    color: isSunset ? 0xffd54f : 0x546e7a,
    emissive: isSunset ? 0xffb300 : 0x000000,
    emissiveIntensity: isSunset ? 0.9 : 0
  });

  const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.05), winMat);
  w1.position.set(-0.3, 0.55, 0.56);
  g.add(w1);

  const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.05), winMat);
  w2.position.set(0.3, 0.55, 0.56);
  g.add(w2);

  return g;
}

function createStationMesh(isSunset) {
  const g = new THREE.Group();
  const platform = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.18, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xbdbdbd, roughness: 0.9 })
  );
  platform.position.y = 0.09;
  platform.receiveShadow = true;
  g.add(platform);

  const hall = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.95, 0.95),
    new THREE.MeshStandardMaterial({ color: 0xffe0b2, roughness: 0.85 })
  );
  hall.position.set(0, 0.65, -0.15);
  hall.castShadow = true;
  g.add(hall);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.22, 1.25),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 })
  );
  roof.position.set(0, 1.22, -0.1);
  roof.castShadow = true;
  g.add(roof);

  const winMat = new THREE.MeshStandardMaterial({
    color: isSunset ? 0xffe082 : 0x455a64,
    emissive: isSunset ? 0xffa000 : 0x000000,
    emissiveIntensity: isSunset ? 0.95 : 0
  });
  for (let i = -0.45; i <= 0.45; i += 0.45) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.05), winMat);
    win.position.set(i, 0.68, 0.34);
    g.add(win);
  }

  return g;
}

function createLampMesh(isSunset) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.06, 1.1, 6),
    new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.6 })
  );
  pole.position.y = 0.55;
  pole.castShadow = true;
  g.add(pole);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshStandardMaterial({
      color: isSunset ? 0xfff59d : 0xeceff1,
      emissive: isSunset ? 0xffca28 : 0x000000,
      emissiveIntensity: isSunset ? 1.2 : 0
    })
  );
  bulb.position.y = 1.15;
  g.add(bulb);

  return g;
}

export function buildProps(grid, propsGroup, isSunset) {
  while (propsGroup.children.length > 0) {
    propsGroup.remove(propsGroup.children[0]);
  }

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = grid[z][x];
      if (!cell.prop || cell.elevation === 0) continue;

      let mesh = null;
      if (cell.prop === 'pine') mesh = createPineMesh();
      else if (cell.prop === 'tree') mesh = createTreeMesh();
      else if (cell.prop === 'house') mesh = createHouseMesh(isSunset);
      else if (cell.prop === 'station') mesh = createStationMesh(isSunset);
      else if (cell.prop === 'lamp') mesh = createLampMesh(isSunset);

      if (mesh) {
        const { wx, wz } = gridToWorld(x, z);
        mesh.position.set(wx, cell.elevation * LEVEL_HEIGHT, wz);
        mesh.rotation.y = (cell.propRot || 0) * (Math.PI / 2);
        propsGroup.add(mesh);
      }
    }
  }
}
