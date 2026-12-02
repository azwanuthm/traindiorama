import * as THREE from 'three';
import { GRID_SIZE } from './state.js';
import { getConnectedDirs, getTileCurve } from './tracks.js';

export class TrainSystem {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    this.grid = null;
    this.currTile = null;
    this.inDirId = 3; // Arah datang
    this.outDirId = 1; // Arah tuju
    this.tileT = 0.5;
    this.direction = 1; // 1 = ke hadapan, -1 = undur

    this.cars = [];
    this.wheels = [];
    this.rods = [];
    this.trail = []; // Jejak posisi tepat untuk gerabak mengekori lokomotif
    this.smokeParticles = [];
    this.smokeTimer = 0;
    this.headlightMat = null;

    this._buildTrain();
  }

  _addWheelSet(parent, zPos, radius = 0.19, isDriver = false) {
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 });
    const spokeMat = new THREE.MeshStandardMaterial({ color: isDriver ? 0xdc2626 : 0x475569, roughness: 0.6 });

    [-0.34, 0.34].forEach((xPos) => {
      const wheelGroup = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.07, 14), tireMat);
      tire.rotation.z = Math.PI / 2;
      wheelGroup.add(tire);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, 0.08, 10), spokeMat);
      hub.rotation.z = Math.PI / 2;
      wheelGroup.add(hub);

      wheelGroup.position.set(xPos, radius, zPos);
      parent.add(wheelGroup);
      this.wheels.push({ mesh: wheelGroup, radius });
    });
  }

  _buildTrain() {
    const darkIron = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 });
    const crimson = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.25 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.85 });

    // ==========================================
    // 1. LOKOMOTIF WAP TERPERINCI (+Z ialah depan)
    // ==========================================
    const loco = new THREE.Group();

    // Casis utama & bumper depan/belakang
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 1.56), darkIron);
    chassis.position.set(0, 0.28, 0);
    chassis.castShadow = true;
    loco.add(chassis);

    const frontBuffer = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.08), crimson);
    frontBuffer.position.set(0, 0.28, 0.8);
    loco.add(frontBuffer);

    // Cowcatcher (penolak halangan V di hadapan)
    const cow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 4), crimson);
    cow.rotation.x = Math.PI / 2;
    cow.rotation.z = Math.PI / 4;
    cow.position.set(0, 0.18, 0.9);
    loco.add(cow);

    // Dandang silinder (Boiler) + gelang loyang
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.98, 14), darkIron);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 0.58, 0.24);
    boiler.castShadow = true;
    loco.add(boiler);

    [0.05, 0.35, 0.62].forEach((bz) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 14), brass);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.58, bz);
      loco.add(band);
    });

    // Kubah wap loyang (Steam dome) & serombong asap
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), brass);
    dome.position.set(0, 0.9, 0.18);
    loco.add(dome);

    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.36, 10), darkIron);
    chimney.position.set(0, 1.0, 0.55);
    chimney.castShadow = true;
    loco.add(chimney);

    const chimneyRim = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.04, 10), brass);
    chimneyRim.position.set(0, 1.18, 0.55);
    loco.add(chimneyRim);

    // Lampu hadapan
    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfacc15,
      emissiveIntensity: 0.45
    });
    const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10), brass);
    lampHousing.rotation.x = Math.PI / 2;
    lampHousing.position.set(0, 0.6, 0.76);
    loco.add(lampHousing);

    const lampLens = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), this.headlightMat);
    lampLens.position.set(0, 0.6, 0.81);
    loco.add(lampLens);

    // Kabin pemandu (Cab) + bumbung melengkung
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.74, 0.62), crimson);
    cab.position.set(0, 0.72, -0.46);
    cab.castShadow = true;
    loco.add(cab);

    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.76), wood);
    cabRoof.position.set(0, 1.12, -0.46);
    cabRoof.castShadow = true;
    loco.add(cabRoof);

    // Tingkap kabin
    [-0.42, 0.42].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.28), this.headlightMat);
      win.position.set(wx, 0.82, -0.46);
      loco.add(win);
    });

    // 3 pasang roda pemacu + rod penyambung sisi
    [-0.45, 0.0, 0.45].forEach((wz) => this._addWheelSet(loco, wz, 0.2, true));

    [-0.4, 0.4].forEach((rx) => {
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.96), brass);
      rod.position.set(rx, 0.2, 0);
      loco.add(rod);
      this.rods.push({ mesh: rod, baseX: rx });
    });

    this.group.add(loco);
    this.cars.push({ mesh: loco, offset: 0 });

    // ==========================================
    // 2. GERABAK ARANG (COAL TENDER)
    // ==========================================
    const tender = this._createCoalTender(darkIron, crimson);
    this.group.add(tender);
    this.cars.push({ mesh: tender, offset: 1.48 });

    // ==========================================
    // 3. GERABAK KAYU BALAK (LOG WAGON)
    // ==========================================
    const logWagon = this._createLogWagon(wood, darkIron);
    this.group.add(logWagon);
    this.cars.push({ mesh: logWagon, offset: 2.96 });

    // ==========================================
    // 4. GERABAK TANGKI KUNING (TANKER)
    // ==========================================
    const tanker = this._createTankerWagon(darkIron);
    this.group.add(tanker);
    this.cars.push({ mesh: tanker, offset: 4.44 });

    // ==========================================
    // 5. GERABAK PENUMPANG VINTAGE
    // ==========================================
    const coach = this._createPassengerCoach(wood);
    this.group.add(coach);
    this.cars.push({ mesh: coach, offset: 5.92 });
  }

  _createCoalTender(darkIron, crimson) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.48, 1.15), darkIron);
    body.position.y = 0.44;
    body.castShadow = true;
    g.add(body);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 1.2), crimson);
    trim.position.y = 0.24;
    g.add(trim);

    const coal = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.38, 1),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.98, flatShading: true })
    );
    coal.scale.set(0.85, 0.48, 1.25);
    coal.position.y = 0.68;
    g.add(coal);

    [-0.32, 0.32].forEach((wz) => this._addWheelSet(g, wz, 0.16, false));
    return g;
  }

  _createLogWagon(wood, darkIron) {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 1.24), wood);
    deck.position.y = 0.26;
    deck.castShadow = true;
    g.add(deck);

    // Tiang sisi (stanchions)
    [-0.36, 0.36].forEach((sx) => {
      [-0.42, 0, 0.42].forEach((sz) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), darkIron);
        post.position.set(sx, 0.48, sz);
        g.add(post);
      });
    });

    // Timbunan kayu balak
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 });
    const logPositions = [
      [-0.18, 0.42], [0, 0.42], [0.18, 0.42],
      [-0.09, 0.56], [0.09, 0.56]
    ];
    logPositions.forEach(([lx, ly]) => {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.12, 8), barkMat);
      log.rotation.x = Math.PI / 2;
      log.position.set(lx, ly, 0);
      log.castShadow = true;
      g.add(log);
    });

    [-0.35, 0.35].forEach((wz) => this._addWheelSet(g, wz, 0.16, false));
    return g;
  }

  _createTankerWagon(darkIron) {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 1.24), darkIron);
    deck.position.y = 0.26;
    deck.castShadow = true;
    g.add(deck);

    const tankMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.06, 14), tankMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.y = 0.58;
    tank.castShadow = true;
    g.add(tank);

    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 10), darkIron);
    hatch.position.y = 0.88;
    g.add(hatch);

    [-0.35, 0.35].forEach((wz) => this._addWheelSet(g, wz, 0.16, false));
    return g;
  }

  _createPassengerCoach(wood) {
    const g = new THREE.Group();
    const lower = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.34, 1.24),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 })
    );
    lower.position.y = 0.38;
    lower.castShadow = true;
    g.add(lower);

    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.3, 1.22),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 })
    );
    upper.position.y = 0.7;
    upper.castShadow = true;
    g.add(upper);

    // Tingkap penumpang
    [-0.34, 0, 0.34].forEach((wz) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.16, 0.2), this.headlightMat);
      win.position.set(0, 0.7, wz);
      g.add(win);
    });

    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 1.34), wood);
    roof.position.y = 0.9;
    roof.castShadow = true;
    g.add(roof);

    [-0.36, 0.36].forEach((wz) => this._addWheelSet(g, wz, 0.16, false));
    return g;
  }

  setSunset(isSunset) {
    if (this.headlightMat) {
      this.headlightMat.emissiveIntensity = isSunset ? 1.5 : 0.35;
    }
  }

  flipDirection() {
    this.direction *= -1;
  }

  // Tetapkan graf rel baharu tanpa melompat secara rawak
  syncWithGrid(grid) {
    this.grid = grid;

    // Semak jika petak semasa masih mempunyai rel
    if (
      this.currTile &&
      grid[this.currTile.z] &&
      grid[this.currTile.z][this.currTile.x] &&
      grid[this.currTile.z][this.currTile.x].track
    ) {
      this.currTile = grid[this.currTile.z][this.currTile.x];
      const conns = getConnectedDirs(grid, this.currTile.x, this.currTile.z);
      if (conns.length > 0 && !conns.some((c) => c.id === this.outDirId)) {
        this.outDirId = conns[0].id;
      }
      this.group.visible = true;
      return;
    }

    // Cari petak rel pertama yang sah
    let found = null;
    for (let z = 0; z < GRID_SIZE && !found; z++) {
      for (let x = 0; x < GRID_SIZE && !found; x++) {
        if (grid[z][x].track) found = grid[z][x];
      }
    }

    if (!found) {
      this.currTile = null;
      this.group.visible = false;
      return;
    }

    this.currTile = found;
    const conns = getConnectedDirs(grid, found.x, found.z);
    if (conns.length >= 2) {
      this.inDirId = conns[0].id;
      this.outDirId = conns[1].id;
    } else if (conns.length === 1) {
      this.outDirId = conns[0].id;
      this.inDirId = (conns[0].id + 2) % 4;
    } else {
      this.inDirId = 3;
      this.outDirId = 1;
    }
    this.tileT = 0.5;
    this.trail = [];
    this.group.visible = true;
  }

  getHeadPosition() {
    return this.cars[0].mesh.position.clone();
  }

  _advanceTile(forward) {
    const exitDirId = forward ? this.outDirId : this.inDirId;
    const conns = getConnectedDirs(this.grid, this.currTile.x, this.currTile.z);
    const step = conns.find((c) => c.id === exitDirId);

    if (!step) {
      // Hujung mati: pusing balik dengan kemas!
      this.direction *= -1;
      return;
    }

    const nextCell = step.cell;
    const enteredFromId = (exitDirId + 2) % 4;
    const nextConns = getConnectedDirs(this.grid, nextCell.x, nextCell.z);
    const otherChoices = nextConns.filter((c) => c.id !== enteredFromId);

    let nextOutId = enteredFromId;
    if (otherChoices.length === 1) {
      nextOutId = otherChoices[0].id;
    } else if (otherChoices.length > 1) {
      // Simpang T/X: ikut suis simpang pada petak tersebut!
      const idx = (nextCell.switchIndex || 0) % otherChoices.length;
      nextOutId = otherChoices[idx].id;
    }

    this.currTile = nextCell;
    if (forward) {
      this.inDirId = enteredFromId;
      this.outDirId = nextOutId;
      this.tileT -= 1;
    } else {
      this.outDirId = enteredFromId;
      this.inDirId = nextOutId;
      this.tileT += 1;
    }
  }

  update(dt, userSpeed) {
    if (!this.currTile || !this.grid) return;

    const effectiveSpeed = userSpeed * this.direction;
    const curve = getTileCurve(this.grid, this.currTile.x, this.currTile.z, this.inDirId, this.outDirId);
    const curveLen = Math.max(0.5, curve.getLength());

    if (Math.abs(effectiveSpeed) > 0.01) {
      const dist = effectiveSpeed * 2.35 * dt;
      this.tileT += dist / curveLen;

      if (this.tileT >= 1) {
        this._advanceTile(true);
      } else if (this.tileT <= 0) {
        this._advanceTile(false);
      }
    }

    const activeCurve = getTileCurve(this.grid, this.currTile.x, this.currTile.z, this.inDirId, this.outDirId);
    const clampedT = Math.max(0, Math.min(1, this.tileT));
    const headPos = activeCurve.getPoint(clampedT);
    const tangent = activeCurve.getTangent(clampedT).normalize();
    if (this.direction < 0) tangent.negate();

    const head = this.cars[0].mesh;
    head.position.copy(headPos);
    const lookTarget = headPos.clone().add(tangent);
    head.lookAt(lookTarget);

    // Rekod jejak pergerakan untuk gerabak belakang
    if (Math.abs(effectiveSpeed) > 0.01 || this.trail.length === 0) {
      const last = this.trail[0];
      if (!last || last.pos.distanceTo(headPos) > 0.04) {
        this.trail.unshift({ pos: headPos.clone(), quat: head.quaternion.clone() });
        if (this.trail.length > 260) this.trail.pop();
      }
    }

    // Kemas kini posisi gerabak mengikut jarak sebenar di atas jejak rel
    for (let c = 1; c < this.cars.length; c++) {
      const car = this.cars[c];
      let accDist = 0;
      let placed = false;

      for (let i = 0; i < this.trail.length - 1; i++) {
        const segD = this.trail[i].pos.distanceTo(this.trail[i + 1].pos);
        if (accDist + segD >= car.offset) {
          const alpha = segD > 0.0001 ? (car.offset - accDist) / segD : 0;
          car.mesh.position.lerpVectors(this.trail[i].pos, this.trail[i + 1].pos, alpha);
          car.mesh.quaternion.slerpQuaternions(this.trail[i].quat, this.trail[i + 1].quat, alpha);
          placed = true;
          break;
        }
        accDist += segD;
      }

      if (!placed) {
        const backOffset = tangent.clone().multiplyScalar(-car.offset);
        car.mesh.position.copy(headPos).add(backOffset);
        car.mesh.quaternion.copy(head.quaternion);
      }
    }

    // Animasi putaran roda & rod penyambung
    const linearVel = effectiveSpeed * 2.35;
    for (const w of this.wheels) {
      w.mesh.rotation.x += (linearVel * dt) / w.radius;
    }
    const crankAngle = (performance.now() * 0.006 * effectiveSpeed) % (Math.PI * 2);
    for (const r of this.rods) {
      r.mesh.position.y = 0.2 + Math.sin(crankAngle) * 0.045;
      r.mesh.position.z = Math.cos(crankAngle) * 0.045;
    }

    // Zarah asap wap lembut
    this.smokeTimer += dt;
    if (Math.abs(effectiveSpeed) > 0.1 && this.smokeTimer > 0.15) {
      this.smokeTimer = 0;
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, roughness: 1 })
      );
      const worldChimney = new THREE.Vector3(0, 1.24, 0.55).applyMatrix4(head.matrixWorld);
      puff.position.copy(worldChimney);
      this.group.add(puff);
      this.smokeParticles.push({ mesh: puff, life: 0 });
    }

    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const p = this.smokeParticles[i];
      p.life += dt;
      p.mesh.position.y += dt * 0.85;
      p.mesh.scale.setScalar(1 + p.life * 1.45);
      p.mesh.material.opacity = Math.max(0, 0.78 - p.life * 0.68);
      if (p.life > 1.15) {
        this.group.remove(p.mesh);
        this.smokeParticles.splice(i, 1);
      }
    }
  }
}
