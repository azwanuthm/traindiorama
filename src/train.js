import * as THREE from 'three';

export class TrainSystem {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    this.curve = null;
    this.progress = 0;
    this.cars = [];
    this.smokeParticles = [];
    this.smokeTimer = 0;
    this.headlightMat = null;

    this._buildTrain();
  }

  _buildTrain() {
    // 1. Lokomotif Wap
    const loco = new THREE.Group();
    const boiler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.05, 10),
      new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.5 })
    );
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 0.48, 0.22);
    boiler.castShadow = true;
    loco.add(boiler);

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.78, 0.68),
      new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.6 })
    );
    cab.position.set(0, 0.62, -0.45);
    cab.castShadow = true;
    loco.add(cab);

    const chimney = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.09, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0x212121 })
    );
    chimney.position.set(0, 0.92, 0.48);
    loco.add(chimney);

    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfff9c4,
      emissive: 0xffeb3b,
      emissiveIntensity: 0.4
    });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), this.headlightMat);
    lamp.position.set(0, 0.52, 0.76);
    loco.add(lamp);

    this.group.add(loco);
    this.cars.push({ mesh: loco, offset: 0 });

    // 2. Gerabak Arang
    const coalCar = this._createCar(0x4e342e, 0x212121);
    this.group.add(coalCar);
    this.cars.push({ mesh: coalCar, offset: 1.65 });

    // 3. Gerabak Penumpang 1
    const pass1 = this._createPassengerCar(0xffb74d);
    this.group.add(pass1);
    this.cars.push({ mesh: pass1, offset: 3.3 });

    // 4. Gerabak Penumpang 2
    const pass2 = this._createPassengerCar(0xef5350);
    this.group.add(pass2);
    this.cars.push({ mesh: pass2, offset: 4.95 });
  }

  _createCar(bodyColor, cargoColor) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.42, 1.25),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.75 })
    );
    base.position.y = 0.36;
    base.castShadow = true;
    g.add(base);

    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.25, 1.05),
      new THREE.MeshStandardMaterial({ color: cargoColor, roughness: 0.95 })
    );
    cargo.position.y = 0.62;
    g.add(cargo);
    return g;
  }

  _createPassengerCar(color) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.68, 1.3),
      new THREE.MeshStandardMaterial({ color, roughness: 0.65 })
    );
    body.position.y = 0.5;
    body.castShadow = true;
    g.add(body);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.14, 1.36),
      new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.8 })
    );
    roof.position.y = 0.9;
    g.add(roof);
    return g;
  }

  setSunset(isSunset) {
    if (this.headlightMat) {
      this.headlightMat.emissiveIntensity = isSunset ? 1.5 : 0.3;
    }
  }

  setCurve(curve) {
    this.curve = curve;
    this.group.visible = Boolean(curve);
  }

  getHeadPosition() {
    return this.cars[0].mesh.position.clone();
  }

  update(dt, speed) {
    if (!this.curve) return;

    const totalLen = this.curve.getLength();
    if (totalLen < 2) return;

    const deltaU = (speed * 2.2 * dt) / totalLen;
    this.progress = (this.progress + deltaU + 1) % 1;

    for (const car of this.cars) {
      const u = (this.progress - car.offset / totalLen + 10) % 1;
      const pos = this.curve.getPointAt(u);
      const lookU = (u + 0.005) % 1;
      const lookPos = this.curve.getPointAt(lookU);

      car.mesh.position.copy(pos);
      car.mesh.lookAt(lookPos);
    }

    // Zarah asap lembut dari cerobong
    this.smokeTimer += dt;
    if (Math.abs(speed) > 0.1 && this.smokeTimer > 0.16) {
      this.smokeTimer = 0;
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, roughness: 1 })
      );
      const head = this.cars[0].mesh;
      const worldChimney = new THREE.Vector3(0, 1.15, 0.45).applyMatrix4(head.matrixWorld);
      puff.position.copy(worldChimney);
      this.group.add(puff);
      this.smokeParticles.push({ mesh: puff, life: 0 });
    }

    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const p = this.smokeParticles[i];
      p.life += dt;
      p.mesh.position.y += dt * 0.85;
      p.mesh.scale.setScalar(1 + p.life * 1.4);
      p.mesh.material.opacity = Math.max(0, 0.75 - p.life * 0.65);
      if (p.life > 1.15) {
        this.group.remove(p.mesh);
        this.smokeParticles.splice(i, 1);
      }
    }
  }
}
