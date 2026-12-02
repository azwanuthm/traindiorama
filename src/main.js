import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  GRID_SIZE,
  TILE_SIZE,
  LEVEL_HEIGHT,
  gameState,
  createDefaultMap,
  pushHistory,
  undoHistory,
  saveToLocal,
  loadFromLocal
} from './state.js';
import { buildTerrain, gridToWorld } from './terrain.js';
import { buildTracks, getConnectedDirs } from './tracks.js';
import { buildProps, createPropMeshByType } from './props.js';
import { TrainSystem } from './train.js';
import { playWhistle, playPop } from './audio.js';

loadFromLocal();

const container = document.getElementById('app');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdceefb);
scene.fog = new THREE.Fog(0xdceefb, 48, 120);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(28, 28, 28);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2.25;
controls.minDistance = 10;
controls.maxDistance = 75;
controls.mouseButtons = {
  LEFT: null,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.ROTATE
};

// Pencahayaan lembut gaya diorama
const hemiLight = new THREE.HemisphereLight(0xffffff, 0xb0bec5, 0.92);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfffdf5, 1.25);
dirLight.position.set(24, 38, 18);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 5;
dirLight.shadow.camera.far = 100;
const d = 32;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

const terrainGroup = new THREE.Group();
const trackGroup = new THREE.Group();
const propsGroup = new THREE.Group();
const ghostGroup = new THREE.Group();
scene.add(terrainGroup, trackGroup, propsGroup, ghostGroup);

// Penanda Petak (Hover Highlight)
const hoverMesh = new THREE.Mesh(
  new THREE.BoxGeometry(TILE_SIZE + 0.06, 0.12, TILE_SIZE + 0.06),
  new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.4 })
);
hoverMesh.visible = false;
scene.add(hoverMesh);

const trainSystem = new TrainSystem(scene);
let pickables = [];
let lastHoveredCell = null;

function rebuildWorld() {
  pickables = buildTerrain(gameState.grid, terrainGroup);
  buildTracks(gameState.grid, trackGroup);
  buildProps(gameState.grid, propsGroup, gameState.isSunset);
  trainSystem.syncWithGrid(gameState.grid);
}

function updateGhostPreview(cell) {
  while (ghostGroup.children.length > 0) {
    ghostGroup.remove(ghostGroup.children[0]);
  }
  if (!cell) return;

  const propTools = ['pine', 'tree', 'rock', 'house', 'station', 'lighthouse', 'lamp'];
  if (!propTools.includes(gameState.activeTool) || cell.elevation === 0 || cell.track) return;

  const preview = createPropMeshByType(gameState.activeTool, gameState.isSunset, 0.5);
  if (!preview) return;

  preview.traverse((child) => {
    if (child.isMesh) {
      child.material = child.material.clone();
      child.material.transparent = true;
      child.material.opacity = 0.55;
    }
  });

  const { wx, wz } = gridToWorld(cell.x, cell.z);
  preview.position.set(wx, cell.elevation * LEVEL_HEIGHT, wz);
  preview.rotation.y = gameState.propRotation * (Math.PI / 2);
  ghostGroup.add(preview);
}

function applyLighting() {
  if (gameState.isSunset) {
    scene.background.setHex(0xffccbc);
    scene.fog.color.setHex(0xffccbc);
    dirLight.color.setHex(0xffab91);
    dirLight.intensity = 1.05;
    hemiLight.intensity = 0.65;
  } else {
    scene.background.setHex(0xdceefb);
    scene.fog.color.setHex(0xdceefb);
    dirLight.color.setHex(0xfffdf5);
    dirLight.intensity = 1.25;
    hemiLight.intensity = 0.92;
  }
  trainSystem.setSunset(gameState.isSunset);
  buildProps(gameState.grid, propsGroup, gameState.isSunset);
}

rebuildWorld();

// Interaksi Tetikus
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let isDragging = false;
let lastTileKey = '';

