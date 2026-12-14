// Главный код: сюжет, партия, погоня, концовки.
(() => {
  const $ = id => document.getElementById(id);
  const LEVELS = {
    hard: { time: 500, depth: 3 },
    veryhard: { time: 2000, depth: 30 },
    nightmare: { time: 6000, depth: 40 }
  };
  const CHEAT_LUCK = 0.07;   // шанс, что он не заметит жульничество
  const FOREST_END = 46;   // докуда надо добежать по лесу
  const COUNT_TO = 5;      // секунд форы после победы
  const TORCH = 11;
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const SEAT = new THREE.Vector3(0, 2.32, -3.33);
  const SEAT_LOOK = new THREE.Vector3(0, 1.28, -4.65);
  const UP = new THREE.Vector3(0, 1, 0);

  // ---------- Настройки (запоминаются) ----------
  const settings = { hints: true, sound: true, bright: 1.15 };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('chessHouse') || '{}')); } catch (e) { /* без памяти */ }

  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030202);
  scene.fog = new THREE.FogExp2(0x030202, 0.07);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
  camera.rotation.order = 'YXZ';

  const world = buildWorld(scene);
  const monster = buildMonster(scene);
  const board = buildBoard(scene);
  const engine = ChessEngine();
  board.reset(engine);

  const torch = new THREE.SpotLight(0xfff0d0, 0, 15, 0.55, 0.7, 0.9);
  torch.castShadow = true;
  torch.shadow.mapSize.set(1024, 1024);
  torch.shadow.bias = -0.0005;
  torch.position.set(0.22, -0.18, 0.05);
  torch.target.position.set(0, -0.05, -1);
  camera.add(torch, torch.target);
  scene.add(camera);
  // лунный свет и голубоватый туман, когда ты на улице
  const sky = new THREE.HemisphereLight(0x7f96d8, 0x1a2230, 0);
  scene.add(sky);
  const NIGHT = new THREE.Color(0x030202), MOON = new THREE.Color(0x0a1224);
  // свет для сцены смерти (всегда в сцене, чтобы не было рывка при включении)
  const deathLight = new THREE.PointLight(0xffb0a0, 0, 6, 1.5);
  scene.add(deathLight);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.fov = camera.aspect < 1.2 ? Math.min(100, 70 * Math.pow(1.2 / camera.aspect, 0.8)) : 70;
    camera.updateProjectionMatrix();
    $('blood').width = window.innerWidth; $('blood').height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- Таймеры и анимации ----------
  const tweens = [];
  let run = 0; // номер сценария: после смены run старые сценарии замолкают
  function animate(duration, step) {
    return new Promise(done => tweens.push({ t: 0, duration, step, done, run }));
  }
  const wait = s => animate(s, () => {});
  const smooth = k => k * k * (3 - 2 * k);
  function updateTweens(dt) {
    for (const w of tweens.slice()) {
      const remove = () => { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); };
      if (w.run !== run) { remove(); continue; }
      w.t = Math.min(w.duration, w.t + dt);
      w.step(w.duration ? w.t / w.duration : 1);
      if (w.t >= w.duration) { remove(); w.done(); }
    }
  }

  // ---------- Реплики и подсказки ----------
  let subtitleTimer, hintTimer;
  function say(text, seconds) {
    const el = $('subtitle');
    seconds = seconds || Math.max(2.4, text.length * 0.08);
    el.textContent = tr(text);
    el.classList.add('on');
    monster.talking = seconds * 0.7;
    Sound.say(text);
    clearTimeout(subtitleTimer);
    subtitleTimer = setTimeout(() => el.classList.remove('on'), seconds * 1000 + 300);
    return wait(seconds);
  }
  function hint(text, seconds) {
    $('hint').textContent = tr(text);
    clearTimeout(hintTimer);
    if (seconds) hintTimer = setTimeout(() => { $('hint').textContent = ''; }, seconds * 1000);
  }
  const prompt_ = text => { $('prompt').textContent = tr(text); };
  const pickOne = a => a[Math.random() * a.length | 0];
  const LINES = {
    cheat: ['Так не ходят. Ты думал, я не замечу?', 'Нет такого хода. Ты обманул меня?', 'Фигура не ходит так! Ты за дурака меня держишь?', 'Жульничать вздумал? Я вижу всё.', 'Это не по правилам. А значит — ты проиграл.'],
    kingTake: ['Моего короля?! Ты за это заплатишь.', 'Ты посмел тронуть моего короля?!', 'Мой король! Руки прочь!', 'Короля?! Ты хоть понимаешь, что ты натворил?', 'За короля ты ответишь жизнью.'],
    stalemate: ['Пат. Ничья… Скучно.', 'Пат. Ни победы, ни поражения. Фу.', 'Ходов нет, а мата нет. Какая скука.', 'Пат? Ты трус или просто слабый?', 'Пат. Такой исход хуже поражения.'],
    repetition: ['Ходы повторяются. Ничья… Скучно.', 'Ты ходишь по кругу. Ничья, трус.', 'Опять то же самое? Ничья.', 'Мы топчемся на месте. Ничья.', 'Повторение. Тебе нечем меня удивить.'],
    fifty: ['Пятьдесят ходов без толку. Ничья.', 'Мы слишком долго возимся. Ничья.', 'Пятьдесят ходов — и ничего. Какая скука.', 'Никто не продвинулся. Ничья, и мне это не нравится.', 'Ничья по счёту ходов. Ты зря тянул время.'],
    material: ['Нечем ставить мат. Ничья.', 'Фигур не осталось. Ничья.', 'Матовать нечем. Ничья… Фу.', 'Доска пуста, победителя нет. Ничья.', 'Силы кончились у обоих. Ничья.'],
    rage: [['ПАТ?!', 'Ты почти выиграл — и испугался довести дело до конца?! Издеваешься надо мной?'], ['ПАТ?!', 'Ты выиграл партию и сам её выбросил! Как это называется?!'], ['ПАТ?!!', 'Я готов был проиграть, а ты… подарил мне ничью?! Ты оскорбляешь меня!'], ['ПАТ?!', 'Ты не смог добить меня! Трус! Ничтожество!'], ['ПАТ?!', 'Столько фигур перевеса — и пат?! Ты смеёшься надо мной?!']],
    missedMate: [['Мат был в ОДИН ход! В один!', 'Ты это сделал нарочно?! Ты что, слепой?!'], ['МАТ БЫЛ В ОДИН ХОД!', 'Один! Всего один ход! И ты поставил пат?!'], ['Ты был в шаге от победы!', 'В шаге! И сам всё испортил! Идиот!'], ['Мат! Тебе нужен был один ход!', 'Я уже лежал перед тобой — и ты отвернулся!'], ['Один ход до мата!', 'Ты сам вырвал у себя победу! Как можно быть таким тупым?!']],
    puzzleFail: ['Не смог. Второго шанса не будет.', 'Не справился. Ты мне больше не нужен.', 'Не решил. Жаль. Нет, не жаль.', 'Задача оказалась тебе не по зубам.', 'Время вышло. Для тебя.'],
    second: ['Решил. Ладно. Второй шанс. Только один.', 'Ты решил… Не ожидал. Один шанс, не больше.', 'Хм. Не такой ты и слабый. Играем снова. Последний раз.', 'Решено верно. Живи. Пока.', 'Умеешь, когда хочешь. Второй шанс. Не трать его.']
  };
  const TAUNTS = {
    capture: ['Вкусно.', 'Минус ещё один.', 'Ты сам мне это отдал.', 'Твоих всё меньше.', 'Хрустит приятно.'],
    check: ['Шах, человечек.', 'Беги, король. Беги.', 'Шах. Слышишь, как стучит сердце?', 'Твоему королю некуда прятаться.', 'Шах. Ты уже дрожишь.'],
    blunder: ['Ты серьёзно? Просто так отдал фигуру?', 'Какой жалкий ход. Спасибо.', 'Ты вообще смотришь на доску?', 'Даже мне стыдно за такой ход.', 'Я думал, ты сильнее. Зря.'],
    lost: ['Ты посмел?', 'Это тебе дорого обойдётся.', 'Хм... Ты не так глуп.', 'Ты забрал моё. Запомню.', 'Больно. Но недолго тебе радоваться.'],
    idle: ['Я жду.', 'Думай быстрее. Я голоден.', 'Я смотрю только на тебя.', 'Многие сидели в этом кресле до тебя.', 'Ходи. Или я начну без хода.'],
    quiet: ['Интересно...', 'Ты уверен?', 'У тебя дрожат руки.', 'Тик-так. Время идёт.', 'Не спеши. Всё равно проиграешь.']
  };

  // ---------- Состояние ----------
  // menu, arrive, caught, play, promo, doom, flee, count, escape, dying, end
  let mode = 'menu';
  let level = 'veryhard';
  let selected, hover, lastMove, moveCount = 0, idle = 0, heart = 0, shake = 0;
  let playerTurn = false, baseFen = START, drag = null, lastGain = 0, missedMate = false;
  let yaw = 0, pitch = 0, stepPhase = 0;
  let hunter = null; // { speed, ramp, time } — монстр идёт за тобой
  let outside = false;
  let locked = true; // заперта ли входная дверь
  const player = new THREE.Vector3(0, 1.65, 18.4);
  const keys = {};
  const mouse = new THREE.Vector2(0, 0);
  const lookTarget = SEAT_LOOK.clone();
  const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (touch) document.body.classList.add('touch');
  const joy = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 };
  let runOn = false;
  const walking = () => mode === 'arrive' || mode === 'flee' || mode === 'escape';
  const seated = () => mode === 'play' || mode === 'promo' || mode === 'doom' || mode === 'count';

  // ---------- Движок в отдельном потоке ----------
  let worker = null;
  try {
    const src = ChessEngine.toString() + `
      const engine = ChessEngine();
      onmessage = e => {
        const { base, moves, time, depth, opening, id } = e.data;
        engine.load(base);
        for (const m of moves) engine.make(m);
        postMessage({ id, result: engine.think(time, depth, opening) });
      };`;
    worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  } catch (err) { console.warn('Worker недоступен', err); }

  let requestId = 0;
  function askEngine() {
    const { time, depth } = LEVELS[level];
    const opening = baseFen === START;
    const fallback = () => new Promise(res => setTimeout(() => res(engine.think(Math.min(time, 1200), depth, opening)), 50));
    if (!worker) return fallback();
    const id = ++requestId;
    return new Promise(res => {
      worker.onmessage = e => { if (e.data.id === id) res(e.data.result); };
      worker.onerror = () => { worker = null; fallback().then(res); };
      worker.postMessage({ id, base: baseFen, moves: engine.moves(), time, depth, opening });
    });
  }

  // ---------- Доска ----------
  function refreshMarks() {
    const targets = selected === undefined || !settings.hints ? [] :
      engine.legalMoves().map(engine.decode).filter(m => m.from === selected).map(m => m.to);
    board.highlight({
      selected, targets, last: lastMove,
      check: engine.inCheck() ? engine.kingSquare(engine.turn()) : undefined,
      hover: playerTurn ? hover : undefined
    });
  }

  const captured = { 1: 0, '-1': 0 };
  function toGraveyard(g) {
    const side = g.userData.code > 0 ? 1 : -1;
    const n = captured[side]++;
    const to = new THREE.Vector3(side * (0.63 + (n >> 3) * 0.075), TABLE.top, TABLE.z + 0.06 + (n % 8) * 0.085);
    arc(g, g.position.clone(), to, 0.25, 0.55);
  }
  function arc(obj, from, to, height, duration) {
    return animate(duration, k => {
      obj.position.lerpVectors(from, to, smooth(k));
      obj.position.y += Math.sin(k * Math.PI) * height;
    });
  }
  function moveArm(arm, to, duration, lift = 0) {
    const from = arm.target.clone();
    return animate(duration, k => {
      arm.target.lerpVectors(from, to, smooth(k));
      arm.target.y += Math.sin(k * Math.PI) * lift;
    });
  }

  async function performMove(move, byMonster) {
    const d = engine.decode(move);
    const piece = board.pieces.get(d.from);
    const capSq = d.flag === 1 ? d.to - 16 * engine.turn() : d.to;
    const victim = board.pieces.get(capSq);
    engine.make(move);
    moveCount++;
    lastMove = d;
    selected = hover = undefined;
    board.highlight({});

    const from = byMonster ? squarePosition(d.from) : piece.position.clone(), to = squarePosition(d.to);
    let arm;
    if (byMonster) {
      arm = monster.arms[to.x < TABLE.x ? 0 : 1];
      arm.busy = true;
      monster.lean = 0.2;
      const grip = p => p.clone().add(new THREE.Vector3(0, 0.2, 0));
      await moveArm(arm, grip(squarePosition(d.from)), 0.65, 0.18);
      const armMove = moveArm(arm, grip(to), 0.7, 0.14);
      await arc(piece, from, to, 0.14, 0.7);
      await armMove;
    } else {
      const near = from.distanceTo(to) < TABLE.square;
      await arc(piece, from, to, near ? 0.01 : 0.09, near ? 0.15 : 0.45);
    }

    board.pieces.delete(d.from);
    if (victim) { board.pieces.delete(capSq); toGraveyard(victim); Sound.capture(); }
    else Sound.piece();
    board.pieces.set(d.to, piece);

    if (d.flag === 2) {
      const rf = d.to > d.from ? d.from + 3 : d.from - 4, rt = d.to > d.from ? d.from + 1 : d.from - 1;
      const rook = board.pieces.get(rf);
      board.pieces.delete(rf); board.pieces.set(rt, rook);
      arc(rook, squarePosition(rf), squarePosition(rt), 0.2, 0.45);
    }
    if (d.promo) {
      scene.remove(piece);
      const np = board.createPiece(engine.piece(d.to));
      np.position.copy(to);
      board.pieces.set(d.to, np);
    }
    if (arm) {
      await moveArm(arm, arm.rest.clone(), 0.55, 0.15);
      arm.busy = false;
      monster.lean = 0;
    }
    refreshMarks();
    return { victim: victim ? Math.abs(victim.userData.code) : 0 };
  }

  async function playerMove(move) {
    playerTurn = false;
    idle = 0;
    $('turn').textContent = '';
    if (puzzle) puzzle.left--;
    missedMate = engine.legalMoves().some(m => { engine.make(m); const st = engine.status(); engine.unmake(); return st === 'mate'; });
    const info = await performMove(move, false);
    if (await checkEnd(true)) return;
    if (puzzle && puzzle.left <= 0) { await wait(0.5); await puzzleFail('Это не мат. Ты не справился.'); return; }
    if (!puzzle && (info.victim > 1 || engine.inCheck())) say(pickOne(TAUNTS.lost));
    lastGain = info.victim;
    await monsterTurn();
  }

  async function monsterTurn() {
    const myRun = run;
    $('turn').textContent = tr('Он думает…');
    const started = performance.now();
    const res = await askEngine();
    if (myRun !== run) return;
    await wait(Math.max(0, 0.9 - (performance.now() - started) / 1000));
    const reply = await performMove(res.move, true);
    if (await checkEnd(false)) return;
    if (engine.inCheck()) { Sound.check(); say(pickOne(TAUNTS.check)); shake = 0.25; }
    else if (reply.victim >= 2 && !lastGain && !puzzle) say(pickOne(TAUNTS.blunder)); // ты подставил фигуру даром
    else if (reply.victim) say(pickOne(TAUNTS.capture));
    else if (Math.random() < 0.12) say(pickOne(TAUNTS.quiet));
    heart = engine.inCheck() ? 135 : res.score > 250 ? 105 : 65;
    startPlayerTurn();
  }

  // Фигуру поставили туда, куда ходить нельзя

  // Лапа берёт фигуру и отправляет в пасть
  async function eat(piece) {
    const arm = monster.arms[piece.position.x < TABLE.x ? 0 : 1];
    arm.busy = true;
    monster.lean = 0.35;
    const up = new THREE.Vector3(0, 0.2, 0);
    await moveArm(arm, piece.position.clone().add(up), 0.6, 0.15);
    const mouth = () => monster.head.localToWorld(new THREE.Vector3(0, -0.14, 0.27));
    const from = piece.position.clone(), grip = arm.target.clone();
    monster.lean = 0;
    await animate(0.8, k => {
      const to = mouth();
      piece.position.lerpVectors(from, to, smooth(k));
      arm.target.lerpVectors(grip, to.clone().add(new THREE.Vector3(piece.position.x < TABLE.x ? -0.08 : 0.08, -0.02, 0.14)), smooth(k));
      monster.gape = Math.min(1, k * 1.6);
    });
    scene.remove(piece);
    monster.gape = 0;
    Sound.crack(); shake = 0.15;
    await wait(0.25);
    Sound.crack();
    monster.talking = 0.9;
    await moveArm(arm, arm.rest.clone(), 0.6, 0.1);
    arm.busy = false;
  }

  // Он берёт свою фигуру с края стола и ставит обратно
  async function putBack(g, square) {
    const arm = monster.arms[g.position.x < TABLE.x ? 0 : 1];
    arm.busy = true;
    const up = new THREE.Vector3(0, 0.2, 0), from = g.position.clone(), to = squarePosition(square);
    await moveArm(arm, from.clone().add(up), 0.55, 0.12);
    const move = moveArm(arm, to.clone().add(up), 0.7, 0.14);
    await arc(g, from, to, 0.14, 0.7);
    await move;
    Sound.piece();
    captured[g.userData.code > 0 ? 1 : -1]--;
    await moveArm(arm, arm.rest.clone(), 0.45, 0.1);
    arm.busy = false;
  }

  async function cheat(from, to) {
    const myRun = run;
    playerTurn = false;
    selected = hover = undefined;
    board.highlight({});
    $('turn').textContent = '';
    const piece = board.pieces.get(from), victim = board.pieces.get(to);
    const type = Math.abs(engine.piece(from));
    const tookKing = engine.piece(to) === -6;
    const targetPos = squarePosition(to);
    await arc(piece, piece.position.clone(), targetPos, 0.02, 0.15);
    if (victim) { Sound.capture(); toGraveyard(victim); } else Sound.piece();

    // Если после твоего нелегального хода его фигура бьёт твоего короля, то он просто берёт короля
    let hanging = false;
    if (!tookKing) {
      const before = engine.fen();
      engine.cheat(from, to, true);
      hanging = engine.kingHanging();
      if (!hanging) engine.load(before);
    }
    let lucky = !hanging && Math.random() < (api.luck ?? CHEAT_LUCK);
    if (lucky && tookKing) { // король пропал, а он не заметил
      board.pieces.delete(from); board.pieces.set(to, piece);
      hint('Его короля больше нет… а он и не заметил!', 5);
      await wait(2);
      await victory();
      return;
    }
    if (lucky) lucky = engine.cheat(from, to);

    if (lucky) {
      board.pieces.delete(from);
      board.pieces.set(to, piece);
      const code = engine.piece(to);
      if (code !== piece.userData.code) { // пешка дошла до края
        scene.remove(piece);
        const np = board.createPiece(code);
        np.position.copy(targetPos);
        board.pieces.set(to, np);
      }
      baseFen = engine.fen();
      hint('Кажется, он не заметил…', 4);
      heart = 120;
      await wait(1.6);
      if (await checkEnd(true)) return;
      await monsterTurn();
      return;
    }

    // Заметил
    await wait(0.8);
    Sound.growl(1.4, 0.35);
    heart = 110;
    if (hanging) {
      // он без слов пользуется твоим ходом
      const take = engine.legalMoves().find(m => engine.piece(engine.decode(m).to) === 6);
      board.pieces.delete(from);
      board.pieces.set(to, piece);
      if (take) await performMove(take, true);
      Sound.growl(1.2, 0.4);
      mode = 'doom';
      await doom();
      return;
    }
    // Нелегальный ход замечен: он тебя убивает
    await say(pickOne(tookKing ? LINES.kingTake : LINES.cheat), 2.6);
    if (myRun !== run) return;
    mode = 'doom';
    await doom();
  }

  function startPlayerTurn() {
    playerTurn = true;
    idle = 0;
    $('turn').textContent = tr(puzzle ? `ЗАДАЧА: мат за ${puzzle.left} ${puzzle.left > 1 ? 'хода' : 'ход'}` : engine.inCheck() ? 'ШАХ! Твой ход' : 'Твой ход');
    refreshMarks();
  }

  async function checkEnd(byPlayer) {
    const s = engine.status();
    if (!s) return false;
    playerTurn = false;
    $('turn').textContent = '';
    if (puzzle && s === 'mate' && byPlayer) await secondChance();
    else if (s !== 'mate') await draw(s, byPlayer);
    else if (puzzle) await puzzleFail('Мат. Ты проиграл.');
    else if (byPlayer) await victory();
    else { mode = 'doom'; await say('Мат.', 1.6); await say('Ты проиграл. А значит — ты мой.', 2.4); await doom(); }
    return true;
  }

  // ---------- Второй шанс: он взбешён патом и даёт задачу ----------
  let puzzle = null; // { left } — сколько ходов осталось на мат
  const PUZZLES = [
    '7k/8/5K2/8/8/8/8/R7 w - - 0 1',
    '5k2/1n6/1P6/8/5Q2/7K/Rp6/3R4 w - - 0 1',
    '7k/1r6/p7/4Kp2/R3Q3/8/6R1/8 w - - 0 1',
    '6k1/5P2/1n3pN1/6p1/4p3/8/K7/5R2 w - - 0 1'
  ];
  // перевес игрока в пунктах: пешка 1, конь/слон 3, ладья 5, ферзь 9
  function leadOf() {
    const V = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9 };
    let d = 0;
    board.pieces.forEach(g => { const c = g.userData.code; d += (c > 0 ? 1 : -1) * (V[Math.abs(c)] || 0); });
    return d;
  }

  async function rage() {
    const myRun = run;
    heart = 150;
    monster.rage = 1;
    Sound.growl(2.4, 0.6); shake = 0.5;
    const pair = pickOne(missedMate ? LINES.missedMate : LINES.rage);
    await say(pair[0], 2);
    await say(pair[1], 3.4);
    if (myRun !== run) return;
    // темнота
    Sound.ringing && Sound.ringing(2);
    await animate(1.1, k => { $('fade').style.opacity = smooth(k); });
    await wait(1.3);
    // новая позиция, пока ничего не видно
    const fen = pickOne(PUZZLES);
    newGame(fen);
    puzzle = { left: 2 };
    monster.rage = 0.25;
    // яркая вспышка, красно в глазах
    $('flash').style.opacity = 1;
    Sound.punch();
    await animate(1.6, k => {
      $('fade').style.opacity = 0;
      $('flash').style.opacity = 1 - smooth(k);
      redness(0.95 - smooth(k) * 0.5);
    });
    if (myRun !== run) return;
    await say('Хорошо. Давай по-другому.', 2.2);
    await say('Вот задача: мат в два хода. Решишь — получишь второй шанс.', 3.4);
    await say('Не решишь — умрёшь.', 2);
    monster.rage = 0;
    heart = 100;
    mode = 'play';
    startPlayerTurn();
  }

  async function puzzleFail(text) {
    puzzle = null;
    mode = 'doom';
    redness(0);
    await say(text || pickOne(LINES.puzzleFail), 2.6);
    await doom();
  }

  async function secondChance() {
    puzzle = null;
    heart = 90;
    await say('Что?..', 1.4);
    await say(pickOne(LINES.second), 3);
    await animate(1, k => { $('fade').style.opacity = smooth(k); });
    redness(0);
    newGame();
    await wait(0.6);
    await animate(1, k => { $('fade').style.opacity = 1 - smooth(k); });
    mode = 'play';
    startPlayerTurn();
  }

  async function draw(kind, byPlayer) {
    if (puzzle) { await puzzleFail('Ничья? Это не мат. Ты проиграл.'); return; }
    if (kind === 'stalemate' && byPlayer && leadOf() >= 3) { await rage(); return; }
    await say(pickOne(LINES[kind] || LINES.stalemate), 2.8);
    await say('Ничья — это не победа. Играем ещё.', 3);
    newGame();
    mode = 'play';
    startPlayerTurn();
  }

  function newGame(fen = START) {
    engine.load(fen);
    baseFen = fen;
    board.reset(engine);
    board.highlight({});
    selected = hover = lastMove = undefined;
    drag = null;
    moveCount = 0;
    captured[1] = captured[-1] = 0;
  }

  // ---------- Монстр на ногах ----------
  const CELL = 0.3, X0 = -14.1, Z0 = -9.1, NX = 95, NZ = 72;
  const dist = new Int32Array(NX * NZ), queue = new Int32Array(NX * NZ);
  const cellOf = (x, z) => [Math.round((x - X0) / CELL), Math.round((z - Z0) / CELL)];
  const openCell = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && world.free(X0 + i * CELL, Z0 + j * CELL, 0.32);
  const DOORS = [[-5, -1.55], [5, -1.55], [-8, -5.25], [8, -5.25], [-4.55, 3], [0, 3], [4.55, 3]];
  let pathTimer = 0;
  // Волна от игрока по всей карте: монстр идёт туда, где расстояние меньше
  function buildPaths() {
    dist.fill(-1);
    let [i, j] = cellOf(player.x, Math.min(player.z, 11.6));
    let head = 0, tail = 0;
    for (let r = 0; r < 5 && !tail; r++) {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
        if (openCell(i + a, j + b) && dist[(j + b) * NX + i + a] < 0) { dist[(j + b) * NX + i + a] = 0; queue[tail++] = (j + b) * NX + i + a; }
      }
    }
    while (head < tail) {
      const c = queue[head++], ci = c % NX, cj = (c / NX) | 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = (cj + b) * NX + ci + a;
        if (openCell(ci + a, cj + b) && dist[n] < 0) { dist[n] = dist[c] + 1; queue[tail++] = n; }
      }
    }
  }
  function nextPoint(pos) {
    let [i, j] = cellOf(pos.x, pos.z);
    for (let k = 0; k < 3; k++) { // смотрим на три клетки вперёд
      let best = null, bestD = dist[j * NX + i] >= 0 ? dist[j * NX + i] : 1e9;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const d = dist[(j + b) * NX + i + a];
        if (i + a >= 0 && i + a < NX && d >= 0 && d < bestD) { best = [i + a, j + b]; bestD = d; }
      }
      if (!best) break;
      [i, j] = best;
    }
    return { x: X0 + i * CELL, z: Z0 + j * CELL };
  }
  function clearLine(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15);
    for (let i = 1; i < n; i++) if (!world.free(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, 0.15)) return false;
    return true;
  }
  function faceTo(x, z, k = 1) {
    const want = Math.atan2(x - monster.root.position.x, z - monster.root.position.z);
    const diff = Math.atan2(Math.sin(want - monster.root.rotation.y), Math.cos(want - monster.root.rotation.y));
    monster.root.rotation.y += diff * k;
  }

  function hunt(dt, t) {
    const m = monster.root.position;
    hunter.time += dt;
    const onSeat = mode === 'doom' || mode === 'count';
    const target = onSeat ? SEAT : player;
    const d = Math.hypot(target.x - m.x, target.z - m.z);
    monster.reach = THREE.MathUtils.clamp((3 - d) / 2, 0, 1);
    // дёрганая походка: рывок — замер — рывок
    const phase = (hunter.time % 0.46) / 0.46;
    const burst = phase < 0.55 ? 1.8 : 0.04;
    const speed = Math.min(3.1, hunter.speed + hunter.time * hunter.ramp);
    pathTimer -= dt;
    if (pathTimer <= 0) { pathTimer = 0.25; buildPaths(); }
    const goal = onSeat || m.z > 11.4 || (d < 6 && clearLine(m, target)) ? target : nextPoint(m);
    let dx = goal.x - m.x, dz = goal.z - m.z;
    const len = Math.hypot(dx, dz);
    if (len > 0.02) {
      const step = Math.min(len, speed * burst * dt);
      const x = m.x + dx / len * step, z = m.z + dz / len * step;
      if (onSeat || world.free(x, m.z, 0.2)) m.x = x;
      if (onSeat || world.free(m.x, z, 0.2)) m.z = z;
      const before = Math.floor(monster.stride * 1.02);
      monster.stride += step;
      if (Math.floor(monster.stride * 1.02) !== before) Sound.thud();
      faceTo(goal.x, goal.z, burst > 1 ? 0.3 : 0.02);
    }
    monster.body.rotation.z = burst > 1 ? Math.sin(t * 31) * 0.07 : Math.sin(hunter.time * 3) > 0.7 ? 0.14 : -0.05;
    const door = Math.min(...DOORS.map(([x, z]) => Math.hypot(m.x - x, m.z - z)));
    const duck = THREE.MathUtils.clamp(1.9 - door * 1.1, 0, 1);
    monster.duck += (duck - monster.duck) * Math.min(1, dt * 6);
    monster.lean = 0.3;
    heart = d < 4 ? 170 : 120;
    if (d < 6 && Math.random() < dt * 0.5) Sound.growl(0.6, 0.25);
    if (d < (onSeat ? 1.5 : 1.35) && (onSeat || clearLine(m, target))) die();
  }

  async function standUp(speed) {
    monster.arms.forEach(a => { a.busy = false; });
    Sound.creak();
    Sound.growl(2, 0.4);
    const from = monster.root.position.clone();
    const side = player.x > 0.5 ? -1 : 1;
    await animate(1.5, k => { monster.stand = smooth(k); });
    monster.walking = true;
    // обходит стол
    const corner = new THREE.Vector3(side * 1.75, 0, -5.7), edge = new THREE.Vector3(side * 1.6, 0, -3.6);
    for (const p of [corner, edge]) {
      const a = monster.root.position.clone();
      faceTo(p.x, p.z);
      let last = 0;
      await animate(a.distanceTo(p) / speed, k => {
        const jerk = k + Math.sin(k * 22) * 0.035 * (1 - k);
        monster.root.position.lerpVectors(a, p, Math.min(1, jerk));
        monster.stride += (k - last) * a.distanceTo(p);
        last = k;
      });
      Sound.thud();
    }
    return from;
  }

  // ---------- Встать из кресла ----------
  let canStand = false;
  function stand() {
    if (!canStand) return;
    canStand = false;
    prompt_('');
    mode = mode === 'doom' ? 'flee' : 'escape';
    player.set(-1.05, 1.65, -3.0);
    yaw = camera.rotation.y; pitch = 0;
    torch.intensity = TORCH;
    $('crosshair').hidden = false;
    Sound.creak();
    lockPointer();
    hint(mode === 'flee' ? 'Беги! Ищи входную дверь' : 'Найди входную дверь', 6);
  }

  function offerStand() {
    canStand = true;
    prompt_(touch ? 'Нажми «ВСТАТЬ»' : 'ПРОБЕЛ — встать из кресла');
  }

  // Проигрыш: он встаёт и идёт к тебе
  async function doom() {
    mode = 'doom';
    playerTurn = false;
    drag = null;
    $('turn').textContent = '';
    document.body.classList.remove('dragging');
    board.highlight({});
    heart = 150;
    locked = true;
    offerStand();
    await standUp(1);
    hunter = { speed: 0.55, ramp: 0.07, time: 0 };
    say('Куда же ты?', 2);
  }

  // Победа: фора в 50 секунд
  async function victory() {
    mode = 'count';
    await say('Нет…', 1.6);
    await say('Ты обыграл меня.', 2);
    await say('Но так просто я тебя не отпущу.', 2.6);
    await say('Считаю до пяти. Беги.', 2.6);
    locked = false;
    offerStand();
    monster.arms.forEach(a => { a.busy = true; });
    const hands = monster.arms.map(a => a.target.clone());
    const cover = () => monster.arms.map((a, i) => {
      const p = new THREE.Vector3((i ? 0.09 : -0.09), 0.1, 0.36);
      return monster.head.localToWorld(p);
    });
    animate(1, k => cover().forEach((p, i) => monster.arms[i].target.lerpVectors(hands[i], p, smooth(k))));
    const ones = ['', 'раз', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
    const tens = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят'];
    for (let n = 1; n <= (api.countTo || COUNT_TO); n++) {
      $('count').textContent = n;
      Sound.say(n < 20 ? ones[n] : tens[(n / 10) | 0] + ' ' + ones[n % 10]);
      monster.talking = 0.5;
      await wait(1);
    }
    $('count').textContent = '';
    say('Пять. Я иду искать.', 2.5);
    if (mode === 'count') { // так и не встал
      await standUp(1.4);
      hunter = { speed: 1, ramp: 0.1, time: 0 };
    } else {
      monster.arms.forEach(a => { a.busy = false; });
      await standUp(2);
      hunter = { speed: 1.9, ramp: 0.025, time: 0 };
    }
  }

  // ---------- Кровь и красная пелена ----------
  const blood = $('blood').getContext('2d');
  let curtain = null;
  // Краснеет в глазах: p от 0 (ничего) до 1 (почти всё красное), края краснеют первыми
  function redness(p) {
    const el = $('veil');
    el.style.opacity = p <= 0 ? 0 : 1;
    el.style.background = `radial-gradient(ellipse at center, rgba(190,0,0,${p * p * 0.42}) ${Math.max(8, 48 - p * 36)}%, rgba(140,0,0,${Math.min(0.92, p)}) ${108 - p * 26}%, rgba(50,0,0,${Math.min(1, p * 1.15)}) 145%)`;
  }
  // Сплошная кровь, мягко стекающая сверху
  function drawBlood(dt) {
    if (!curtain) return;
    const w = $('blood').width, h = $('blood').height, c = curtain;
    c.t += dt;
    blood.clearRect(0, 0, w, h);
    const g = blood.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2c0000'); g.addColorStop(1, '#8a0000');
    blood.fillStyle = g;
    blood.beginPath();
    blood.moveTo(0, 0);
    const k = Math.min(1.6, c.t * 0.55);
    for (let x = 0; x <= w + 8; x += 8) {
      const tongue = Math.pow(Math.abs(Math.sin(x * 0.0117 + c.seed) * Math.sin(x * 0.0271 + c.seed * 3)), 3);
      blood.lineTo(x, h * k * (0.1 + 0.04 * Math.sin(x * 0.005 + c.seed)) + tongue * h * 0.4 * Math.min(1, k));
    }
    blood.lineTo(w, 0);
    blood.fill();
  }
  function clearBlood() {
    curtain = null;
    blood.clearRect(0, 0, $('blood').width, $('blood').height);
    redness(0);
    deathLight.intensity = 0;
    monster.arms.forEach(a => { a.straight = false; });
    $('view').style.filter = '';
  }

  // ---------- Смерть ----------
  async function die() {
    run++; // всё остальное замолкает
    hunter = null;
    canStand = false;
    mode = 'dying';
    prompt_(''); hint(''); $('count').textContent = ''; $('turn').textContent = '';
    $('subtitle').classList.remove('on');
    $('crosshair').hidden = true;
    $('gear').hidden = true; $('settings').hidden = true;
    freeMouse();

    const eye = camera.position.clone();
    const m = monster.root.position;
    const seatedDeath = Math.hypot(eye.x - SEAT.x, eye.z - SEAT.z) < 0.2;

    // Темнота на мгновение: он хватает тебя и вытаскивает туда, где всё видно
    $('fade').style.opacity = 1;
    Sound.punch(); Sound.growl(1.2, 0.4);
    let dir = Math.PI;
    if (!seatedDeath) {
      const free = (x, z, a) => {
        let r = 0;
        while (r < 2.8 && [-0.45, 0, 0.45].every(o => world.free(x + Math.sin(a) * r + Math.cos(a) * o, z + Math.cos(a) * r - Math.sin(a) * o, 0.1))) r += 0.2;
        return r;
      };
      const aim = Math.atan2(m.x - eye.x, m.z - eye.z);
      const from = eye.clone();
      let best = -1;
      for (const [px, pz] of [[from.x, from.z], [-3, -2.4], [3, -2.4], [0, -1.4], [0, 1.5], [0, 7]]) {
        if (best >= 2.8 || Math.hypot(px - from.x, pz - from.z) > 6) continue;
        for (let i = 0; i < 16; i++) {
          const a = aim + i * Math.PI / 8, r = free(px, pz, a) - (i ? 0.01 : 0);
          if (r > best + 0.15) { best = r; eye.x = px; eye.z = pz; dir = a; }
        }
      }
      eye.y = 1.65;
    }
    const fwd = new THREE.Vector3(Math.sin(dir), 0, Math.cos(dir)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const ahead = (d, y) => new THREE.Vector3(eye.x + fwd.x * d, y, eye.z + fwd.z * d);
    // где поставить корень, чтобы лицо оказалось в dist метрах перед глазами
    const headOff = lean => { const r = 0.11 + lean * 0.6; return 1.96 * Math.sin(r) + 0.24 * Math.cos(r); };
    const headPos = () => monster.head.getWorldPosition(new THREE.Vector3());
    const lookHead = () => { camera.lookAt(headPos().add(new THREE.Vector3(0, -0.12, 0))); };
    // точка рядом с головой игрока: вбок s, вверх h, вперёд f
    const near = (s, h, f) => camera.position.clone().addScaledVector(right, s).addScaledVector(fwd, f).add(new THREE.Vector3(0, h, 0));
    const grip = (s, h, f) => monster.arms.forEach((a, i) => a.target.copy(near((i ? 1 : -1) * s, h, f)));

    camera.position.copy(eye);
    monster.stand = 1; monster.walking = true; monster.duck = 0; monster.reach = 0;
    monster.rage = 0.25; monster.gape = 0; monster.tilt = 0;
    monster.lean = 0.6;
    monster.root.rotation.y = dir + Math.PI;
    monster.body.rotation.set(0.47, 0, 0);
    monster.body.position.y = 0.95;
    m.copy(ahead(1.45 + headOff(0.6), 0));
    monster.arms.forEach(a => { a.busy = true; a.straight = false; a.target.copy(ahead(1.3, 1.2).addScaledVector(right, a.side * 0.9)); });
    monster.root.updateMatrixWorld(true);
    lookHead();
    torch.intensity = TORCH * 0.4;
    deathLight.position.copy(ahead(0.5, eye.y + 0.9));
    deathLight.intensity = 3.5;
    heart = 70;
    await wait(0.35);

    // 1. Он замирает и наклоняет голову
    api.phase = 'reach';
    const knock = { y: 0, z: 0, x: 0 };
    const view = () => { lookHead(); camera.rotateY(knock.y); camera.rotateX(knock.x); camera.rotateZ(knock.z); };
    const rest = monster.arms.map(a => a.target.clone());
    await animate(1.3, k => {
      $('fade').style.opacity = Math.max(0, 1 - k * 4);
      monster.tilt = smooth(k) * 0.6;
      monster.arms.forEach((a, i) => a.target.lerpVectors(rest[i], near((i ? 1 : -1) * 0.8, 0.1, 0.9), smooth(k)));
      view();
    });
    await wait(0.35);

    // 2. Бьёт по лицу раз за разом. С каждым ударом краснее
    api.phase = 'hit';
    const base = camera.position.clone();
    const HITS = 6;
    let slump = 0;
    for (let i = 0; i < HITS; i++) {
      const arm = monster.arms[i % 2], sideSign = arm.side;
      const windup = near(sideSign * 0.95, 0.4 + i * 0.03, 0.95), strike = near(sideSign * 0.06, -0.04, 0.14);
      const wind = 0.42 - i * 0.04;
      monster.tilt = 0;
      monster.lean = 0.6 + i * 0.06;
      await animate(wind, k => { arm.target.lerpVectors(arm.target, windup, smooth(k) * 0.35 + 0.05); view(); });
      arm.target.copy(windup);
      await animate(0.09, k => { arm.target.lerpVectors(windup, strike, k * k); view(); });
      // удар
      Sound.punch(); if (i > 3) Sound.crack();
      shake = 0.5 + i * 0.12;
      const dir = sideSign > 0 ? -1 : 1, p = (i + 1) / HITS;
      $('flash').style.opacity = 0.5;
      heart = 90 + i * 20;
      await animate(0.34, k => {
        const e = 1 - Math.pow(1 - k, 3);
        knock.y = dir * 0.2 * (1 - e) * (1 + i * 0.2);
        knock.x = -0.08 * (1 - e) - slump * 0.25;
        knock.z = dir * (0.08 * (1 - e) + slump * 0.18);
        slump = Math.min(1, slump + (i + 1) * 0.001 + 0.002);
        camera.position.set(base.x, base.y - slump * 0.55 * smooth(Math.min(1, (i + k) / HITS)), base.z);
        $('flash').style.opacity = 0.5 * (1 - k);
        redness(Math.min(0.97, p * 0.9 + k * 0.08));
        arm.target.lerpVectors(strike, windup.clone().lerp(strike, 0.35), smooth(k));
        view();
      });
      slump = (i + 1) / HITS;
      await wait(0.12 - i * 0.012);
    }
    Sound.growl(1, 0.4);
    Sound.ringing();
    api.phase = 'snap';

    // 4. Всё красное, потом темнеет
    api.phase = 'dark';
    const red = 0.92;
    await animate(1.4, k => { redness(red + (1 - red) * k); $('flash').style.opacity = k * 0.7; });
    await animate(2.6, k => { $('fade').style.opacity = smooth(k); heart = k < 0.6 ? 30 : 0; });
    dead();
  }

  function dead() {
    monster.tilt = monster.gape = 0;
    $('gear').hidden = false;
    showEnd('ТЫ УМЕР', moveCount ? `Ходов в партии: ${Math.ceil(moveCount / 2)}.` : 'Он не любит, когда его заставляют ждать.', true);
  }

  async function escaped() {
    run++;
    mode = 'end';
    hunter = null; heart = 0;
    hint(''); prompt_(''); $('count').textContent = '';
    $('crosshair').hidden = true;
    document.exitPointerLock && document.exitPointerLock();
    Sound.win();
    await animate(2.2, k => { world.hemi.intensity = 0.75 + k * 3; });
    showEnd('ТЫ СБЕЖАЛ', `Ты обыграл монстра и убежал в лес. Ходов в партии: ${Math.ceil(moveCount / 2)}.`, false);
  }

  function showEnd(title, text, dead) {
    mode = 'end';
    $('endTitle').textContent = tr(title);
    $('endText').textContent = tr(text);
    $('end').className = 'screen ' + (dead ? 'dead' : 'alive');
    $('end').hidden = false;
    heart = 0;
  }

  // ---------- Начало: ты приходишь в дом ----------
  let doorState = 'closed';
  function swingDoor(open, duration) {
    const from = world.frontDoor.rotation.y, to = open ? 1.75 : 0;
    world.doorOpen = open;
    return animate(duration, k => { world.frontDoor.rotation.y = from + (to - from) * (open ? smooth(k) : k * k); });
  }

  function arrive() {
    mode = 'arrive';
    player.set(0, 1.65, 18.4);
    yaw = 0; pitch = 0.06;
    torch.intensity = TORCH;
    $('crosshair').hidden = false;
    monster.root.position.set(0, -12, 0);
    monster.walking = true; monster.stand = 1;
    doorState = 'closed';
    hint('W A S D — идти, мышь — смотреть. Зайди в дом', 9);
  }

  // Он ловит тебя в прихожей
  async function caught() {
    mode = 'caught';
    outside = false;
    hint(''); $('crosshair').hidden = true;
    freeMouse();
    const eye = camera.position.clone(), z = eye.z - 2.25;
    const m = monster.root.position;
    m.set(1.0, 0, z - 0.2);
    monster.lean = 1.25; monster.body.rotation.x = 0.86;
    monster.root.rotation.y = 0;
    monster.awake = 1; monster.rage = 1; monster.walking = true; monster.stand = 1;
    monster.arms.forEach(a => { a.busy = true; });
    const q0 = camera.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0, 0, 'YXZ'));
    const x = eye.x;
    const at = (dx, dy, dz) => new THREE.Vector3(x + dx, eye.y + dy, eye.z + dz);
    Sound.scream();
    shake = 1.4;
    await animate(0.22, k => {
      camera.quaternion.slerpQuaternions(q0, q1, k);
      m.x = x + (1 - k) * 1;
      m.z = z - 0.2 + k * 0.2;
      monster.arms[0].target.copy(at(-0.5, -0.15, -0.55));
      monster.arms[1].target.copy(at(0.5, -0.15, -0.55));
    });
    await wait(1.1);
    // замах и удар
    const fist = monster.arms[1];
    await moveArm(fist, at(1.1, 0.35, -0.7), 0.3);
    await moveArm(fist, at(0.02, -0.02, -0.12), 0.13);
    Sound.punch(); Sound.ringing();
    shake = 0.7;
    $('flash').style.opacity = 0.75;
    const p0 = camera.position.clone(), r0 = camera.rotation.clone();
    heart = 45;
    await animate(0.9, k => {
      $('flash').style.opacity = 0.75 * (1 - k);
      $('fade').style.opacity = Math.min(1, k * 1.2);
      camera.position.set(p0.x - k * 0.4, p0.y - (p0.y - 0.25) * k * k, p0.z + k * 0.5);
      camera.rotation.set(r0.x + Math.sin(k * Math.PI / 2) * 0.55, r0.y + k * 0.25, r0.z + k * k * 1.25);
    });
    Sound.thud();
    await wait(1.6);
    say('Добро пожаловать…', 2.2);
    await wait(2.6);
    await swingDoor(false, 0);
    await sitDown(true);
    await say('Проснулся?', 1.8);
    await say('Это твоё кресло. Удобное, правда?', 2.8);
    await say('Если хочешь жить — обыграй меня.', 3.2);
    await say('Белые — твои. И не вздумай жульничать.', 3.2);
    beginPlay();
  }

  // Ставит всё на место: ты в кресле, монстр напротив
  async function sitDown(wake) {
    freeMouse();
    newGame();
    clearBlood();
    world.setBarricade(Math.random() < 0.5 ? -1 : 1);
    world.doorOpen = false; world.frontDoor.rotation.y = 0;
    outside = false;
    world.hemi.intensity = 0.75;
    world.candlesLit = 1;
    locked = true;
    hunter = null;
    canStand = false;
    monster.root.position.copy(monster.HOME);
    monster.root.rotation.y = 0;
    monster.body.rotation.z = 0;
    monster.walking = false;
    monster.stand = monster.rage = monster.lean = monster.reach = monster.tilt = monster.gape = monster.duck = 0;
    monster.awake = 1;
    monster.arms.forEach(a => { a.busy = false; a.target.copy(a.rest); });
    torch.intensity = 0;
    mode = 'caught';
    $('gear').hidden = false;
    heart = 60;
    camera.position.copy(SEAT);
    camera.lookAt(SEAT_LOOK);
    $('flash').style.opacity = 0;
    if (!wake) { $('fade').style.opacity = 0; return; }
    // открываешь глаза: два раза моргаешь
    const lids = [[0, 1], [0.35, 0.5], [0.5, 0.92], [0.7, 0.2], [0.8, 0.7], [1, 0]];
    await animate(2.6, k => {
      const i = lids.findIndex(l => l[0] >= k);
      const [a, va] = lids[Math.max(0, i - 1)], [b, vb] = lids[i];
      $('fade').style.opacity = b === a ? vb : va + (vb - va) * (k - a) / (b - a);
    });
  }

  function beginPlay() {
    mode = 'play';
    heart = 70;
    hint('Нажми или перетащи фигуру. Мышь к краю экрана — осмотреться.', 9);
    startPlayerTurn();
  }

  async function rematch() {
    run++;
    tweens.length = 0;
    $('end').hidden = true;
    $('count').textContent = '';
    prompt_('');
    $('crosshair').hidden = true;
    const ready = sitDown(true);
    say('Снова в кресле? Играем.', 2.5);
    await ready;
    beginPlay();
  }

  // ---------- Управление ----------
  function startGame() {
    Sound.init();
    applySettings();
    level = document.querySelector('input[name=level]:checked').value;
    $('menu').hidden = true;
    arrive();
    lockPointer();
  }
  function freeMouse() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function lockPointer() {
    try {
      const p = $('view').requestPointerLock && $('view').requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* можно смотреть перетаскиванием */ }
  }

  function applySettings() {
    renderer.toneMappingExposure = settings.bright;
    Sound.setMuted(!settings.sound);
    $('optHints').checked = settings.hints;
    $('optSound').checked = settings.sound;
    $('optBright').value = settings.bright;
    try { localStorage.setItem('chessHouse', JSON.stringify(settings)); } catch (e) { /* без памяти */ }
    refreshMarks();
  }
  $('gear').addEventListener('click', () => { $('settings').hidden = !$('settings').hidden; });
  $('closeSettings').addEventListener('click', () => { $('settings').hidden = true; });
  $('optHints').addEventListener('change', e => { settings.hints = e.target.checked; applySettings(); });
  $('optSound').addEventListener('change', e => { settings.sound = e.target.checked; applySettings(); });
  $('optBright').addEventListener('input', e => { settings.bright = +e.target.value; applySettings(); });
  applySettings();

  $('start').addEventListener('click', startGame);
  $('again').addEventListener('click', () => { Sound.init(); rematch(); });
  $('toMenu').addEventListener('click', () => location.reload());

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Space') { e.preventDefault(); document.activeElement.blur(); stand(); }
    if (e.code === 'KeyM') { settings.sound = !settings.sound; applySettings(); }
    if (e.code === 'KeyH') { settings.hints = !settings.hints; applySettings(); hint(settings.hints ? 'Подсказки включены' : 'Подсказки выключены', 2); }
    if (e.code === 'Escape') $('settings').hidden = true;
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  window.addEventListener('mousemove', e => {
    mouse.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    if (walking() && (document.pointerLockElement || e.buttons === 1)) {
      yaw -= e.movementX * 0.0022;
      pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0022, -1.2, 1.2);
    }
  });

  const raycaster = new THREE.Raycaster();
  const dragPlane = new THREE.Plane(UP, -(TABLE.top + 0.031));
  function aim(e) {
    raycaster.setFromCamera(new THREE.Vector2(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1), camera);
  }
  // Клетка на самой доске под мышью (без учёта фигур)
  function boardSquare() {
    const p = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(dragPlane, p)) return null;
    const f = Math.floor((p.x - TABLE.x) / TABLE.square + 4), r = Math.floor((TABLE.z - p.z) / TABLE.square + 4);
    return f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 16 + f : null;
  }
  const movesFrom = s => engine.legalMoves().filter(m => engine.decode(m).from === s);
  function tryMove(from, to) {
    const options = movesFrom(from).filter(m => engine.decode(m).to === to);
    if (!options.length) return false;
    if (options.length === 1) { playerMove(options[0]); return true; }
    mode = 'promo';
    $('promo').hidden = false;
    $('promo').querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        $('promo').hidden = true;
        mode = 'play';
        playerMove(options.find(m => engine.decode(m).promo === +b.dataset.piece));
      };
    });
    return true;
  }

  $('view').addEventListener('pointerdown', e => {
    if (touch && e.pointerType === 'touch' && walking()) {
      e.preventDefault();
      if (e.clientX < window.innerWidth * 0.4 && joy.id === null) { joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; }
      else if (look.id === null) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; }
      return;
    }
    if (walking() && !document.pointerLockElement) { lockPointer(); return; }
    if (mode !== 'play' || !playerTurn || drag || e.button !== 0) return;
    aim(e);
    // Высокая фигура может заслонять клетку за ней: берём тот вариант, где есть смысл
    const found = board.pick(raycaster);
    if (selected !== undefined) {
      const to = found.find(s => movesFrom(selected).some(m => engine.decode(m).to === s));
      if (to !== undefined) { tryMove(selected, to); return; }
    }
    const own = found.find(s => movesFrom(s).length) ?? found.find(s => engine.piece(s) > 0);
    if (own === undefined) { selected = undefined; refreshMarks(); return; }
    drag = { from: own, x: e.clientX, y: e.clientY, moved: false, was: selected };
    selected = own;
    refreshMarks();
  });

  window.addEventListener('pointermove', e => {
    if (e.pointerId === joy.id) {
      const dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, r = Math.hypot(dx, dy), k = Math.min(1, r / 60);
      joy.x = r ? dx / r * k : 0; joy.y = r ? dy / r * k : 0;
      $('joyKnob').style.transform = 'translate(' + joy.x * 40 + 'px, ' + joy.y * 40 + 'px)';
      return;
    }
    if (e.pointerId === look.id) {
      yaw -= (e.clientX - look.x) * 0.0055;
      pitch = THREE.MathUtils.clamp(pitch - (e.clientY - look.y) * 0.0055, -1.2, 1.2);
      look.x = e.clientX; look.y = e.clientY;
      return;
    }
    if (mode !== 'play' || !playerTurn) return;
    aim(e);
    if (drag) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
      if (!drag.moved) return;
      document.body.classList.add('dragging');
      const p = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(dragPlane, p)) {
        const half = TABLE.square * 4.8;
        board.pieces.get(drag.from).position.set(
          THREE.MathUtils.clamp(p.x, TABLE.x - half, TABLE.x + half), TABLE.top + 0.11,
          THREE.MathUtils.clamp(p.z, TABLE.z - half, TABLE.z + half));
      }
    }
    const s = drag ? boardSquare() : board.pick(raycaster)[0];
    const next = s === null || s === undefined ? undefined : s;
    if (next !== hover) { hover = next; refreshMarks(); }
  });

  function endTouch(e) {
    if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; $('joyKnob').style.transform = ''; }
    if (e.pointerId === look.id) look.id = null;
  }
  window.addEventListener('pointercancel', endTouch);
  $('runBtn').addEventListener('pointerdown', e => { e.stopPropagation(); runOn = !runOn; $('runBtn').style.background = runOn ? 'rgba(160,100,0,.85)' : ''; });
  $('standBtn').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); stand(); });
  window.addEventListener('pointerup', e => {
    endTouch(e);
    if (!drag) return;
    const { from, moved, was } = drag;
    drag = null;
    document.body.classList.remove('dragging');
    if (mode !== 'play' || !playerTurn) return;
    if (!moved) { // обычный клик: выбрать или снять выбор
      if (was === from) selected = undefined;
      refreshMarks();
      return;
    }
    aim(e);
    const to = boardSquare();
    if (to !== null && to !== from) {
      if (tryMove(from, to)) return;
      if (engine.piece(to) <= 0) { cheat(from, to); return; }
    }
    // вернуть на место (бросили мимо доски, на свою же клетку или на свою фигуру)
    const piece = board.pieces.get(from);
    arc(piece, piece.position.clone(), squarePosition(from), 0.02, 0.18);
    refreshMarks();
  });

  // ---------- Ходьба ----------
  let rattle = 0;
  function walk(dt) {
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    let s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const fast = keys.ShiftLeft || keys.ShiftRight || runOn;
    let power = 1;
    if (!f && !s && (joy.x || joy.y)) { f = -joy.y; s = joy.x; power = Math.min(1, Math.hypot(f, s)); }
    if (f || s) {
      const speed = (fast ? 3.6 : 2.3) * dt * power / Math.hypot(f, s);
      const dx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * speed;
      const dz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * speed;
      if (world.free(player.x + dx, player.z, 0.28)) player.x += dx;
      if (world.free(player.x, player.z + dz, 0.28)) player.z += dz;
      const before = Math.floor(stepPhase / Math.PI);
      stepPhase += dt * (fast ? 11 : 8);
      if (Math.floor(stepPhase / Math.PI) !== before) Sound.step();
    }
    camera.position.set(player.x, 1.65 + Math.abs(Math.sin(stepPhase)) * 0.035, player.z);
    camera.rotation.set(pitch, yaw, 0);

    rattle -= dt;
    const atDoor = player.z > 11 && player.z < 12 && Math.abs(player.x) < 0.9;
    if (mode === 'arrive') {
      heart = player.z < 10 ? 80 : 0;
      if (doorState === 'closed' && player.z < 14.2) { doorState = 'open'; Sound.creak(); swingDoor(true, 1.8); }
      if (doorState === 'open' && player.z < 10.3) {
        doorState = 'slammed'; locked = true;
        swingDoor(false, 0.3).then(() => { Sound.slam(); shake = 0.5; hint('Дверь захлопнулась…', 4); });
      }
      if (player.z < 7) caught();
    } else if (atDoor && locked) {
      if (rattle <= 0) { rattle = 1.6; Sound.rattle(); hint('Заперто!', 1.5); }
    } else if (mode === 'escape') {
      if (atDoor && !world.doorOpen) { Sound.creak(); swingDoor(true, 0.6); }
      if (player.z > 12.8 && !outside) { outside = true; hint('Беги в лес!', 6); heart = 130; }
      if (player.z > FOREST_END) escaped();
    }
  }

  // ---------- Главный цикл ----------
  camera.position.set(0, 1.65, 18.4);
  let last = performance.now(), time = 0;

  function frame(now) {
    $('joy').hidden = !(touch && walking());
    $('runBtn').hidden = !(touch && walking());
    $('standBtn').hidden = !(touch && canStand);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    updateTweens(dt);

    if (walking()) walk(dt);
    if (seated()) {
      const edge = v => Math.sign(v) * Math.max(0, Math.abs(v) - 0.55) / 0.45;
      // когда он встаёт, ты сам провожаешь его взглядом
      if (monster.walking) monster.head.getWorldPosition(lookTarget);
      else lookTarget.set(SEAT_LOOK.x + (drag ? 0 : edge(mouse.x) * 1.1), SEAT_LOOK.y + (drag ? 0 : edge(mouse.y) * 0.55), SEAT_LOOK.z);
      camera.position.copy(SEAT);
      camera.position.y += Math.sin(time * 1.3) * 0.004;
      const q0 = camera.quaternion.clone();
      camera.lookAt(lookTarget);
      camera.quaternion.slerpQuaternions(q0, camera.quaternion.clone(), Math.min(1, dt * (drag ? 0 : 5)));
      if (mode === 'play' && playerTurn) {
        idle += dt;
        if (idle > 45) { idle = 0; say(pickOne(TAUNTS.idle)); }
      }
    }
    if (hunter) hunt(dt, time);

    monster.lookAt.copy(camera.position);
    monster.update(time, dt);
    world.update(time);
    const out = walking() ? THREE.MathUtils.clamp((camera.position.z - 11) / 3, 0, 1) : 0;
    sky.intensity = out * 1.5;
    scene.fog.color.copy(NIGHT).lerp(MOON, out);
    scene.background.copy(scene.fog.color);
    scene.fog.density = 0.07 - out * 0.035;
    drawBlood(dt);
    Sound.heartbeat(dt, mode === 'menu' || mode === 'end' ? 0 : heart);

    const base = camera.position.clone();
    if (shake > 0) {
      shake = Math.max(0, shake - dt);
      const a = Math.min(shake, 1) * 0.05;
      camera.position.x += (Math.random() - 0.5) * a;
      camera.position.y += (Math.random() - 0.5) * a;
    }
    renderer.render(scene, camera);
    camera.position.copy(base);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // для проверки из консоли
  const api = window.GAME = {
    engine, board, camera, player, monster, world,
    state: () => ({ mode, playerTurn, moveCount, hunting: !!hunter, monster: monster.root.position.toArray().map(v => +v.toFixed(1)) }),
    look: (a, b = 0) => { yaw = a; pitch = b; }
  };
})();
