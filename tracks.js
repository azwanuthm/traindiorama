import * as THREE from 'three';
import { GRID_SIZE, TILE_SIZE, LEVEL_HEIGHT } from './state.js';
import { gridToWorld } from './terrain.js';

// Arah kompas: 0=Utara (-Z), 1=Timur (+X), 2=Selatan (+Z), 3=Barat (-X)
export const DIRS = [
  { id: 0, dx: 0, dz: -1 },
  { id: 1, dx: 1, dz: 0 },
  { id: 2, dx: 0, dz: 1 },
  { id: 3, dx: -1, dz: 0 }
];

export function getConnectedDirs(grid, x, z) {
  const list = [];
  for (const d of DIRS) {
    const nx = x + d.dx;
    const nz = z + d.dz;
    if (nx >= 0 && nx < GRID_SIZE && nz >= 0 && nz < GRID_SIZE && grid[nz][nx].track) {
      list.push({ ...d, nx, nz, cell: grid[nz][nx] });
    }
  }
  return list;
}

export function getEdgePoint(grid, x, z, dirObj) {
  const cell = grid[z][x];
  const { wx, wz } = gridToWorld(x, z);
  const y = cell.trackElevation * LEVEL_HEIGHT + 0.14;
  const ny = dirObj.cell.trackElevation * LEVEL_HEIGHT + 0.14;
  return new THREE.Vector3(
    wx + dirObj.dx * (TILE_SIZE / 2),
    (y + ny) / 2,
    wz + dirObj.dz * (TILE_SIZE / 2)
  );
}

// Bina lengkung dalaman bagi petak (x, z) dari arah masuk (inDirId) ke arah keluar (outDirId)
export function getTileCurve(grid, x, z, inDirId, outDirId) {
  const cell = grid[z][x];
  const { wx, wz } = gridToWorld(x, z);
  const center = new THREE.Vector3(wx, cell.trackElevation * LEVEL_HEIGHT + 0.14, wz);

  const conns = getConnectedDirs(grid, x, z);
  const inDir = conns.find((c) => c.id === inDirId);
  const outDir = conns.find((c) => c.id === outDirId);

  const pStart = inDir ? getEdgePoint(grid, x, z, inDir) : center.clone();
  const pEnd = outDir ? getEdgePoint(grid, x, z, outDir) : center.clone();

  return new THREE.QuadraticBezierCurve3(pStart, center, pEnd);
}

