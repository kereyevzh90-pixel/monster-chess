// Доска, фигуры и подсветка клеток.
function squarePosition(s) {
  const f = s & 7, r = s >> 4, q = TABLE.square;
  return new THREE.Vector3(TABLE.x + (f - 3.5) * q, TABLE.top + 0.031, TABLE.z - (r - 3.5) * q);
}

function buildBoard(scene) {
  const q = TABLE.square;
  const tiles = canvasTexture(1024, 1024, (g, w) => {
    const c = w / 8;
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      g.fillStyle = (r + f) % 2 ? '#4a2418' : '#b59a6c';
      g.fillRect(f * c, r * c, c, c);
    }
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = `rgba(30,10,0,${Math.random() * 0.18})`;
      const x = Math.random() * w, y = Math.random() * w;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + Math.random() * 80, y + Math.random() * 6 - 3); g.stroke();
    }
    speckle(g, w, w, 6000, 'rgba(255,230,190,.08)', 'rgba(0,0,0,.25)');
  });
  const rim = new THREE.MeshStandardMaterial({ color: 0x24140c, roughness: 0.4 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(q * 8 + 0.09, 0.028, q * 8 + 0.09), rim);
  frame.position.set(TABLE.x, TABLE.top + 0.014, TABLE.z);
  frame.receiveShadow = frame.castShadow = true;
  scene.add(frame);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(q * 8, q * 8), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.42 }));
  top.rotation.x = -Math.PI / 2;
  top.position.set(TABLE.x, TABLE.top + 0.0295, TABLE.z);
  top.receiveShadow = true;
  scene.add(top);

  // буквы и цифры
  const label = (text, x, z) => {
    const tex = canvasTexture(64, 64, g => {
      g.fillStyle = '#c9a96a'; g.font = 'bold 44px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 32, 34);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.034), new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: 0x99886a }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, TABLE.top + 0.0293, z);
    scene.add(m);
  };
  for (let i = 0; i < 8; i++) {
    label('abcdefgh'[i], TABLE.x + (i - 3.5) * q, TABLE.z + 4 * q + 0.022);
    label(String(i + 1), TABLE.x - 4 * q - 0.022, TABLE.z - (i - 3.5) * q);
  }

  // ---------- Фигуры ----------
  const white = new THREE.MeshStandardMaterial({ color: 0xe3d5b0, roughness: 0.32, metalness: 0.05 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1d0b0b, roughness: 0.2, metalness: 0.45 });
  const lathe = pts => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const base = [[0, 0], [0.043, 0], [0.043, 0.01], [0.036, 0.016], [0.038, 0.022], [0.028, 0.03]];

  const profiles = {
    1: [...base, [0.016, 0.055], [0.013, 0.075], [0.026, 0.082], [0.012, 0.088], [0.022, 0.101], [0.023, 0.11], [0.018, 0.124], [0, 0.13]],
    2: [...base, [0.028, 0.045], [0, 0.047]],
    3: [...base, [0.018, 0.06], [0.014, 0.1], [0.029, 0.108], [0.014, 0.115], [0.025, 0.14], [0.021, 0.162], [0.008, 0.182], [0.004, 0.186], [0.01, 0.194], [0, 0.202]],
    4: [...base, [0.025, 0.05], [0.022, 0.105], [0.034, 0.115], [0.034, 0.138], [0.022, 0.138], [0.022, 0.128], [0, 0.128]],
    5: [...base, [0.02, 0.07], [0.015, 0.14], [0.031, 0.148], [0.017, 0.156], [0.022, 0.175], [0.034, 0.21], [0.022, 0.207], [0.016, 0.215], [0.006, 0.222], [0.011, 0.232], [0, 0.24]],
    6: [...base, [0.022, 0.075], [0.017, 0.15], [0.033, 0.158], [0.019, 0.167], [0.028, 0.205], [0.031, 0.215], [0.012, 0.222], [0, 0.224]]
  };
  const geos = {};
  for (const t in profiles) geos[t] = lathe(profiles[t]);

  const horse = new THREE.Shape();
  horse.moveTo(-0.026, 0);
  horse.bezierCurveTo(-0.036, 0.04, -0.038, 0.09, -0.012, 0.118);
  horse.lineTo(-0.012, 0.14); horse.lineTo(0.004, 0.122);
  horse.bezierCurveTo(0.022, 0.116, 0.034, 0.096, 0.052, 0.072);
  horse.lineTo(0.044, 0.054);
  horse.bezierCurveTo(0.028, 0.058, 0.016, 0.066, 0.006, 0.064);
  horse.bezierCurveTo(0.012, 0.042, 0.028, 0.026, 0.026, 0);
  horse.closePath();
  const horseGeo = new THREE.ExtrudeGeometry(horse, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.005, bevelSegments: 3, curveSegments: 16 });
  horseGeo.translate(0, 0, -0.011);

  function createPiece(code) {
    const t = Math.abs(code), mat = code > 0 ? white : black;
    const g = new THREE.Group();
    const part = (geo, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    part(geos[t]);
    if (t === 2) part(horseGeo, 0, 0.04, 0);
    if (t === 4) for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      part(new THREE.BoxGeometry(0.018, 0.02, 0.012), Math.sin(a) * 0.028, 0.146, Math.cos(a) * 0.028).rotation.y = a;
    }
    if (t === 5) for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      part(new THREE.SphereGeometry(0.006, 8, 6), Math.sin(a) * 0.032, 0.215, Math.cos(a) * 0.032);
    }
    if (t === 6) {
      part(new THREE.BoxGeometry(0.012, 0.05, 0.012), 0, 0.247, 0);
      part(new THREE.BoxGeometry(0.034, 0.012, 0.012), 0, 0.252, 0);
    }
    // конь повёрнут мордой к противнику
    if (t === 2) g.rotation.y = code > 0 ? 0.5 : Math.PI + 0.5;
    g.userData.code = code;
    scene.add(g);
    return g;
  }

  // ---------- Подсветка ----------
  const flat = (geo, color, opacity) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const plane = new THREE.PlaneGeometry(q * 0.96, q * 0.96);
  const dot = new THREE.CircleGeometry(q * 0.16, 20);
  const ring = new THREE.RingGeometry(q * 0.36, q * 0.47, 32);
  const marks = [];
  function mark(geo, color, opacity, s) {
    const m = flat(geo, color, opacity);
    m.position.copy(squarePosition(s));
    m.position.y += 0.0012;
    m.visible = true;
    marks.push(m);
    return m;
  }

  const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TABLE.top + 0.031));
  const pieces = new Map(); // клетка 0x88 -> модель

  return {
    pieces, createPiece,
    reset(engine) {
      scene.children.filter(o => o.userData.code).forEach(o => scene.remove(o));
      pieces.clear();
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) continue;
        const code = engine.piece(s);
        if (!code) continue;
        const g = createPiece(code);
        g.position.copy(squarePosition(s));
        pieces.set(s, g);
      }
    },
    highlight({ selected, targets = [], last, check, hover } = {}) {
      marks.forEach(m => { scene.remove(m); m.material.dispose(); });
      marks.length = 0;
      if (last) { mark(plane, 0xd9a520, 0.28, last.from); mark(plane, 0xd9a520, 0.4, last.to); }
      if (check !== undefined) mark(plane, 0xff1500, 0.65, check);
      if (selected !== undefined) mark(plane, 0x39ff88, 0.45, selected);
      for (const s of targets) pieces.has(s) ? mark(ring, 0x39ff88, 0.85, s) : mark(dot, 0x39ff88, 0.8, s);
      if (hover !== undefined) mark(plane, 0xffffff, 0.14, hover);
    },
    // Какие клетки показывает луч мыши: сначала по фигуре, потом по самой доске
    pick(raycaster) {
      const found = [];
      let best = null, dist = Infinity;
      for (const [s, g] of pieces) {
        const hit = raycaster.intersectObject(g, true)[0];
        if (hit && hit.distance < dist) { dist = hit.distance; best = s; }
      }
      if (best !== null) found.push(best);
      const p = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(boardPlane, p)) {
        const f = Math.floor((p.x - TABLE.x) / q + 4), r = Math.floor((TABLE.z - p.z) / q + 4);
        if (f >= 0 && f < 8 && r >= 0 && r < 8) found.push(r * 16 + f);
      }
      return found;
    }
  };
}
