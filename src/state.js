export const GRID_SIZE = 24;
export const TILE_SIZE = 2;
export const LEVEL_HEIGHT = 0.9;
export const STORAGE_KEY = 'diorama_kereta_api_v2';

export function createEmptyGrid() {
  const grid = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    const row = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      row.push({
        x,
        z,
        elevation: 1, // 0=air, 1=tanah rata, 2=bukit rendah, 3=bukit tinggi
        track: false,
        trackElevation: 1,
        tunnel: false,
        prop: null, // 'pine' | 'tree' | 'house' | 'station' | 'lamp'
        propRot: 0
      });
    }
    grid.push(row);
  }
  return grid;
}

export function createDefaultMap() {
  const grid = createEmptyGrid();

  // Sungai melengkung merentasi pulau
  for (let z = 0; z < GRID_SIZE; z++) {
    const cx = Math.round(11 + Math.sin(z * 0.35) * 2.5);
    for (let dx = -1; dx <= 0; dx++) {
      const x = cx + dx;
      if (x >= 0 && x < GRID_SIZE) {
        grid[z][x].elevation = 0;
      }
    }
  }

  // Bukit di bahagian utara-barat (untuk terowong)
  for (let z = 4; z <= 9; z++) {
    for (let x = 4; x <= 8; x++) {
      if (grid[z][x].elevation > 0) {
        grid[z][x].elevation = (z >= 5 && z <= 8 && x >= 5 && x <= 7) ? 3 : 2;
      }
    }
  }

  // Bukit kecil di tenggara
  for (let z = 15; z <= 19; z++) {
    for (let x = 16; x <= 20; x++) {
      if (grid[z][x].elevation > 0) {
        grid[z][x].elevation = (z >= 16 && z <= 18 && x >= 17 && x <= 19) ? 2 : 1;
      }
    }
  }

  // Litar kereta api lalai (segi empat kemas merentasi sungai & terowong)
  const loopCoords = [];
  for (let x = 5; x <= 18; x++) loopCoords.push([x, 6]);
  for (let z = 7; z <= 17; z++) loopCoords.push([18, z]);
  for (let x = 17; x >= 5; x--) loopCoords.push([x, 17]);
  for (let z = 16; z >= 7; z--) loopCoords.push([5, z]);

  for (const [x, z] of loopCoords) {
    const cell = grid[z][x];
    cell.track = true;
    if (cell.elevation >= 2 && z === 6 && x >= 5 && x <= 8) {
      // Terowong menembusi bukit!
      cell.trackElevation = 1;
      cell.tunnel = true;
    } else if (cell.elevation === 0) {
      // Jambatan di atas sungai
      cell.trackElevation = 1;
      cell.tunnel = false;
    } else {
      cell.trackElevation = cell.elevation;
      cell.tunnel = false;
    }
  }

  // Pastikan hujung terowong paras 1 supaya licin
  grid[6][4].elevation = 1;
  grid[6][9].elevation = 1;

  // Stesen & Rumah
  grid[18][14].prop = 'station';
  grid[18][14].propRot = 0;

  const houses = [
    [15, 19, 0],
    [13, 19, 1],
    [16, 14, 2],
    [7, 15, 1],
    [8, 14, 0]
  ];
  for (const [x, z, r] of houses) {
    if (!grid[z][x].track && grid[z][x].elevation >= 1) {
      grid[z][x].prop = 'house';
      grid[z][x].propRot = r;
    }
  }

  // Lampu jalan dekat stesen
  if (!grid[18][13].track) grid[18][13].prop = 'lamp';
  if (!grid[18][15].track) grid[18][15].prop = 'lamp';

  // Taburan pokok semula jadi
  const trees = [
    [2, 2, 'pine'], [3, 3, 'pine'], [4, 2, 'tree'], [2, 5, 'pine'],
    [6, 5, 'pine'], [7, 7, 'pine'], [6, 8, 'pine'], [8, 8, 'tree'],
    [15, 3, 'tree'], [16, 4, 'pine'], [19, 4, 'pine'], [20, 6, 'tree'],
    [21, 9, 'pine'], [20, 12, 'tree'], [21, 15, 'pine'], [19, 19, 'tree'],
    [3, 14, 'tree'], [2, 18, 'pine'], [4, 20, 'tree'], [9, 20, 'pine']
  ];
  for (const [x, z, type] of trees) {
    if (!grid[z][x].track && !grid[z][x].prop && grid[z][x].elevation >= 1) {
      grid[z][x].prop = type;
      grid[z][x].propRot = Math.floor(Math.random() * 4);
    }
  }

  return grid;
}

export const gameState = {
  grid: createDefaultMap(),
  activeTool: 'track',
  propRotation: 0,
  trainSpeed: 1.5,
  isSunset: false,
  followCam: false,
  history: []
};

export function pushHistory() {
  const snapshot = JSON.stringify(gameState.grid);
  gameState.history.push(snapshot);
  if (gameState.history.length > 30) {
    gameState.history.shift();
  }
}

export function undoHistory() {
  if (gameState.history.length === 0) return false;
  const prev = gameState.history.pop();
  gameState.grid = JSON.parse(prev);
  return true;
}

export function saveToLocal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState.grid));
}

export function loadFromLocal() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === GRID_SIZE) {
      gameState.grid = parsed;
      return true;
    }
  } catch (e) {
    console.warn('Gagal muat simpanan:', e);
  }
  return false;
}
