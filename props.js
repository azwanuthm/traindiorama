import * as THREE from 'three';
import { GRID_SIZE, LEVEL_HEIGHT } from './state.js';
import { gridToWorld } from './terrain.js';

// Modul ini diasingkan khas untuk 'Asset-Swap Ready'.
// Semua fungsi di bawah membina model procedural terperinci ala diorama miniatur,
// dan boleh digantikan dengan GLTFLoader (.glb) pada bila-bila masa.

function hashCoord(x, z) {
  return Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453);
}

export function createPineMesh(seed = 0) {
  const g = new THREE.Group();
  const scaleVar = 0.9 + (seed % 0.25);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.16, 0.65, 7),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 })
  );
  trunk.position.y = 0.325;
  trunk.castShadow = true;
  g.add(trunk);

  const tiers = [
    { y: 0.78, r: 0.66, h: 0.78, col: 0x388e3c, rot: 0.1 },
    { y: 1.18, r: 0.53, h: 0.72, col: 0x43a047, rot: 0.65 },
    { y: 1.54, r: 0.38, h: 0.62, col: 0x4caf50, rot: 1.2 },
    { y: 1.84, r: 0.22, h: 0.45, col: 0x66bb6a, rot: 1.8 }
  ];

  tiers.forEach((t) => {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(t.r, t.h, 7),
      new THREE.MeshStandardMaterial({ color: t.col, roughness: 0.84, flatShading: true })
    );
    cone.position.y = t.y;
    cone.rotation.y = t.rot + seed;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  });

  g.scale.setScalar(scaleVar);
  return g;
}

export function createTreeMesh(seed = 0) {
  const g = new THREE.Group();
  const scaleVar = 0.9 + (seed % 0.24);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, 0.75, 7), woodMat);
  trunk.position.y = 0.375;
  trunk.castShadow = true;
  g.add(trunk);

  // Dahan kecil bercabang
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.4, 5), woodMat);
  branch.position.set(0.14, 0.65, 0.06);
  branch.rotation.z = -0.55;
  g.add(branch);

  // Gugusan daun berlapis (multi-puff low poly)
  const leafPalette = [0x66bb6a, 0x7cb342, 0x81c784, 0x558b2f];
  const puffs = [
    { x: 0, y: 1.15, z: 0, r: 0.48 },
    { x: -0.28, y: 0.98, z: 0.16, r: 0.36 },
    { x: 0.28, y: 1.02, z: -0.14, r: 0.38 },
    { x: 0.06, y: 0.96, z: 0.28, r: 0.33 },
    { x: -0.08, y: 1.32, z: -0.08, r: 0.32 }
  ];

  puffs.forEach((p, idx) => {
    const col = leafPalette[(idx + Math.floor(seed * 10)) % leafPalette.length];
    const puff = new THREE.Mesh(
      new THREE.DodecahedronGeometry(p.r, 0),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.85, flatShading: true })
    );
    puff.position.set(p.x, p.y, p.z);
    puff.rotation.set(seed + idx, seed * 2, idx * 0.5);
    puff.castShadow = true;
    puff.receiveShadow = true;
    g.add(puff);
  });

  g.scale.setScalar(scaleVar);
  return g;
}

export function createRockMesh(seed = 0) {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x90a4ae,
    roughness: 0.92,
    flatShading: true
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x8bc34a,
    roughness: 0.88,
    flatShading: true
  });

  const stones = [
    { x: -0.15, y: 0.24, z: 0.05, sx: 0.45, sy: 0.34, sz: 0.38 },
    { x: 0.28, y: 0.18, z: -0.12, sx: 0.32, sy: 0.24, sz: 0.3 },
    { x: 0.08, y: 0.14, z: 0.32, sx: 0.26, sy: 0.18, sz: 0.24 }
  ];

  stones.forEach((s, idx) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
    m.scale.set(s.sx, s.sy, s.sz);
    m.position.set(s.x, s.y, s.z);
    m.rotation.set(idx * 0.7, seed + idx, 0.3);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  });

  // Tompok lumut/rumput kecil di celah batu
  const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mossMat);
  tuft.position.set(-0.35, 0.12, 0.25);
  g.add(tuft);

  return g;
}