function getHoveredCell(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(pickables, false);
  if (hits.length > 0) {
    const { gx, gz } = hits[0].object.userData;
    return gameState.grid[gz][gx];
  }
  return null;
}

function applyTool(cell, isInitialClick) {
  if (!cell) return;
  const tool = gameState.activeTool;

  // Klik tunggal pada simpang rel (3+ cabang) akan menukar suis haluan!
  if (isInitialClick && tool === 'track' && cell.track) {
    const conns = getConnectedDirs(gameState.grid, cell.x, cell.z);
    if (conns.length >= 3) {
      cell.switchIndex = ((cell.switchIndex || 0) + 1) % (conns.length - 1);
      playPop(640);
      rebuildWorld();
      showToast('Suis simpang ditukar!');
      return;
    }
  }

  if (isInitialClick) pushHistory();

  if (tool === 'track') {
    cell.track = true;
    cell.tunnel = false;
    cell.prop = null;
    cell.trackElevation = Math.max(1, cell.elevation);
    playPop(460);
  } else if (tool === 'tunnel') {
    if (cell.elevation < 2) cell.elevation = 2;
    cell.track = true;
    cell.tunnel = true;
    cell.trackElevation = 1;
    cell.prop = null;
    playPop(320);
  } else if (tool === 'raise') {
    if (cell.elevation < 3) {
      cell.elevation += 1;
      if (cell.track && !cell.tunnel) cell.trackElevation = cell.elevation;
      playPop(520);
    }
  } else if (tool === 'lower') {
    if (cell.elevation > 0) {
      cell.elevation -= 1;
      if (cell.elevation === 0) {
        cell.prop = null;
        cell.tunnel = false;
        if (cell.track) cell.trackElevation = 1;
      } else if (cell.track && !cell.tunnel) {
        cell.trackElevation = cell.elevation;
      }
      playPop(300);
    }
  } else if (tool === 'erase') {
    cell.track = false;
    cell.tunnel = false;
    cell.prop = null;
    playPop(240);
  } else {
    if (cell.elevation >= 1 && !cell.track) {
      cell.prop = tool;
      cell.propRot = gameState.propRotation;
      playPop(580);
    }
  }

  rebuildWorld();
  updateGhostPreview(cell);
}

renderer.domElement.addEventListener('pointermove', (e) => {
  const cell = getHoveredCell(e);
  lastHoveredCell = cell;

  if (cell) {
    const { wx, wz } = gridToWorld(cell.x, cell.z);
    const y = Math.max(0.34, cell.elevation * LEVEL_HEIGHT) + 0.06;
    hoverMesh.position.set(wx, y, wz);
    hoverMesh.visible = true;
    updateGhostPreview(cell);

    if (isDragging) {
      const key = `${cell.x},${cell.z}`;
      if (key !== lastTileKey) {
        lastTileKey = key;
        applyTool(cell, false);
      }
    }
  } else {
    hoverMesh.visible = false;
    updateGhostPreview(null);
  }
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const cell = getHoveredCell(e);
  if (cell) {
    isDragging = true;
    lastTileKey = `${cell.x},${cell.z}`;
    applyTool(cell, true);
  }
});

window.addEventListener('pointerup', () => {
  isDragging = false;
  lastTileKey = '';
});

// Kawalan Papan Kekunci
const keys = {};
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;

  if (k === 'r') {
    gameState.propRotation = (gameState.propRotation + 1) % 4;
    updateGhostPreview(lastHoveredCell);
    showToast(`Putaran objek: ${gameState.propRotation * 90}°`);
  } else if ((e.ctrlKey || e.metaKey) && k === 'z') {
    e.preventDefault();
    if (undoHistory()) {
      rebuildWorld();
      showToast('Undo berjaya');
    }
  } else if (k === 'h') {
    togglePhotoMode();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 2000);
}

function togglePhotoMode() {
  document.body.classList.toggle('photo-mode');
  const isPhoto = document.body.classList.contains('photo-mode');
  document.getElementById('photo-exit').classList.toggle('hidden', !isPhoto);
  if (isPhoto) {
    hoverMesh.visible = false;
    updateGhostPreview(null);
  }
}