export function buildTracks(grid, trackGroup) {
  while (trackGroup.children.length > 0) {
    trackGroup.remove(trackGroup.children[0]);
  }

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x455a64, metalness: 0.55, roughness: 0.35 });
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.85 });
  const railGuardMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.85 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 1.0 });

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = grid[z][x];
      if (!cell.track) continue;

      const { wx, wz } = gridToWorld(x, z);
      const y = cell.trackElevation * LEVEL_HEIGHT;
      const conns = getConnectedDirs(grid, x, z);

      // 1. Jambatan / Viaduct (berorientasi ikut arah rel!)
      if (cell.elevation < cell.trackElevation && !cell.tunnel) {
        const isNS = conns.some((c) => c.dx === 0);
        const bridgeGroup = new THREE.Group();
        bridgeGroup.position.set(wx, y, wz);
        if (isNS) bridgeGroup.rotation.y = Math.PI / 2;

        const deck = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.16, TILE_SIZE * 0.68), bridgeMat);
        deck.position.y = -0.08;
        deck.castShadow = true;
        deck.receiveShadow = true;
        bridgeGroup.add(deck);

        // Pagar tepi jambatan
        [-0.58, 0.58].forEach((rz) => {
          const guard = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.18, 0.08), railGuardMat);
          guard.position.set(0, 0.09, rz);
          guard.castShadow = true;
          bridgeGroup.add(guard);
        });

        // Tiang penyokong
        const pillarH = y;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.34, pillarH, 0.34), bridgeMat);
        pillar.position.y = -pillarH / 2;
        pillar.castShadow = true;
        bridgeGroup.add(pillar);

        trackGroup.add(bridgeGroup);
      }

      // 2. Gerbang Terowong
      if (cell.tunnel) {
        for (const n of conns) {
          if (!n.cell.tunnel) {
            const portal = new THREE.Group();
            const arch = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.38, 0.38), stoneMat);
            arch.position.y = 0.69;
            arch.castShadow = true;
            portal.add(arch);

            const trim = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 0.44), stoneMat);
            trim.position.y = 1.4;
            portal.add(trim);

            const hole = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.42), darkMat);
            hole.position.y = 0.48;
            portal.add(hole);

            portal.position.set(wx + n.dx * (TILE_SIZE * 0.48), y, wz + n.dz * (TILE_SIZE * 0.48));
            if (n.dx !== 0) portal.rotation.y = Math.PI / 2;
            trackGroup.add(portal);
          }
        }
        continue;
      }

      // 3. Lukisan Rel (Selekoh Melengkung vs Lurus vs Simpang)
      if (conns.length === 0) {
        addCurvedRail(
          trackGroup,
          new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(wx - 0.85, y, wz),
            new THREE.Vector3(wx, y, wz),
            new THREE.Vector3(wx + 0.85, y, wz)
          ),
          woodMat,
          railMat
        );
      } else if (conns.length === 1) {
        const pEdge = getEdgePoint(grid, x, z, conns[0]);
        pEdge.y -= 0.14;
        const pCenter = new THREE.Vector3(wx, y, wz);
        addCurvedRail(trackGroup, new THREE.QuadraticBezierCurve3(pEdge, pCenter, pCenter), woodMat, railMat);
      } else if (conns.length === 2) {
        // Lurus atau Selekoh 90° melengkung licin!
        const p1 = getEdgePoint(grid, x, z, conns[0]);
        const p2 = getEdgePoint(grid, x, z, conns[1]);
        p1.y -= 0.14;
        p2.y -= 0.14;
        const pMid = new THREE.Vector3(wx, y, wz);
        addCurvedRail(trackGroup, new THREE.QuadraticBezierCurve3(p1, pMid, p2), woodMat, railMat);
      } else {
        // Simpang T atau X (3 atau 4 cabang) + Tuil Suis Visual
        const pMid = new THREE.Vector3(wx, y, wz);
        for (const c of conns) {
          const pEdge = getEdgePoint(grid, x, z, c);
          pEdge.y -= 0.14;
          addCurvedRail(trackGroup, new THREE.QuadraticBezierCurve3(pMid, pMid, pEdge), woodMat, railMat);
        }

        // Tuil suis simpang di penjuru petak
        const swGroup = new THREE.Group();
        const swBase = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.12, 0.22),
          new THREE.MeshStandardMaterial({ color: 0x37474f })
        );
        swBase.position.y = 0.06;
        swGroup.add(swBase);

        const lever = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.34, 0.06),
          new THREE.MeshStandardMaterial({ color: 0xef4444 })
        );
        lever.position.y = 0.22;
        lever.rotation.z = (cell.switchIndex % 2 === 0 ? 1 : -1) * 0.38;
        swGroup.add(lever);

        swGroup.position.set(wx + 0.68, y, wz + 0.68);
        trackGroup.add(swGroup);
      }
    }
  }
}

function addCurvedRail(group, curve, woodMat, railMat) {
  const len = curve.getLength();
  if (len < 0.05) return;

  const steps = Math.max(3, Math.round(len / 0.32));
  const points = curve.getPoints(steps);

  for (let i = 0; i < steps; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const segLen = p1.distanceTo(p2);
    if (segLen < 0.01) continue;

    const seg = new THREE.Group();
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    seg.position.copy(mid);
    seg.lookAt(p2);

    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 0.14), woodMat);
    sleeper.position.y = 0.03;
    sleeper.receiveShadow = true;
    seg.add(sleeper);

    const railGeo = new THREE.BoxGeometry(0.08, 0.08, segLen + 0.04);
    const rL = new THREE.Mesh(railGeo, railMat);
    rL.position.set(-0.32, 0.08, 0);
    seg.add(rL);

    const rR = new THREE.Mesh(railGeo, railMat);
    rR.position.set(0.32, 0.08, 0);
    seg.add(rR);

    group.add(seg);
  }
}
