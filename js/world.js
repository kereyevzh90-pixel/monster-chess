// Дом: стены, мебель, свечи, свет. Все текстуры рисуются кодом.
const TABLE = { x: 0, z: -4.5, top: 0.85, square: 0.13 };

function canvasTexture(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function speckle(g, w, h, count, light, dark, size = 2) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = Math.random() < 0.5 ? light : dark;
    g.fillRect(Math.random() * w, Math.random() * h, Math.random() * size + 1, Math.random() * size + 1);
  }
}

function woodTexture(base, rx, ry, planks = 6) {
  return canvasTexture(512, 512, (g, w, h) => {
    const ph = h / planks;
    for (let i = 0; i < planks; i++) {
      const k = 0.75 + Math.random() * 0.4;
      g.fillStyle = `rgb(${base[0] * k},${base[1] * k},${base[2] * k})`;
      g.fillRect(0, i * ph, w, ph);
      for (let j = 0; j < 45; j++) {
        g.strokeStyle = `rgba(0,0,0,${Math.random() * 0.25})`;
        g.lineWidth = Math.random() * 2;
        const y = i * ph + Math.random() * ph;
        g.beginPath(); g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y + Math.random() * 10 - 5, w * 0.6, y + Math.random() * 10 - 5, w, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,.8)';
      g.fillRect(0, i * ph, w, 3);
      g.fillRect(Math.random() * w, i * ph, 3, ph);
    }
    speckle(g, w, h, 2500, 'rgba(255,220,180,.06)', 'rgba(0,0,0,.25)');
  }, rx, ry);
}

function wallpaperTexture(rx, ry) {
  return canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = '#4a3a36'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 14, h); }
    g.fillStyle = 'rgba(150,120,90,.16)';
    for (let y = 20; y < h; y += 48) for (let x = 16; x < w; x += 64) {
      const ox = x + ((y / 48) % 2 ? 32 : 0);
      g.beginPath(); g.ellipse(ox, y, 5, 11, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(ox, y, 11, 4, 0, 0, 7); g.fill();
    }
    // подтёки и грязь
    for (let i = 0; i < 25; i++) {
      const x = Math.random() * w, len = 40 + Math.random() * 260;
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(10,8,4,.5)'); gr.addColorStop(1, 'rgba(10,8,4,0)');
      g.fillStyle = gr; g.fillRect(x, 0, 2 + Math.random() * 7, len);
    }
    speckle(g, w, h, 3000, 'rgba(255,255,255,.04)', 'rgba(0,0,0,.2)', 3);
  }, rx, ry);
}

function paintingTexture(seed) {
  return canvasTexture(256, 320, (g, w, h) => {
    const bg = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, 220);
    bg.addColorStop(0, ['#3b3a2a', '#2c2f38', '#3a2626'][seed % 3]); bg.addColorStop(1, '#0a0908');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#14100e';
    g.beginPath(); g.ellipse(w / 2, h + 20, 100, 130, 0, 0, 7); g.fill();
    g.fillStyle = '#8d8272';
    g.beginPath(); g.ellipse(w / 2, 135, 46 + seed * 3, 66, 0, 0, 7); g.fill();
    g.fillStyle = '#050403';
    for (const x of [-19, 19]) { g.beginPath(); g.ellipse(w / 2 + x, 122, 11, 8 + seed * 2, 0, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(w / 2, 170, 15, seed === 1 ? 22 : 4, 0, 0, 7); g.fill();
    speckle(g, w, h, 4000, 'rgba(255,240,200,.07)', 'rgba(0,0,0,.3)');
  });
}

function cobwebTexture() {
  return canvasTexture(256, 256, (g) => {
    g.strokeStyle = 'rgba(200,200,210,.55)'; g.lineWidth = 1;
    const spokes = 8;
    for (let i = 0; i < spokes; i++) {
      const a = (i / (spokes - 1)) * Math.PI / 2;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); g.stroke();
    }
    for (let r = 30; r < 240; r += 24) {
      g.beginPath();
      for (let i = 0; i < spokes; i++) {
        const a = (i / (spokes - 1)) * Math.PI / 2;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (!i) g.moveTo(x, y); else g.quadraticCurveTo(Math.cos(a - 0.11) * r * 0.86, Math.sin(a - 0.11) * r * 0.86, x, y);
      }
      g.stroke();
    }
  });
}

