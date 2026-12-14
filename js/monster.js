// Монстр: модель, дыхание, взгляд, руки с обратной кинематикой.
function buildMonster(scene) {
  const skinTex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#5d5650'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = ['rgba(30,20,20,.25)', 'rgba(110,100,90,.2)', 'rgba(80,20,20,.18)', 'rgba(40,45,35,.25)'][i % 4];
      g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, Math.random() * 22 + 2, Math.random() * 14 + 2, Math.random() * 3, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(20,8,8,.5)';
    for (let i = 0; i < 140; i++) {
      let x = Math.random() * w, y = Math.random() * h;
      g.lineWidth = Math.random() * 1.6 + 0.4;
      g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 6; j++) { x += Math.random() * 24 - 12; y += Math.random() * 24 - 6; g.lineTo(x, y); }
      g.stroke();
    }
    speckle(g, w, h, 9000, 'rgba(255,255,255,.08)', 'rgba(0,0,0,.35)', 3);
  }, 2, 2);
  const skin = new THREE.MeshStandardMaterial({ map: skinTex, bumpMap: skinTex, bumpScale: 2.5, roughness: 0.62, metalness: 0.05 });
  const bone = new THREE.MeshStandardMaterial({ color: 0xb9aa86, roughness: 0.45 });
  const horn = new THREE.MeshStandardMaterial({ color: 0x231a15, roughness: 0.35, metalness: 0.15 });
  const mouth = new THREE.MeshStandardMaterial({ color: 0x1c0202, roughness: 0.3, side: THREE.DoubleSide });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, toneMapped: false });

  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Бугристая поверхность: сдвигаем вершины по шуму
  function lumpy(geo, amp, freq) {
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = Math.sin(v.x * freq + 1.3) * Math.sin(v.y * freq * 1.3) * Math.sin(v.z * freq * 0.9 + 0.7) +
        0.5 * Math.sin(v.x * freq * 2.7) * Math.sin(v.y * freq * 2.2 + 2) * Math.sin(v.z * freq * 3.1);
      v.multiplyScalar(1 + n * amp);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Сужающаяся трубка: рога, когти
  function tapered(points, r0, r1, seg = 24, rad = 10) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const geo = new THREE.TubeGeometry(curve, seg, 1, rad, false);
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      const c = curve.getPointAt(i / seg), r = r0 + (r1 - r0) * (i / seg);
      for (let j = 0; j <= rad; j++) {
        const k = i * (rad + 1) + j;
        v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
        p.setXYZ(k, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  const root = new THREE.Group();
  const HOME = new THREE.Vector3(0, 0, -5.78);
  root.position.copy(HOME);
  scene.add(root);

  const body = new THREE.Group();
  root.add(body);

  // Туловище
  const profile = [[0.02, 0.3], [0.27, 0.42], [0.22, 0.75], [0.2, 0.95], [0.34, 1.2], [0.47, 1.45], [0.42, 1.62], [0.2, 1.76], [0.02, 1.8]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const torsoGeo = new THREE.LatheGeometry(profile, 48);
  torsoGeo.scale(1.15, 1, 0.72);
  mesh(lumpy(torsoGeo, 0.055, 17), skin, body);
  // Рёбра и позвоночные шипы
  for (let i = 0; i < 5; i++) {
    const r = 0.25 + i * 0.038;
    for (const side of [-1, 1]) {
      const y = 1.02 + i * 0.09;
      mesh(tapered([[side * 0.03, y + 0.04, r * 0.82], [side * r * 0.65, y, r * 0.66], [side * r * 1.08, y - 0.05, r * 0.2]], 0.022, 0.012, 16, 7), skin, body);
    }
    mesh(tapered([[0, 1.2 + i * 0.13, -0.26], [0, 1.28 + i * 0.13, -0.4], [0, 1.38 + i * 0.13, -0.46]], 0.035, 0.002), horn, body);
  }
  for (const side of [-1, 1]) {
    mesh(lumpy(new THREE.SphereGeometry(0.2, 24, 18), 0.07, 22), skin, body, side * 0.48, 1.55, 0);
    mesh(tapered([[side * 0.52, 1.68, -0.02], [side * 0.68, 1.86, -0.06], [side * 0.7, 2.04, 0.02]], 0.05, 0.002), horn, body);
  }
  mesh(tapered([[0, 1.68, -0.05], [0, 1.86, 0.07], [0, 1.93, 0.2]], 0.14, 0.11, 16, 16), skin, body);

  // Голова
  const head = new THREE.Group();
  head.position.set(0, 1.96, 0.24);
  body.add(head);
  const skullGeo = new THREE.SphereGeometry(0.23, 48, 36);
  skullGeo.scale(1, 1.12, 1.02);
  mesh(lumpy(skullGeo, 0.045, 26), skin, head, 0, 0.05, 0);
  // надбровья и скулы
  for (const side of [-1, 1]) {
    mesh(tapered([[side * 0.02, 0.09, 0.225], [side * 0.11, 0.145, 0.22], [side * 0.2, 0.135, 0.12]], 0.042, 0.02), skin, head);
    mesh(tapered([[side * 0.19, 0.04, 0.12], [side * 0.14, -0.04, 0.19], [side * 0.05, -0.05, 0.22]], 0.035, 0.018), skin, head);
    // глазницы и глаза
    mesh(new THREE.SphereGeometry(0.058, 16, 12), mouth, head, side * 0.085, 0.065, 0.19);
    mesh(new THREE.SphereGeometry(0.027, 16, 12), eyeMat, head, side * 0.085, 0.065, 0.237).castShadow = false;
    // рога
    mesh(tapered([[side * 0.14, 0.22, 0.02], [side * 0.32, 0.37, -0.03], [side * 0.41, 0.55, 0], [side * 0.34, 0.72, 0.1]], 0.07, 0.004, 40), horn, head);
    mesh(tapered([[side * 0.3, 0.36, -0.02], [side * 0.45, 0.4, 0.02], [side * 0.53, 0.5, 0.06]], 0.03, 0.003), horn, head);
  }
  mesh(new THREE.SphereGeometry(0.17, 24, 16), mouth, head, 0, -0.11, 0.06);

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.07, 0.02);
  head.add(jaw);
  const jawGeo = new THREE.SphereGeometry(0.19, 40, 20, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45);
  jawGeo.scale(1, 0.95, 1.15);
  mesh(lumpy(jawGeo, 0.04, 26), skin, jaw, 0, 0, 0.02);
  const tongue = mesh(tapered([[0, -0.14, 0.02], [0, -0.13, 0.14], [0, -0.17, 0.23]], 0.04, 0.012), mouth, jaw);
  tongue.scale.x = 1.4;

  for (let i = -5; i <= 5; i++) {
    const a = i * 0.17, long = Math.abs(i) === 3 ? 1.9 : 1 + Math.abs(Math.sin(i * 7)) * 0.4;
    const up = mesh(new THREE.ConeGeometry(0.012, 0.055 * long, 6), bone, head, Math.sin(a) * 0.17, -0.085 - 0.027 * long, Math.cos(a) * 0.205 + 0.015);
    up.rotation.x = Math.PI;
    mesh(new THREE.ConeGeometry(0.011, 0.048 * long, 6), bone, jaw, Math.sin(a) * 0.165, -0.04 + 0.024 * long - 0.02, Math.cos(a) * 0.19 + 0.025);
  }

  const eyeLight = new THREE.PointLight(0xff2200, 0, 1.6, 2);
  eyeLight.position.set(0, 0.07, 0.36);
  head.add(eyeLight);

  // ---------- Руки ----------
  const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, 1);
  const limbGeo = (r0, r1) => {
    const pts = [[0.001, -0.02], [r0 * 0.9, 0.0], [r0, 0.12], [r0 * 0.75, 0.45], [r1 * 0.85, 0.82], [r1 * 1.25, 0.97], [0.001, 1.02]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 16);
  };
  const L1 = 1.0, L2 = 1.05;

  function makeArm(side) {
    const upper = mesh(limbGeo(0.12, 0.062), skin, scene);
    const fore = mesh(limbGeo(0.082, 0.042), skin, scene);
    const elbowSpike = mesh(new THREE.ConeGeometry(0.035, 0.2, 8), horn, scene);
    const hand = new THREE.Group();
    scene.add(hand);
    // ладонь: пальцы смотрят вперёд (+z) и вниз
    const palm = mesh(lumpy(new THREE.SphereGeometry(0.07, 20, 14), 0.06, 50), skin, hand, 0, 0, 0.02);
    palm.scale.set(1.1, 0.55, 1.2);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.037, spread = (i - 1.5) * 0.025;
      const len = i === 1 || i === 2 ? 1 : 0.85;
      mesh(tapered([[x, 0.005, 0.07], [x + spread, 0.035, 0.07 + 0.09 * len], [x + spread * 1.6, -0.01, 0.07 + 0.17 * len]], 0.022, 0.012, 14, 8), skin, hand);
      mesh(tapered([[x + spread * 1.6, -0.01, 0.07 + 0.17 * len], [x + spread * 1.9, -0.045, 0.07 + 0.2 * len], [x + spread * 2, -0.08, 0.07 + 0.195 * len]], 0.012, 0.001, 10, 7), horn, hand);
    }
    mesh(tapered([[-side * 0.06, -0.01, 0], [-side * 0.11, -0.02, 0.07], [-side * 0.1, -0.06, 0.12]], 0.024, 0.008, 12, 8), skin, hand);

    hand.rotation.order = 'YXZ';
    const rest = new THREE.Vector3(side * 0.66, TABLE.top + 0.085, -5.2);
    return { side, upper, fore, hand, elbowSpike, rest, target: rest.clone(), busy: false };
  }
  const arms = [makeArm(-1), makeArm(1)];

  const S = new THREE.Vector3(), T = new THREE.Vector3(), E = new THREE.Vector3(), D = new THREE.Vector3(), pole = new THREE.Vector3();
  function place(part, a, b) {
    D.subVectors(b, a);
    const len = D.length();
    part.position.copy(a);
    part.scale.set(1, len, 1);
    part.quaternion.setFromUnitVectors(UP, D.divideScalar(len || 1));
  }

  function solve(arm) {
    const turnY = root.rotation.y;
    S.set(arm.side * 0.52, 1.52, 0.02);
    body.localToWorld(S);
    if (arm.straight) {
      T.copy(arm.target);
      D.subVectors(T, S).normalize();
      E.copy(S).lerp(T, 0.5);
      place(arm.upper, S, E);
      place(arm.fore, E, T);
      arm.hand.position.copy(T);
      arm.hand.quaternion.setFromUnitVectors(FRONT, D);
      arm.elbowSpike.visible = false;
      return;
    }
    arm.elbowSpike.visible = true;
    T.copy(arm.target);
    const wrist = T.clone();
    wrist.add(new THREE.Vector3(0, 0.04, -0.17).applyAxisAngle(UP, turnY));
    D.subVectors(wrist, S);
    const d = Math.min(D.length(), L1 + L2 - 0.001);
    D.normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    pole.set(arm.side * 0.75, 1, -0.35).normalize().applyAxisAngle(UP, turnY);
    pole.addScaledVector(D, -pole.dot(D)).normalize();
    E.copy(S).addScaledVector(D, a).addScaledVector(pole, h);
    const end = S.clone().addScaledVector(D, d);
    place(arm.upper, S, E);
    place(arm.fore, E, end);
    arm.hand.position.copy(end).add(new THREE.Vector3(0, -0.01, 0.04).applyAxisAngle(UP, turnY));
    arm.hand.rotation.set(0.12, turnY - arm.side * 0.12, 0);
    arm.elbowSpike.position.copy(E).addScaledVector(pole, 0.08);
    arm.elbowSpike.quaternion.setFromUnitVectors(UP, pole);
  }

  // ---------- Ноги: длинные, складываются, когда он сидит ----------
  const LIFT = 0.95, THIGH = 1.2, SHIN = 1.3;
  const legs = [-1, 1].map(side => {
    const thigh = mesh(limbGeo(0.13, 0.07), skin, scene), shin = mesh(limbGeo(0.085, 0.035), skin, scene);
    const spike = mesh(new THREE.ConeGeometry(0.05, 0.34, 8), horn, scene);
    const foot = new THREE.Group();
    scene.add(foot);
    for (let i = -1; i <= 1; i++) mesh(tapered([[0, 0.04, -0.02], [i * 0.11, 0.06, 0.18], [i * 0.19, -0.03, 0.4]], 0.05, 0.004, 14, 8), horn, foot);
    mesh(tapered([[0, 0.04, 0], [0, 0.08, -0.14], [0, -0.02, -0.26]], 0.04, 0.004, 10, 8), horn, foot);
    return { side, thigh, shin, spike, foot };
  });
  const hip = new THREE.Vector3(), sole = new THREE.Vector3(), knee = new THREE.Vector3(), along = new THREE.Vector3(), out = new THREE.Vector3();
  function solveLeg(leg, api) {
    const st = api.stand, side = leg.side;
    const step = api.walking ? api.stride * 2.3 + (side > 0 ? Math.PI : 0) : 0;
    const swing = api.walking ? Math.sin(step) : 0, raise = api.walking ? Math.max(0, Math.cos(step)) : 0;
    hip.set(side * 0.16, 0.48, -0.02);
    body.localToWorld(hip);
    // сидя ступни расставлены широко, стоя — под телом
    sole.set(side * THREE.MathUtils.lerp(1.4, 0.34, st), 0.05 + raise * 0.3 * st, THREE.MathUtils.lerp(0.15, swing * 0.55, st));
    root.localToWorld(sole);
    sole.y = root.position.y + 0.05 + raise * 0.3 * st;
    along.subVectors(sole, hip);
    const d = THREE.MathUtils.clamp(along.length(), 0.2, THIGH + SHIN - 0.002);
    along.normalize();
    const a = (THIGH * THIGH - SHIN * SHIN + d * d) / (2 * d);
    // колени: сидя торчат вверх и в стороны, стоя выгнуты вперёд как у паука
    out.set(side * THREE.MathUtils.lerp(0.8, 0.45, st), THREE.MathUtils.lerp(1, 0.05, st), THREE.MathUtils.lerp(-0.1, 0.9, st))
      .normalize().applyAxisAngle(UP, root.rotation.y);
    out.addScaledVector(along, -out.dot(along)).normalize();
    knee.copy(hip).addScaledVector(along, a).addScaledVector(out, Math.sqrt(Math.max(0, THIGH * THIGH - a * a)));
    place(leg.thigh, hip, knee);
    place(leg.shin, knee, sole);
    leg.spike.position.copy(knee).addScaledVector(out, 0.16);
    leg.spike.quaternion.setFromUnitVectors(UP, out);
    leg.foot.position.copy(sole);
    leg.foot.rotation.y = root.rotation.y + side * (1 - st) * 0.7;
  }

  return {
    stand: 0, walking: false, stride: 0, reach: 0, tilt: 0, gape: 0, duck: 0,
    root, body, head, jaw, arms, HOME, eyeMat,
    awake: 0,      // 0..1 — горят ли глаза
    talking: 0,    // секунды, пока двигается челюсть
    rage: 0,       // 0..1 — пасть настежь, трясётся
    lean: 0,       // наклон вперёд
    lookAt: new THREE.Vector3(0, 1.9, -3),
    update(t, dt) {
      const breathe = Math.sin(t * 1.6);
      body.scale.set(1 + breathe * 0.012, 1 + breathe * 0.006, 1 + breathe * 0.02);
      body.rotation.x += (0.11 + this.lean * 0.6 + this.duck * 0.55 - body.rotation.x) * Math.min(1, dt * 4);
      body.position.y = this.stand * (LIFT - this.duck * 0.45);

      // голова следит за игроком и иногда резко дёргается
      const hp = new THREE.Vector3();
      head.getWorldPosition(hp);
      const dir = this.lookAt.clone().sub(hp);
      let turnTo = Math.atan2(dir.x, dir.z) - root.rotation.y;
      turnTo = Math.atan2(Math.sin(turnTo), Math.cos(turnTo));
      const yaw = THREE.MathUtils.clamp(turnTo, -0.9, 0.9);
      const pitch = THREE.MathUtils.clamp(-Math.atan2(dir.y, Math.hypot(dir.x, dir.z)), -0.5, 0.5);
      const twitch = Math.sin(t * 0.73) > 0.985 ? Math.sin(t * 60) * 0.09 : 0;
      const k = Math.min(1, dt * 3);
      head.rotation.y += (yaw - head.rotation.y) * k;
      head.rotation.x += (pitch - body.rotation.x * 0.8 - head.rotation.x) * k;
      head.rotation.z = this.tilt + Math.sin(t * 0.31) * 0.13 * (this.tilt ? 0 : 1) + twitch + this.rage * Math.sin(t * 47) * 0.12;

      this.talking = Math.max(0, this.talking - dt);
      const talk = this.talking > 0 ? Math.abs(Math.sin(t * 13)) * 0.3 + 0.05 : 0.04 + breathe * 0.02;
      jaw.rotation.x += (Math.max(talk, this.rage * 0.95 + this.gape * 0.55) - jaw.rotation.x) * Math.min(1, dt * 18);

      const e = this.awake * (0.9 + Math.sin(t * 9) * 0.1);
      eyeMat.color.setRGB(e, e * 0.03, 0);
      eyeLight.intensity = e * 0.22;

      root.updateMatrixWorld(true);
      for (const arm of arms) {
        if (!arm.busy && this.walking) {
          const sway = Math.sin(this.stride * 3.2 + (arm.side > 0 ? 0 : Math.PI));
          arm.target.set(arm.side * (0.85 - this.reach * 0.35), 0.85 + this.reach * 1.35 + Math.sin(t * 9 + arm.side * 2) * 0.05,
            0.45 + this.reach * 0.85 + sway * 0.35);
          root.localToWorld(arm.target);
        } else if (!arm.busy) {
          const tap = arm.side > 0 ? Math.max(0, Math.sin(t * 7)) * (Math.sin(t * 0.9) > 0.8 ? 0.045 : 0) : 0;
          arm.target.copy(arm.rest).add(root.position).sub(HOME);
          arm.target.y += tap + Math.sin(t * 1.6 + arm.side) * 0.006;
        }
        solve(arm);
      }
      for (const leg of legs) solveLeg(leg, this);
    }
  };
}
