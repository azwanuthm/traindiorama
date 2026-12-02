import * as THREE from 'three';
import { GRID_SIZE, TILE_SIZE, LEVEL_HEIGHT } from './state.js';

export function gridToWorld(x, z) {
  const half = (GRID_SIZE * TILE_SIZE) / 2;
  return {
    wx: x * TILE_SIZE - half + TILE_SIZE / 2,
    wz: z * TILE_SIZE - half + TILE_SIZE / 2
  };
}

export function buildTerrain(grid, terrainGroup) {
  while (terrainGroup.children.length > 0) {
    terrainGroup.remove(terrainGroup.children[0]);
  }

  const pickables = [];

  // Tapak pulau terapung berlapis (tanah gelap + batu bawah)
  const baseW = GRID_SIZE * TILE_SIZE + 0.8;
  const soilMesh = new THREE.Mesh(
    new THREE.BoxGeometry(baseW, 0.9, baseW),
    new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.95 })
  );
  soilMesh.position.y = -0.45;
  soilMesh.receiveShadow = true;
  terrainGroup.add(soilMesh);

  const rockBase = new THREE.Mesh(
    new THREE.BoxGeometry(baseW - 0.6, 0.9, baseW - 0.6),
    new THREE.MeshStandardMaterial({ color: 0x6d5c54, roughness: 0.98 })
  );
  rockBase.position.y = -1.35;
  terrainGroup.add(rockBase);

  const grassColors = {
    1: 0xa5d66b, // Hijau padang pastel hangat
    2: 0x94c958, // Bukit rendah
    3: 0x82b846  // Bukit tinggi
  };
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.9 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x6ec6ff,
    roughness: 0.22,
    metalness: 0.08,
    transparent: true,
    opacity: 0.88
  });

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = grid[z][x];
      const { wx, wz } = gridToWorld(x, z);

      if (cell.elevation === 0) {
        const wGeo = new THREE.BoxGeometry(TILE_SIZE, 0.34, TILE_SIZE);
        const wMesh = new THREE.Mesh(wGeo, waterMat);
        wMesh.position.set(wx, 0.17, wz);
        wMesh.receiveShadow = true;
        wMesh.userData = { gx: x, gz: z };
        terrainGroup.add(wMesh);
        pickables.push(wMesh);
      } else {
        const h = cell.elevation * LEVEL_HEIGHT;
        const capH = 0.22;
        const bodyH = Math.max(0.1, h - capH);

        const bodyGeo = new THREE.BoxGeometry(TILE_SIZE, bodyH, TILE_SIZE);
        const bodyMesh = new THREE.Mesh(bodyGeo, cliffMat);
        bodyMesh.position.set(wx, bodyH / 2, wz);
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        terrainGroup.add(bodyMesh);

        const capGeo = new THREE.BoxGeometry(TILE_SIZE, capH, TILE_SIZE);
        const shade = (x + z) % 2 === 0 ? 0 : 0x050604;
        const capMat = new THREE.MeshStandardMaterial({
          color: grassColors[cell.elevation] - shade,
          roughness: 0.85
        });
        const capMesh = new THREE.Mesh(capGeo, capMat);
        capMesh.position.set(wx, bodyH + capH / 2, wz);
        capMesh.castShadow = true;
        capMesh.receiveShadow = true;
        capMesh.userData = { gx: x, gz: z };
        terrainGroup.add(capMesh);
        pickables.push(capMesh);
      }
    }
  }

  return pickables;
}