function buildWorld(scene) {
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o));
  const add = (geo, mat, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);

  const floorTex = woodTexture([78, 54, 38], 12, 9, 8);
  const floorMat = std({ map: floorTex, bumpMap: floorTex, bumpScale: 0.6, roughness: 0.7 });
  const darkWood = std({ map: woodTexture([70, 40, 26], 1, 1, 3), roughness: 0.55 });
  const trim = std({ color: 0x1d120c, roughness: 0.6 });
  const H = 3.4;

  // Всё, сквозь что нельзя пройти: [x1, z1, x2, z2]
  const solids = [];
  const solid = (x, z, w, d) => { const r = [x - w / 2, z - d / 2, x + w / 2, z + d / 2]; solids.push(r); return r; };

  // Пол, потолок, земля во дворе
  box(30, 0.2, 22, floorMat, 0, -0.1, 1);
  box(29, 0.2, 21.2, std({ color: 0x1a1512 }), 0, H + 0.1, 1.5);
  const ground = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#1b1c14'; g.fillRect(0, 0, w, w);
    speckle(g, w, w, 9000, 'rgba(120,130,80,.18)', 'rgba(0,0,0,.4)', 3);
  }, 30, 20);
  box(90, 0.2, 62, std({ map: ground, roughness: 1 }), 0, -0.11, 43);
  box(1.5, 0.02, 7.5, std({ color: 0x3a332a, roughness: 1 }), 0, 0.0, 15.8);

  // ---------- Стены ----------
  const paperCache = {};
  const paper = len => {
    const k = Math.max(1, Math.round(len / 1.8));
    return paperCache[k] || (paperCache[k] = std({ map: wallpaperTexture(k, 1), roughness: 0.95 }));
  };
  // Стена вдоль оси x или z с дверными проёмами gaps = [[от, до], ...]
  function wall(axis, at, from, to, gaps = []) {
    const piece = (a, b, y, h, full) => {
      const len = b - a, mid = (a + b) / 2;
      const size = (l, t) => axis === 'x' ? [l, t] : [t, l];
      const [x, z] = axis === 'x' ? [mid, at] : [at, mid];
      const [w, d] = size(len, 0.2);
      box(w, h, d, paper(len), x, y, z);
      if (!full) return;
      const [tw, td] = size(len, 0.24);
      box(tw, 0.16, td, trim, x, 0.08, z);
      box(tw, 0.07, td, trim, x, 1.05, z);
      solid(x, z, w, d);
    };
    let start = from;
    for (const [a, b] of gaps) {
      piece(start, a, H / 2, H, true);
      piece(a, b, (H + 2.75) / 2, H - 2.75);
      start = b;
    }
    piece(start, to, H / 2, H, true);
  }

  wall('x', -9, -8.1, 8.1);                          // северная стена
  wall('z', -5, -9, 0, [[-2.3, -0.8]]);              // игровая комната, запад
  wall('z', 5, -9, 0, [[-2.3, -0.8]]);               // игровая комната, восток
  wall('x', 0, -5.1, 5.1);                           // игровая комната, юг
  wall('z', -8, -9, 3, [[-6, -4.5]]);                // западный коридор
  wall('z', 8, -9, 3, [[-6, -4.5]]);                 // восточный коридор
  wall('x', 3, -8.1, 8.1, [[-5.3, -3.8], [-1.7, 1.7], [3.8, 5.3]]);
  wall('z', -1.8, 3, 12);                            // прихожая
  wall('z', 1.8, 3, 12);
  wall('x', 12, -1.8, 1.8, [[-0.75, 0.75]]);
  wall('x', -8, -14, -8); wall('z', -14, -8, -2); wall('x', -2, -14, -8);   // библиотека
  wall('x', -8, 8, 14); wall('z', 14, -8, -2); wall('x', -2, 8, 14);        // кухня
  wall('z', 2.2, 3, 9); wall('z', 8, 3, 9); wall('x', 9, 2.2, 8);           // спальня
  wall('z', -2.2, 3, 9); wall('z', -8, 3, 9); wall('x', 9, -8, -2.2);       // детская
  for (let z = -8; z <= 11; z += 1.9) box(z > 3 ? 3.4 : 16, 0.14, 0.2, trim, 0, H - 0.07, z);

  // ---------- Фасад и двор ----------
  const planks = std({ map: woodTexture([52, 40, 34], 3, 3, 10), roughness: 0.9 });
  for (const s of [-1, 1]) {
    box(5.4, 4.4, 0.16, planks, s * 4.6, 2.2, 12.12);
    const lit = s < 0 ? new THREE.MeshBasicMaterial({ color: 0x6b4a18 }) : std({ color: 0x07090f, roughness: 0.2 });
    box(1.1, 1.3, 0.05, lit, s * 3.6, 1.9, 12.21);
    for (const [w, h, dy, dx] of [[1.25, 0.08, 0.68, 0], [1.25, 0.12, -0.68, 0], [0.08, 1.4, 0, 0.6], [0.08, 1.4, 0, -0.6], [0.05, 1.3, 0, 0], [1.1, 0.05, 0, 0]]) {
      box(w, h, 0.06, trim, s * 3.6 + dx, 1.9 + dy, 12.25);
    }
    box(1.15, 2.9, 0.16, planks, s * 1.33, 1.45, 12.14);
  }
  box(14.8, 1.6, 0.16, planks, 0, 3.7, 12.14);
  const roof = add(new THREE.ConeGeometry(9, 3, 4), std({ color: 0x0d0a0c }), 0, 6, 9);
  roof.rotation.y = Math.PI / 4; roof.scale.z = 0.5; roof.castShadow = false;
  box(3.4, 0.14, 1.6, darkWood, 0, 2.95, 12.9);
  for (const s of [-1.55, 1.55]) box(0.14, 2.9, 0.14, trim, s, 1.45, 13.6);
  // забор и мёртвые деревья
  for (let x = -6; x <= 6; x += 0.45) if (Math.abs(x) > 0.9) box(0.08, 1.1 + Math.sin(x * 7) * 0.12, 0.05, trim, x, 0.55, 17);
  for (const s of [-1, 1]) for (const y of [0.4, 0.85]) box(5.2, 0.07, 0.04, trim, s * 3.5, y, 17);
  solid(-4.3, 15.5, 0.4, 7); solid(4.3, 15.5, 0.4, 7);
  solid(-3.5, 17, 5.2, 0.15); solid(3.5, 17, 5.2, 0.15);
  const bark = std({ color: 0x17110d, roughness: 1 });
  function branch(parent, len, r, depth) {
    const g = new THREE.Group(); parent.add(g);
    add(new THREE.CylinderGeometry(r * 0.6, r, len, 6), bark, 0, len / 2, 0, g);
    if (depth > 0) for (const s of [-1, 1]) {
      const c = branch(g, len * 0.72, r * 0.6, depth - 1);
      c.position.y = len; c.rotation.set(Math.random() * 0.6 - 0.3, Math.random() * 3, s * (0.4 + Math.random() * 0.4));
    }
    return g;
  }
  for (const [x, z] of [[-3.6, 15.2], [3.9, 14], [-6.5, 18], [6, 19]]) branch(scene, 1.5, 0.16, 4).position.set(x, 0, z);
  add(new THREE.SphereGeometry(1.1, 20, 16), new THREE.MeshBasicMaterial({ color: 0xbfcbe8, fog: false }), -16, 12, -8);

  // ---------- Лес за калиткой ----------
  const forestMat = std({ color: 0x120d0a, roughness: 1 });
  for (let i = 0; i < 90; i++) {
    const x = (Math.random() - 0.5) * 56, z = 21 + Math.random() * 38;
    if (Math.abs(x) < 1.1 && z < 25) continue;       // у калитки чисто
    const h = 3.5 + Math.random() * 3, r = 0.14 + Math.random() * 0.1;
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    const part = (geo, px, py, pz, rx, rz, ry = 0) => {
      const m = new THREE.Mesh(geo, forestMat);
      m.position.set(px, py, pz); m.rotation.set(rx, ry, rz);
      tree.add(m);
    };
    part(new THREE.CylinderGeometry(r * 0.55, r, h, 6), 0, h / 2, 0, 0, 0);
    for (let k = 0; k < 7; k++) {
      const len = 0.9 + Math.random() * 1.6, y = h * (0.35 + Math.random() * 0.6), yaw = Math.random() * 6.28, tilt = 0.7 + Math.random() * 0.7;
      const g = new THREE.CylinderGeometry(0.015, r * 0.35, len, 4);
      g.translate(0, len / 2, 0);
      const branch = new THREE.Mesh(g, forestMat);
      branch.position.set(0, y, 0);
      branch.rotation.set(0, yaw, tilt);
      tree.add(branch);
    }
    scene.add(tree);
    solid(x, z, r * 3.2, r * 3.2);
  }

  // ---------- Входная дверь ----------
  const frontDoor = new THREE.Group();
  frontDoor.position.set(-0.75, 0, 12);
  scene.add(frontDoor);
  box(1.5, 2.75, 0.09, darkWood, 0.75, 1.375, 0, frontDoor);
  for (const y of [0.7, 1.95]) box(1.05, 0.9, 0.12, trim, 0.75, y, 0, frontDoor);
  const brass = std({ color: 0x9a7b35, metalness: 0.8, roughness: 0.35 });
  add(new THREE.SphereGeometry(0.055, 16, 12), brass, 1.36, 1.15, 0.1, frontDoor);
  add(new THREE.SphereGeometry(0.055, 16, 12), brass, 1.36, 1.15, -0.1, frontDoor);
  const doorBlock = [-0.75, 11.9, 0.75, 12.1];

  // ---------- Картины и паутина ----------
  const frameMat = std({ color: 0x6b4f1d, metalness: 0.5, roughness: 0.5 });
  const paintings = [0, 1, 2].map(i => std({ map: paintingTexture(i) }));
  [[-1.69, 9.8, 0], [1.69, 7, 1], [-1.69, 4.8, 2], [-7.89, -0.8, 1], [7.89, -0.8, 0], [-4, -8.89, 2, 0]].forEach(([x, z, i, ry]) => {
    const g = new THREE.Group();
    g.position.set(x, 1.8, z);
    g.rotation.y = ry !== undefined ? ry : x < 0 ? Math.PI / 2 : -Math.PI / 2;
    g.rotation.z = (i - 1) * 0.07;
    scene.add(g);
    box(0.78, 0.96, 0.05, frameMat, 0, 0, 0, g);
    add(new THREE.PlaneGeometry(0.66, 0.84), paintings[i], 0, 0, 0.03, g);
  });
  const web = new THREE.MeshBasicMaterial({ map: cobwebTexture(), transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
  const webAt = (x, y, z, ry, rz, s) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), web);
    m.position.set(x, y, z); m.rotation.set(0, ry, rz); scene.add(m);
  };
  webAt(-1.25, H - 0.5, 3.2, 0, 0, 1);
  webAt(1.25, H - 0.5, 8.5, 0, -Math.PI / 2, 1);
  webAt(-4.3, H - 0.7, -8.85, 0, 0, 1.4);
  webAt(4.3, H - 0.7, -8.85, 0, -Math.PI / 2, 1.4);
  webAt(-7.2, H - 0.8, -8.8, 0, 0, 1.6);
  webAt(7.2, H - 0.8, 2.85, 0, -Math.PI / 2, 1.6);

  // ---------- Мебель ----------
  function chair(x, z, ry, high) {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    box(0.6, 0.08, 0.6, darkWood, 0, 0.5, 0, g);
    for (const a of [-0.25, 0.25]) for (const b of [-0.25, 0.25]) box(0.07, 0.5, 0.07, trim, a, 0.25, b, g);
    for (const a of [-0.27, 0.27]) box(0.08, high, 0.08, darkWood, a, 0.5 + high / 2, 0.27, g);
    box(0.62, 0.14, 0.07, darkWood, 0, 0.5 + high, 0.27, g);
    box(0.62, 0.1, 0.05, darkWood, 0, 0.5 + high * 0.6, 0.27, g);
    return g;
  }
  chair(0, -6.45, Math.PI, 1.9);
  // кресло игрока
  const velvet = std({ color: 0x3a0c10, roughness: 0.95 });
  const armchair = new THREE.Group();
  armchair.position.set(0, 0, -3.05); scene.add(armchair);
  box(0.8, 0.3, 0.75, velvet, 0, 0.4, 0, armchair);
  box(0.86, 1.1, 0.18, velvet, 0, 1.05, 0.42, armchair);
  for (const a of [-0.45, 0.45]) {
    box(0.16, 0.4, 0.82, velvet, a, 0.65, 0.04, armchair);
    box(0.18, 0.07, 0.86, darkWood, a, 0.88, 0.02, armchair);
    for (const b of [-0.3, 0.3]) box(0.08, 0.26, 0.08, trim, a * 0.8, 0.13, b, armchair);
  }

  solid(0, -3.02, 1.05, 0.86);
  const T = TABLE;
  box(1.9, 0.09, 1.55, darkWood, T.x, T.top - 0.045, T.z);
  box(1.7, 0.12, 1.35, trim, T.x, T.top - 0.15, T.z);
  for (const a of [-0.8, 0.8]) for (const b of [-0.62, 0.62]) {
    add(new THREE.CylinderGeometry(0.07, 0.045, T.top - 0.1, 10), darkWood, T.x + a, (T.top - 0.1) / 2, T.z + b);
  }
  solid(T.x, T.z, 1.9, 1.55);
  solid(0, -6.45, 0.7, 0.7);

  const bookMats = [0x4a1c1c, 0x1f3326, 0x22263d, 0x5a4522, 0x2b2b2b].map(c => std({ color: c }));
  function shelf(x, z, ry) {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    box(1.7, 2.5, 0.08, trim, 0, 1.25, -0.2, g);
    for (const s of [-0.86, 0.86]) box(0.08, 2.5, 0.44, darkWood, s, 1.25, 0, g);
    for (let lvl = 0; lvl < 5; lvl++) {
      const y = 0.08 + lvl * 0.58;
      box(1.7, 0.06, 0.44, darkWood, 0, y, 0, g);
      if (lvl === 4) break;
      for (let bx = -0.78; bx < 0.68;) {
        const w = 0.07 + Math.random() * 0.1, h = 0.28 + Math.random() * 0.2;
        if (Math.random() > 0.15) box(w, h, 0.28, bookMats[Math.random() * 5 | 0], bx + w / 2, y + 0.03 + h / 2, 0, g);
        bx += w + 0.008;
      }
    }
    const side = Math.abs(Math.sin(ry)) > 0.5;
    solid(x, z, side ? 0.5 : 1.8, side ? 1.8 : 0.5);
  }
  shelf(-4.65, -5.6, Math.PI / 2);
  shelf(4.65, -5.4, -Math.PI / 2);
  shelf(3.2, -8.65, 0);
  shelf(-13.65, -5, Math.PI / 2); shelf(-11, -7.65, 0); shelf(-11, -2.35, Math.PI);

  const cloth = std({ color: 0x55584f, roughness: 1 }), iron = std({ color: 0x15151a, metalness: 0.7, roughness: 0.4 });
  const furniture = (w, h, d, mat, x, y, z, blocks = true) => { box(w, h, d, mat, x, y, z); if (blocks) solid(x, z, w, d); };
  // тумба в прихожей и упавший стул в коридоре
  furniture(0.45, 0.85, 1, darkWood, 1.45, 0.425, 8.6);
  const fallen = chair(-1.3, 6.4, 0.5, 0.8);
  fallen.rotation.x = -Math.PI / 2; fallen.position.y = 0.3;
  solid(-1.35, 6.1, 0.6, 0.9);
  // кухня
  furniture(3, 0.9, 0.7, darkWood, 11.4, 0.45, -7.5);
  furniture(1.6, 0.8, 1, darkWood, 11, 0.4, -4.6);
  for (const [x, z, r] of [[10.6, -7.5, 0.22], [12.2, -7.5, 0.15], [11.3, -4.5, 0.18]]) {
    add(new THREE.CylinderGeometry(r, r * 0.85, r, 16), iron, x, (z < -6 ? 0.9 : 0.8) + r / 2, z);
  }
  furniture(0.9, 1.9, 0.8, iron, 13.4, 0.95, -3);
  // спальня
  furniture(1.5, 0.45, 2.3, darkWood, 6.9, 0.22, 7.6);
  furniture(1.4, 0.2, 2.2, cloth, 6.9, 0.55, 7.6, false);
  furniture(1.6, 1.3, 0.12, darkWood, 6.9, 0.65, 8.82, false);
  furniture(1, 1.9, 0.6, darkWood, 2.9, 0.95, 8.5);
  // детская
  furniture(1.1, 0.4, 1.8, darkWood, -7.2, 0.2, 7.9);
  furniture(1, 0.18, 1.7, cloth, -7.2, 0.49, 7.9, false);
  for (let i = 0; i < 9; i++) box(0.16, 0.16, 0.16, bookMats[i % 5], -4.2 + Math.sin(i * 2.3), 0.08, 6.6 + Math.cos(i * 3.1));
  add(new THREE.SphereGeometry(0.16, 16, 12), bookMats[0], -5.6, 0.16, 5.4);

  // ---------- Завалы: один из двух путей всегда перекрыт ----------
  const barricade = new THREE.Group();
  scene.add(barricade);
  const junk = (w, h, d, x, y, z, rz, ry = 0) => { box(w, h, d, darkWood, x, y, z, barricade).rotation.set(0, ry, rz); };
  junk(1.7, 0.9, 0.6, -0.7, 0.45, 0, 0.1); junk(1.4, 1.9, 0.5, 0.55, 0.85, 0.05, -0.55);
  junk(1.2, 0.12, 0.7, -0.6, 1.1, 0, -0.3, 0.3); junk(2.6, 0.14, 0.14, 0, 1.5, 0.1, 0.35);
  junk(0.7, 0.7, 0.7, 1.05, 0.35, -0.1, 0.2, 0.6); junk(0.5, 1.4, 0.5, -1.15, 0.7, 0.1, 0.25);
  junk(2.9, 0.16, 0.16, 0, 2.2, 0, -0.18);
  let blockRect = null;
  function setBarricade(side) { // -1 — завален западный путь, 1 — восточный
    if (blockRect) solids.splice(solids.indexOf(blockRect), 1);
    barricade.position.set(side * 6.5, 0, 0.1);
    blockRect = solid(side * 6.5, 0.1, 3.2, 0.7);
  }

  // Ковёр
  const rug = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#3d0d0d'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#8a6a2c';
    for (const [o, lw] of [[10, 6], [24, 2], [52, 3]]) { g.lineWidth = lw; g.strokeRect(o, o, w - o * 2, w - o * 2); }
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(128, 66); g.lineTo(190, 128); g.lineTo(128, 190); g.lineTo(66, 128); g.closePath(); g.stroke();
    speckle(g, w, w, 5000, 'rgba(255,200,160,.08)', 'rgba(0,0,0,.35)');
  });
  const rugMesh = add(new THREE.PlaneGeometry(4.2, 4.6), std({ map: rug, roughness: 1 }), 0, 0.006, -4.4);
  rugMesh.rotation.x = -Math.PI / 2; rugMesh.castShadow = false;

  // Окно с луной
  const windowTex = canvasTexture(256, 256, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0b1530'); sky.addColorStop(1, '#2a3a5e');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#dfe8ff'; g.shadowColor = '#9fb6ff'; g.shadowBlur = 30;
    g.beginPath(); g.arc(180, 62, 26, 0, 7); g.fill();
  });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), new THREE.MeshBasicMaterial({ map: windowTex, fog: false, color: 0x8899bb }));
  win.position.set(-2.8, 1.9, -8.88); scene.add(win);
  for (const [w, h, dy, dx] of [[1.45, 0.09, 0.78, 0], [1.45, 0.14, -0.8, 0], [0.09, 1.6, 0, 0.69], [0.09, 1.6, 0, -0.69], [0.05, 1.5, 0, 0], [1.3, 0.05, 0.1, 0]]) {
    box(w, h, 0.08, trim, -2.8 + dx, 1.9 + dy, -8.86);
  }

  // ---------- Свет ----------
  const hemi = new THREE.HemisphereLight(0x46527a, 0x1c100a, 0.75);
  scene.add(hemi);
  const point = (color, power, dist, x, y, z) => {
    const l = new THREE.PointLight(color, power, dist, 2);
    l.position.set(x, y, z); scene.add(l); return l;
  };
  point(0x6f8cff, 3, 7, -2.8, 2.2, -8.3);
  point(0x8fa4ff, 9, 14, -3, 3.5, 16);       // лунный свет во дворе
  point(0xffa850, 3, 6, 0, 2.6, 13);         // фонарь над крыльцом
  point(0x6f8cff, 2.2, 8, -6.5, 2.6, -6.5);
  point(0x6f8cff, 2.2, 8, 6.5, 2.6, -6.5);
  point(0xff9a50, 2, 8, -4.5, 2.6, 1.5);
  point(0xff9a50, 2, 8, 4.5, 2.6, 1.5);
  const bulb = point(0xffb066, 3.5, 9, 0, 2.75, 7.6);
  const bulbMesh = add(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), 0, 2.78, 7.6);
  bulbMesh.castShadow = false;
  box(0.012, H - 2.8, 0.012, trim, 0, (H + 2.8) / 2, 7.6);

  const wax = std({ color: 0xcfc1a0, roughness: 0.6, emissive: 0x1a0f05 });
  const flameGeo = new THREE.SphereGeometry(0.018, 8, 8);
  flameGeo.scale(1, 2.4, 1);
  const flames = [];
  function candle(x, y, z, h) {
    add(new THREE.CylinderGeometry(0.028, 0.032, h, 12), wax, x, y + h / 2, z);
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.015, 16), frameMat, x, y + 0.008, z);
    const f = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0xffc966 }));
    f.position.set(x, y + h + 0.045, z); f.visible = false; scene.add(f);
    flames.push(f);
  }
  const candleLights = [];
  for (const side of [-1, 1]) {
    candle(side * 0.8, T.top, T.z - 0.3, 0.3);
    candle(side * 0.87, T.top, T.z - 0.12, 0.19);
    candle(side * 0.76, T.top, T.z - 0.05, 0.11);
    candleLights.push(point(0xff8a3a, 0, 7, side * 0.82, T.top + 0.5, T.z - 0.2));
  }
  [[-4.4, -8.4], [-4.1, -8.6], [-4.5, -7.9], [4.4, -7.2], [4.5, -6.8]].forEach(([x, z], i) => candle(x, 0, z, 0.2 + (i % 3) * 0.12));
  candleLights.push(point(0xff7a30, 0, 6, -4.1, 0.8, -8.2));

  const lamp = new THREE.SpotLight(0xffd6a0, 0, 7, 0.62, 0.75, 1.6);
  lamp.position.set(0, 3.2, T.z + 0.55);
  lamp.target.position.set(0, T.top, T.z);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 0.5;
  lamp.shadow.bias = -0.0002;
  lamp.shadow.normalBias = 0.01;
  scene.add(lamp, lamp.target);

  const dustPos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 15;
    dustPos[i * 3 + 1] = Math.random() * 3.2;
    dustPos[i * 3 + 2] = -8 + Math.random() * 19;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x998877, size: 0.005, transparent: true, opacity: 0.6 }));
  scene.add(dust);

  setBarricade(-1);

  return {
    frontDoor, hemi, setBarricade,
    candlesLit: 0, // 0..1
    doorOpen: false,
    // Свободно ли место для круга радиуса r
    free(x, z, r) {
      if (z < -9 || z > 58 || x < (z > 12 ? -30 : -14) || x > (z > 12 ? 30 : 14)) return false;
      const hit = ([x1, z1, x2, z2]) => x > x1 - r && x < x2 + r && z > z1 - r && z < z2 + r;
      if (!this.doorOpen && hit(doorBlock)) return false;
      return !solids.some(hit);
    },
    update(t) {
      const k = this.candlesLit;
      candleLights.forEach((l, i) => {
        const flicker = 0.85 + Math.sin(t * 11 + i * 4) * 0.08 + Math.sin(t * 23 + i) * 0.07;
        l.intensity = 2.6 * k * flicker;
      });
      flames.forEach((f, i) => {
        f.visible = k > (i % 7) / 8;
        f.scale.set(1, 0.85 + Math.sin(t * 17 + i * 2.3) * 0.2, 1);
      });
      lamp.intensity = 13 * k;
      const blink = Math.sin(t * 3.1) + Math.sin(t * 7.7) > 1.5 ? 0.15 : 1;
      bulb.intensity = 3.5 * blink;
      bulbMesh.material.color.setRGB(blink, 0.8 * blink, 0.55 * blink);
      dust.position.y = Math.sin(t * 0.2) * 0.05;
    }
  };
}
