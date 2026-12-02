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

  // Tapak pulau terapung (tanah bawah)
  const baseW = GRID_SIZE * TILE_SIZE + 0.8;
  const baseGeo = new THREE.BoxGeometry(baseW, 1.4, baseW);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.95 });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = -0.7;
  baseMesh.receiveShadow = true;
  terrainGroup.add(baseMesh);

  const grassColors = {
    1: 0x9ccc65, // Tanah rata hijau pastel
    2: 0x8bc34a, // Bukit rendah
    3: 0x7cb342  // Bukit tinggi
  };
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.9 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x64b5f6,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.88
  });

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = grid[z][x];
      const { wx, wz } = gridToWorld(x, z);

      if (cell.elevation === 0) {
        // Petak Air
        const wGeo = new THREE.BoxGeometry(TILE_SIZE, 0.35, TILE_SIZE);
        const wMesh = new THREE.Mesh(wGeo, waterMat);
        wMesh.position.set(wx, 0.175, wz);
        wMesh.receiveShadow = true;
        wMesh.userData = { gx: x, gz: z };
        terrainGroup.add(wMesh);
        pickables.push(wMesh);
      } else {
        const h = cell.elevation * LEVEL_HEIGHT;
        const capH = 0.22;
        const bodyH = Math.max(0.1, h - capH);

        // Bahagian tebing / tanah
        const bodyGeo = new THREE.BoxGeometry(TILE_SIZE, bodyH, TILE_SIZE);
        const bodyMesh = new THREE.Mesh(bodyGeo, cliffMat);
        bodyMesh.position.set(wx, bodyH / 2, wz);
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        terrainGroup.add(bodyMesh);

        // Lapisan rumput atas
        const capGeo = new THREE.BoxGeometry(TILE_SIZE, capH, TILE_SIZE);
        const shade = (x + z) % 2 === 0 ? 0 : 0x050505;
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