export function createHouseMesh(isSunset, seed = 0) {
  const g = new THREE.Group();
  const variant = Math.floor(seed * 10) % 3;
  const roofColors = [0xc2410c, 0x475569, 0x6d4c41];
  const roofColor = roofColors[variant];

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.85 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.8 });

  // Tapak batu asas
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 1.24), stoneMat);
  plinth.position.y = 0.08;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Dinding utama
  const w = 1.32;
  const h = 0.88;
  const d = 1.14;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = 0.16 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Rasuk kayu gaya Tudor (Half-Timbered Beams) pada bucu & tengah dinding
  const beamThickness = 0.065;
  const corners = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2]
  ];
  corners.forEach(([cx, cz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(beamThickness, h, beamThickness), timberMat);
    post.position.set(cx, 0.16 + h / 2, cz);
    g.add(post);
  });

  // Rasuk melintang atas & tengah
  const topBelt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.06, d + 0.04), timberMat);
  topBelt.position.y = 0.16 + h;
  g.add(topBelt);

  const midBelt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.05, d + 0.03), timberMat);
  midBelt.position.y = 0.16 + h * 0.52;
  g.add(midBelt);

  // Bumbung segitiga (Gable Roof) menggunakan Prism / ExtrudeGeometry
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.76, 0);
  roofShape.lineTo(0.76, 0);
  roofShape.lineTo(0, 0.62);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 1.32,
    bevelEnabled: false
  });
  roofGeo.center();
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.16 + h + 0.3;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Dinding gable (segitiga krim dengan rasuk kayu di bawah bumbung)
  const gableGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 1.15,
    bevelEnabled: false
  });
  gableGeo.center();
  const gable = new THREE.Mesh(gableGeo, wallMat);
  gable.scale.set(0.92, 0.92, 1);
  gable.position.y = 0.16 + h + 0.27;
  g.add(gable);

  // Cerobong asap bata
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.58, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 })
  );
  chimney.position.set(0.38, 1.48, -0.22);
  chimney.castShadow = true;
  g.add(chimney);

  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.28), timberMat);
  chimneyCap.position.set(0.38, 1.78, -0.22);
  g.add(chimneyCap);

  // Pintu kayu hadapan (+Z) & anak tangga
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.46, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 })
  );
  door.position.set(0, 0.39, d / 2 + 0.02);
  g.add(door);

  const step = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.18), stoneMat);
  step.position.set(0, 0.04, d / 2 + 0.1);
  g.add(step);

  // Tingkap berbingkai + kotak bunga
  const winMat = new THREE.MeshStandardMaterial({
    color: isSunset ? 0xffe082 : 0x475569,
    emissive: isSunset ? 0xffb300 : 0x000000,
    emissiveIntensity: isSunset ? 0.95 : 0
  });

  const addWindow = (wx, wy, wz, ry = 0) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.04), timberMat);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.05), winMat);
    wg.add(frame, glass);

    // Kotak bunga kecil di bawah tingkap
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), timberMat);
    box.position.set(0, -0.15, 0.03);
    const flower = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.05, 0.06),
      new THREE.MeshStandardMaterial({ color: variant === 1 ? 0xf43f5e : 0xfbbf24 })
    );
    flower.position.set(0, -0.11, 0.03);
    wg.add(box, flower);

    wg.position.set(wx, wy, wz);
    wg.rotation.y = ry;
    g.add(wg);
  };

  addWindow(-0.38, 0.56, d / 2 + 0.01, 0);
  addWindow(0.38, 0.56, d / 2 + 0.01, 0);
  addWindow(w / 2 + 0.01, 0.58, 0, Math.PI / 2);
  addWindow(-w / 2 - 0.01, 0.58, 0, -Math.PI / 2);

  return g;
}