document.querySelectorAll('.tool-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tool-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    gameState.activeTool = btn.dataset.tool;
    updateGhostPreview(lastHoveredCell);
  });
});

const speedSlider = document.getElementById('speed-slider');
const speedLabel = document.getElementById('speed-label');
speedSlider.addEventListener('input', () => {
  const v = parseFloat(speedSlider.value);
  gameState.trainSpeed = v;
  if (v < 0) speedLabel.textContent = 'Undur';
  else if (v === 0) speedLabel.textContent = 'Berhenti';
  else if (v <= 1) speedLabel.textContent = 'Perlahan';
  else if (v <= 2) speedLabel.textContent = 'Sederhana';
  else speedLabel.textContent = 'Laju';
});

document.getElementById('btn-whistle').addEventListener('click', playWhistle);
document.getElementById('btn-flip').addEventListener('click', () => {
  trainSystem.flipDirection();
  playPop(500);
  showToast('Arah lokomotif diterbalikkan');
});

document.getElementById('btn-undo').addEventListener('click', () => {
  if (undoHistory()) {
    rebuildWorld();
    showToast('Undo berjaya');
  }
});

document.getElementById('btn-save').addEventListener('click', () => {
  saveToLocal();
  showToast('Diorama disimpan ke pelayar!');
});

document.getElementById('btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(gameState.grid, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'diorama-kereta-api-v3.json';
  a.click();
  showToast('Fail JSON dieksport!');
});

const fileImport = document.getElementById('file-import');
document.getElementById('btn-import').addEventListener('click', () => fileImport.click());
fileImport.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (Array.isArray(parsed) && parsed.length === GRID_SIZE) {
        pushHistory();
        gameState.grid = parsed;
        rebuildWorld();
        showToast('Diorama berjaya diimport!');
      }
    } catch {
      showToast('Fail JSON tidak sah.');
    }
  };
  reader.readAsText(file);
});

document.getElementById('btn-reset').addEventListener('click', () => {
  pushHistory();
  gameState.grid = createDefaultMap();
  rebuildWorld();
  showToast('Peta asal dimuat semula');
});

const btnCam = document.getElementById('btn-cam');
btnCam.addEventListener('click', () => {
  gameState.followCam = !gameState.followCam;
  btnCam.textContent = gameState.followCam ? '🚂 Ikut Kereta Api' : '🎥 Kamera Bebas';
});

const btnTime = document.getElementById('btn-time');
btnTime.addEventListener('click', () => {
  gameState.isSunset = !gameState.isSunset;
  btnTime.textContent = gameState.isSunset ? '🌅 Senja Hangat' : '☀️ Pagi Cerah';
  applyLighting();
});

document.getElementById('btn-photo').addEventListener('click', togglePhotoMode);
document.getElementById('btn-exit-photo').addEventListener('click', togglePhotoMode);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  const panSpeed = 18 * dt;
  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

  if (keys['w'] || keys['arrowup']) {
    camera.position.addScaledVector(forward, panSpeed);
    controls.target.addScaledVector(forward, panSpeed);
  }
  if (keys['s'] || keys['arrowdown']) {
    camera.position.addScaledVector(forward, -panSpeed);
    controls.target.addScaledVector(forward, -panSpeed);
  }
  if (keys['a'] || keys['arrowleft']) {
    camera.position.addScaledVector(right, -panSpeed);
    controls.target.addScaledVector(right, -panSpeed);
  }
  if (keys['d'] || keys['arrowright']) {
    camera.position.addScaledVector(right, panSpeed);
    controls.target.addScaledVector(right, panSpeed);
  }

  trainSystem.update(dt, gameState.trainSpeed);

  if (gameState.followCam && trainSystem.currTile) {
    const headPos = trainSystem.getHeadPosition();
    controls.target.lerp(headPos, 0.08);
  }

  controls.update();
  renderer.render(scene, camera);
}

animate();
