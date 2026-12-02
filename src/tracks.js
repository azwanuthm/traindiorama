import * as THREE from 'three';
import { GRID_SIZE, TILE_SIZE, LEVEL_HEIGHT } from './state.js';
import { gridToWorld } from './terrain.js';

const DIRS = [
  { dx: 0, dz: -1, bit: 1 }, // N
  { dx: 1, dz: 0, bit: 2 },  // E
  { dx: 0, dz: 1, bit: 4 },  // S
  { dx: -1, dz: 0, bit: 8 }  // W
];

function getNeighbors(grid, x, z) {
  const list = [];
  for (const d of DIRS) {
    const nx = x + d.dx;
    const nz = z + d.dz;
    if (nx >= 0 && nx < GRID_SIZE && nz >= 0 && nz < GRID_SIZE && grid[nz][nx].track) {
      list.push({ ...d, cell: grid[nz][nx] });
    }
  }
  return list;
}

export function buildTracks(grid, trackGroup) {
  while (trackGroup.children.length > 0) {
    trackGroup.remove(trackGroup.children[0]);
  }

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x455a64, metalness: 0.5, roughness: 0.4 });
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.85 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 1.0 });

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = grid[z][x];
      if (!cell.track) continue;

      const { wx, wz } = gridToWorld(x, z);
      const y = cell.trackElevation * LEVEL_HEIGHT;
      const neighbors = getNeighbors(grid, x, z);

      // Jambatan / Viaduct jika di atas air atau lebih tinggi dari tanah
      if (cell.elevation < cell.trackElevation && !cell.tunnel) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.16, TILE_SIZE * 0.65), bridgeMat);
        deck.position.set(wx, y - 0.08, wz);
        deck.castShadow = true;
        deck.receiveShadow = true;
        trackGroup.add(deck);

        const pillarH = y;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, pillarH, 0.32), bridgeMat);
        pillar.position.set(wx, pillarH / 2, wz);
        pillar.castShadow = true;
        trackGroup.add(pillar);
      }

      // Gerbang Terowong jika petak ini adalah terowong & bersempadan dengan petak bukan terowong
      if (cell.tunnel) {
        for (const n of neighbors) {
          if (!n.cell.tunnel) {
            const portal = new THREE.Group();
            const arch = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.35, 0.35), stoneMat);
            arch.position.y = 0.68;
            arch.castShadow = true;
            portal.add(arch);

            const hole = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.38), darkMat);
            hole.position.y = 0.48;
            portal.add(hole);

            portal.position.set(wx + n.dx * (TILE_SIZE * 0.48), y, wz + n.dz * (TILE_SIZE * 0.48));
            if (n.dx !== 0) portal.rotation.y = Math.PI / 2;
            trackGroup.add(portal);
          }
        }
        continue; // Rel di dalam bukit tidak perlu dilukis penuh
      }

      // Lukis segmen rel ke setiap jiran (sokong cerun / ramp secara automatik!)
      if (neighbors.length === 0) {
        // Petak rel tunggal
        addSegment(trackGroup, new THREE.Vector3(wx - 0.8, y, wz), new THREE.Vector3(wx + 0.8, y, wz), woodMat, railMat);
      } else {
        for (const n of neighbors) {
          const ny = n.cell.trackElevation * LEVEL_HEIGHT;
          const midY = (y + ny) / 2;
          const start = new THREE.Vector3(wx, y, wz);
          const end = new THREE.Vector3(
            wx + n.dx * (TILE_SIZE / 2),
            midY,
            wz + n.dz * (TILE_SIZE / 2)
          );
          addSegment(trackGroup, start, end, woodMat, railMat);
        }
      }
    }
  }
}

function addSegment(group, p1, p2, woodMat, railMat) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  if (len < 0.05) return;

  const segGroup = new THREE.Group();
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  segGroup.position.copy(mid);
  segGroup.lookAt(p2);

  // Sleepers kayu
  const count = Math.max(2, Math.round(len / 0.38));
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count - 0.5;
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.14), woodMat);
    sleeper.position.set(0, 0.03, t * len);
    sleeper.receiveShadow = true;
    segGroup.add(sleeper);
  }

  // Dua batang rel besi
  const railGeo = new THREE.BoxGeometry(0.08, 0.08, len + 0.06);
  const rLeft = new THREE.Mesh(railGeo, railMat);
  rLeft.position.set(-0.32, 0.08, 0);
  segGroup.add(rLeft);

  const rRight = new THREE.Mesh(railGeo, railMat);
  rRight.position.set(0.32, 0.08, 0);
  segGroup.add(rRight);

  group.add(segGroup);
}

// Ekstrak laluan lengkung 3D (CatmullRomCurve3) daripada grid landasan
export function buildTrackCurve(grid) {
  let startCell = null;
  for (let z = 0; z < GRID_SIZE && !startCell; z++) {
    for (let x = 0; x < GRID_SIZE && !startCell; x++) {
      if (grid[z][x].track) startCell = grid[z][x];
    }
  }
  if (!startCell) return null;

  const visited = new Set();
  const path = [];
  let curr = startCell;

  while (curr) {
    const key = `${curr.x},${curr.z}`;
    visited.add(key);
    path.push(curr);

    const neighbors = getNeighbors(grid, curr.x, curr.z);
    let next = null;
    for (const n of neighbors) {
      if (!visited.has(`${n.cell.x},${n.cell.z}`)) {
        next = n.cell;
        break;
      }
    }
    curr = next;
  }

  if (path.length < 3) return null;

  // Semak sama ada hujung bersambung dengan pangkal (litar tertutup)
  const first = path[0];
  const last = path[path.length - 1];
  const closed = Math.abs(first.x - last.x) + Math.abs(first.z - last.z) === 1;

  const points = path.map((c) => {
    const { wx, wz } = gridToWorld(c.x, c.z);
    return new THREE.Vector3(wx, c.trackElevation * LEVEL_HEIGHT + 0.14, wz);
  });

  return new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.35);
}