export function createStationMesh(isSunset) {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.85 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 });

  // Platform batu stesen
  const platform = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.2, 1.75), stoneMat);
  platform.position.y = 0.1;
  platform.receiveShadow = true;
  g.add(platform);

  // Bangunan utama 2 tingkat di tengah
  const mainHall = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.15, 0.92), wallMat);
  mainHall.position.set(0, 0.2 + 0.575, -0.28);
  mainHall.castShadow = true;
  mainHall.receiveShadow = true;
  g.add(mainHall);

  // Sayap tepi stesen
  const sideWing = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.78, 0.82), wallMat);
  sideWing.position.set(0, 0.2 + 0.39, -0.3);
  sideWing.castShadow = true;
  g.add(sideWing);

  // Bumbung utama & bumbung sayap
  const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.24, 1.12), roofMat);
  mainRoof.position.set(0, 1.45, -0.28);
  mainRoof.castShadow = true;
  g.add(mainRoof);

  const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.16, 0.98), roofMat);
  wingRoof.position.set(0, 1.04, -0.3);
  wingRoof.castShadow = true;
  g.add(wingRoof);

  // Kanopi teduhan platform (+Z menghadap rel)
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(1.76, 0.07, 0.52),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 })
  );
  awning.position.set(0, 0.86, 0.32);
  awning.rotation.x = 0.14;
  awning.castShadow = true;
  g.add(awning);

  // Tiang penyokong kanopi
  [-0.72, 0.72].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 6), timberMat);
    post.position.set(px, 0.52, 0.5);
    g.add(post);
  });

  // Jam Stesen bulat di bahagian atas
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), timberMat);
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(0, 1.16, 0.2);
  g.add(clockRim);

  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.07, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: isSunset ? 0xfff59d : 0x000000,
      emissiveIntensity: isSunset ? 0.6 : 0
    })
  );
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 1.16, 0.205);
  g.add(clockFace);

  // Tingkap stesen
  const winMat = new THREE.MeshStandardMaterial({
    color: isSunset ? 0xffe082 : 0x455a64,
    emissive: isSunset ? 0xffa000 : 0x000000,
    emissiveIntensity: isSunset ? 0.95 : 0
  });
  [-0.58, -0.2, 0.2, 0.58].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.04), winMat);
    win.position.set(wx, 0.6, 0.12);
    g.add(win);
  });

  // Bangku menunggu kayu di atas platform
  [-0.45, 0.45].forEach((bx) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.14), timberMat);
    bench.position.set(bx, 0.28, 0.62);
    g.add(bench);
  });

  return g;
}

export function createLighthouseMesh(isSunset) {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });

  // Tapak batu bulat
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.28, 12), stoneMat);
  base.position.y = 0.14;
  base.receiveShadow = true;
  g.add(base);

  // Badan menara berbelang putih-merah
  const segs = [
    { y: 0.55, rBot: 0.52, rTop: 0.46, h: 0.55, mat: whiteMat },
    { y: 1.05, rBot: 0.46, rTop: 0.41, h: 0.45, mat: redMat },
    { y: 1.5, rBot: 0.41, rTop: 0.36, h: 0.45, mat: whiteMat }
  ];
  segs.forEach((s) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 12), s.mat);
    m.position.y = s.y;
    m.castShadow = true;
    g.add(m);
  });

  // Pelantar tinjau atas
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.44, 0.08, 12), darkMat);
  gallery.position.y = 1.76;
  g.add(gallery);

  // Rumah lampu kaca bercahaya
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.26, 0.34, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: isSunset ? 1.8 : 0.75
    })
  );
  lantern.position.y = 1.96;
  g.add(lantern);

  // Kubah bumbung rumah api
  const dome = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 10), redMat);
  dome.position.y = 2.26;
  dome.castShadow = true;
  g.add(dome);

  return g;
}

export function createLampMesh(isSunset) {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.6 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.2, 6), ironMat);
  base.position.y = 0.1;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 1.05, 6), ironMat);
  pole.position.y = 0.62;
  pole.castShadow = true;
  g.add(pole);

  const lantern = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.22, 0.2),
    new THREE.MeshStandardMaterial({
      color: isSunset ? 0xfff59d : 0xe2e8f0,
      emissive: isSunset ? 0xffca28 : 0x000000,
      emissiveIntensity: isSunset ? 1.4 : 0
    })
  );
  lantern.position.y = 1.22;
  g.add(lantern);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 4), ironMat);
  cap.position.y = 1.39;
  cap.rotation.y = Math.PI / 4;
  g.add(cap);

  return g;
}

export function createPropMeshByType(type, isSunset, seed = 0) {
  if (type === 'pine') return createPineMesh(seed);
  if (type === 'tree') return createTreeMesh(seed);
  if (type === 'rock') return createRockMesh(seed);
  if (type === 'house') return createHouseMesh(isSunset, seed);
  if (type === 'station') return createStationMesh(isSunset);
  if (type === 'lighthouse') return createLighthouseMesh(isSunset);
  if (type === 'lamp') return createLampMesh(isSunset);
  return null;
}

export function buildProps(grid, propsGroup, isSunset) {
  while (propsGroup.children.length > 0) {
    propsGroup.remove(propsGroup.children[0]);
  }

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = grid[z][x];
      if (!cell.prop || cell.elevation === 0) continue;

      const seed = hashCoord(x, z);
      const mesh = createPropMeshByType(cell.prop, isSunset, seed);

      if (mesh) {
        const { wx, wz } = gridToWorld(x, z);
        mesh.position.set(wx, cell.elevation * LEVEL_HEIGHT, wz);
        mesh.rotation.y = (cell.propRot || 0) * (Math.PI / 2);
        propsGroup.add(mesh);
      }
    }
  }
}
